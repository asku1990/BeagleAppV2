// Keep the repair reads, writes and deferred checks on one locked transaction.
import type { Prisma } from "@prisma/client";
import { runInAuditContextDb } from "@db/core/audit-context";
import { listActiveTrialRuleWindowsDb } from "@db/trials/list-active-trial-rule-windows";
import type { KoiratietokantaAjokEventDbInput } from "./upsert-ajok-result";

type RepairChange = {
  entryId: string;
  oldEventId: string;
  keepEvent: boolean;
  data: Omit<KoiratietokantaAjokEventDbInput, "sklKoeId"> & {
    sklKoeId: null;
    kokoKaudenKoeSklId: number;
    kokoKaudenKoeAvain: string;
  };
};

// Select complete source events so the date range cannot hide a sibling.
async function loadEvents(
  tx: Prisma.TransactionClient,
  from: string,
  to: string,
) {
  // PostgreSQL 16+: invalid JSON must reach the review report instead of aborting
  // the query. A shared event's date may have been overwritten by another dog.
  const ids = await tx.$queryRaw<{ id: string }[]>`
    WITH candidates AS (
      SELECT t."trialEventId", t.koetyyppi,
        CASE WHEN pg_input_is_valid(t."raakadataJson", 'jsonb')
          THEN t."raakadataJson"::jsonb END AS payload
      FROM "TrialEntry" t
      WHERE t.lahde <> 'LEGACY_AKOEALL'
        AND (t.koetyyppi = 'KOKOKAUDENKOE' OR t.lahde = 'KOIRATIETOKANTA_API')
    )
    SELECT DISTINCT e.id
    FROM candidates c JOIN "TrialEvent" e ON e.id = c."trialEventId"
    WHERE e."kokoKaudenKoeAvain" IS NULL
      AND (c.koetyyppi = 'KOKOKAUDENKOE'
           OR lower(btrim(c.payload->>'koekaudenkoe')) IN ('1', 'true'))
      AND (e.koepaiva BETWEEN ${from}::date AND ${to}::date
           OR left(btrim(c.payload->>'Koepvm'), 10) BETWEEN ${from} AND ${to})
  `;
  return tx.trialEvent.findMany({
    where: { id: { in: ids.map(({ id }) => id) } },
    orderBy: { id: "asc" },
    include: {
      entries: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          lahde: true,
          koetyyppi: true,
          rekisterinumeroSnapshot: true,
          yksilointiAvain: true,
          raakadataJson: true,
        },
      },
    },
  });
}

async function readSnapshot(tx: Prisma.TransactionClient, entryIds: string[]) {
  return tx.trialEntry.findMany({
    where: { id: { in: entryIds } },
    orderBy: { id: "asc" },
    select: {
      id: true,
      dogId: true,
      eras: {
        orderBy: { id: "asc" },
        select: {
          id: true,
          lisatiedot: { orderBy: { id: "asc" }, select: { id: true } },
        },
      },
    },
  });
}

function repairRepository(
  tx: Prisma.TransactionClient,
  range: { from: string; to: string },
) {
  return {
    loadEvents: () => loadEvents(tx, range.from, range.to),
    listRuleWindows: () => listActiveTrialRuleWindowsDb(tx),
    readSnapshot: (ids: string[]) => readSnapshot(tx, ids),
    async findUsedKeys(keys: string[]) {
      // Every committed keyed event has an entry with the same unique key.
      const entries = await tx.trialEntry.findMany({
        where: { yksilointiAvain: { in: keys } },
        select: { yksilointiAvain: true },
      });
      return new Set(entries.map((entry) => entry.yksilointiAvain));
    },
    async write(changes: RepairChange[]) {
      for (const { oldEventId, entryId, data, keepEvent } of changes) {
        const event = keepEvent
          ? await tx.trialEvent.update({ where: { id: oldEventId }, data })
          : await tx.trialEvent.create({ data });
        await tx.trialEntry.update({
          where: { id: entryId, trialEventId: oldEventId },
          data: {
            trialEventId: event.id,
            yksilointiAvain: data.kokoKaudenKoeAvain,
          },
        });
      }
      // A dry run rolls back before commit, so force deferred checks here.
      await tx.$executeRaw`SET CONSTRAINTS ALL IMMEDIATE`;
    },
  };
}

export function runSeasonTrialRepairDb<T>(
  range: { from: string; to: string },
  run: (repository: ReturnType<typeof repairRepository>) => Promise<T>,
): Promise<T> {
  return runInAuditContextDb(
    { source: "SCRIPT", intent: "REPAIR_KOKOKAUDENKOE" },
    async (tx) => {
      // Avoid racing the old SKLid-based writer during the one-off split.
      await tx.$executeRaw`LOCK TABLE "TrialEvent", "TrialEntry" IN SHARE ROW EXCLUSIVE MODE NOWAIT`;
      return run(repairRepository(tx, range));
    },
    { maxWait: 5_000, timeout: 60_000 },
  );
}
