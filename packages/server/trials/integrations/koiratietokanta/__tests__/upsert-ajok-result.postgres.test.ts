import { randomInt, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const testUrl = process.env.AJOK_TEST_DATABASE_URL;
const raceLockId = 46823711;
const registrationPrefix = `AJOKTEST-${randomUUID().toUpperCase()}`;
const sklIds: number[] = [];

let prisma: typeof import("@beagle/db").prisma;
let submit: typeof import("../upsert-ajok-result").upsertKoiratietokantaAjokResultService;

function payload() {
  const SKLid = randomInt(1000000000, 2147483648);
  sklIds.push(SKLid);
  return {
    SKLid,
    REKISTERINUMERO: `${registrationPrefix}-${sklIds.length}`,
    Koepvm: "2026-03-01",
    KOEPAIKKA: "Helsinki",
    SKLkoemuoto: "AJOK",
    koekaudenkoe: "1",
    yt: "First judge",
    YTkertomus: "First report",
    I_AJO_MIN: "30",
    "111_PALJAS_MAA": "1",
  };
}

function readPerformances(registration: string) {
  return prisma.trialEvent.findMany({
    where: { entries: { some: { rekisterinumeroSnapshot: registration } } },
    include: {
      entries: { include: { eras: { include: { lisatiedot: true } } } },
    },
    orderBy: { koepaiva: "asc" },
  });
}

function savedIds(result: Awaited<ReturnType<typeof submit>>, status: number) {
  expect(result.status).toBe(status);
  if (!result.body.ok) throw new Error(result.body.error);
  const { trialEventId, trialEntryId, created, updated } = result.body.data;
  expect({ created, updated }).toEqual({
    created: status === 201,
    updated: status === 200,
  });
  return { trialEventId, trialEntryId };
}

async function submitConcurrently(
  first: ReturnType<typeof payload>,
  second: ReturnType<typeof payload>,
) {
  // Hold both INSERTs in the test trigger before either can write the parent.
  let submissions: Promise<Awaited<ReturnType<typeof submit>>[]> | undefined;
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${raceLockId}::bigint)`;
      submissions = Promise.all([submit(first), submit(second)]);
      await vi.waitFor(
        async () => {
          const [locks] = await tx.$queryRaw<{ count: number }[]>`
            SELECT count(*)::int AS count FROM pg_locks
            WHERE locktype = 'advisory'
              AND database = (SELECT oid FROM pg_database WHERE datname = current_database())
              AND classid = 0 AND objid = ${raceLockId}::oid AND NOT granted
          `;
          expect(locks?.count).toBe(2);
        },
        { timeout: 2000 },
      );
    });
  } finally {
    await submissions;
  }
  if (!submissions) throw new Error("No concurrent submissions started.");
  return submissions;
}

describe.skipIf(!testUrl)("Koiratietokanta AJOK upsert in PostgreSQL", () => {
  beforeAll(async () => {
    const url = new URL(testUrl!);
    if (
      !["postgresql:", "postgres:"].includes(url.protocol) ||
      url.hostname !== "127.0.0.1" ||
      url.pathname !== "/beagle_ajok_test" ||
      url.search !== ""
    ) {
      throw new Error(
        "AJOK tests require an isolated loopback database named beagle_ajok_test.",
      );
    }

    vi.stubEnv("DATABASE_URL", testUrl);
    const db = await import("@beagle/db");
    if (db.resolveDatabaseUrl() !== testUrl) {
      throw new Error(
        "AJOK tests require the isolated test URL as the runtime database.",
      );
    }
    prisma = db.prisma;
    ({ upsertKoiratietokantaAjokResultService: submit } =
      await import("../upsert-ajok-result"));

    await prisma.$executeRaw`
      CREATE OR REPLACE FUNCTION ajok_test_gate_insert() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        IF NEW.koekunta LIKE 'AJOK TEST RACE%' THEN
          IF position('ON CONFLICT ("kokoKaudenKoeAvain")' IN current_query()) = 0 THEN
            RAISE EXCEPTION 'Expected native PostgreSQL upsert on the performance key';
          END IF;
          PERFORM pg_advisory_xact_lock_shared(46823711);
        END IF;
        RETURN NEW;
      END;
      $$
    `;
    await prisma.$executeRaw`
      CREATE OR REPLACE TRIGGER ajok_test_gate_insert BEFORE INSERT ON "TrialEvent"
      FOR EACH ROW EXECUTE FUNCTION ajok_test_gate_insert()
    `;
  }, 30000);

  afterAll(async () => {
    try {
      if (!prisma) return;
      await prisma.$executeRaw`DROP TRIGGER IF EXISTS ajok_test_gate_insert ON "TrialEvent"`;
      await prisma.$executeRaw`DROP FUNCTION IF EXISTS ajok_test_gate_insert()`;
      await prisma.trialEvent.deleteMany({
        where: {
          OR: [
            { sklKoeId: { in: sklIds } },
            { kokoKaudenKoeSklId: { in: sklIds } },
          ],
        },
      });
    } finally {
      await prisma?.$disconnect();
      vi.unstubAllEnvs();
    }
  });

  async function adminFixture() {
    const { prepareAdminTrial } = await import("@server/admin/trials/manage");
    const admin = {
      id: "admin",
      role: "ADMIN" as const,
      username: null,
      email: "admin@example.com",
    };
    const source = payload();
    const request = {
      koetyyppi: "KOKOKAUDENKOE" as const,
      event: {
        eventDate: source.Koepvm,
        eventPlace: source.KOEPAIKKA,
        sklKoeId: source.SKLid,
        jarjestaja: null,
        ylituomari: null,
        ylituomariNumero: null,
        ytKertomus: null,
        kennelpiiri: null,
        kennelpiirinro: null,
      },
    };
    const preview = await prepareAdminTrial(request, admin);
    if (!preview.body.ok) throw new Error(preview.body.error);
    const firstEntry = {
      registrationNo: source.REKISTERINUMERO.toLowerCase(),
      entry: {
        koemuoto: "AJOK",
        rank: null,
        award: null,
        points: 51,
        judge: null,
      },
      eras: [
        {
          era: 1,
          alkoi: null,
          hakumin: null,
          ajomin: 30,
          haku: null,
          hauk: null,
          yva: null,
          hlo: null,
          alo: null,
          tja: null,
          pin: null,
          huomautusTeksti: null,
        },
      ],
      lisatiedotRows: [],
    };
    return {
      admin,
      source,
      request,
      firstEntry,
      event: preview.body.data.event,
    };
  }

  it("finds all same-grant performances and deletes only the selected event and result", async () => {
    const { deleteAdminTrialEntry } =
      await import("@server/admin/trials/manage");
    const { searchAdminTrialsDb } = await import("@beagle/db");
    const { admin, source } = await adminFixture();
    const first = savedIds(await submit(source), 201);
    const second = savedIds(
      await submit({ ...source, REKISTERINUMERO: payload().REKISTERINUMERO }),
      201,
    );
    const third = savedIds(
      await submit({ ...source, Koepvm: "2026-03-02" }),
      201,
    );
    async function matchingEvents() {
      const { items } = await searchAdminTrialsDb({
        query: String(source.SKLid),
      });
      return items
        .filter((item) => item.kokoKaudenKoeSklId === source.SKLid)
        .map((item) => item.trialEventId)
        .sort();
    }
    expect(await matchingEvents()).toEqual(
      [first.trialEventId, second.trialEventId, third.trialEventId].sort(),
    );
    await expect(deleteAdminTrialEntry(first, admin)).resolves.toMatchObject({
      body: { ok: true, data: { deletedTrialEvent: true } },
    });
    expect(await matchingEvents()).toEqual(
      [second.trialEventId, third.trialEventId].sort(),
    );
    expect(
      await prisma.trialEvent.findUnique({ where: { id: first.trialEventId } }),
    ).toBeNull();
    expect(
      await prisma.trialEntry.findUnique({ where: { id: first.trialEntryId } }),
    ).toBeNull();
  });

  it("accepts one concurrent admin creation and lets the API update the same performance", async () => {
    const { createAdminTrialWithEntry } =
      await import("@server/admin/trials/manage");
    const { admin, source, request, firstEntry, event } = await adminFixture();
    const save = () =>
      createAdminTrialWithEntry(
        {
          ...request,
          firstEntry,
          expectedTrialRuleWindowId: event.trialRuleWindowId,
        },
        admin,
      );
    const results = await Promise.all([save(), save()]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    expect(results.find((result) => result.status === 409)?.body).toMatchObject(
      { code: "SEASON_TRIAL_CONFLICT" },
    );
    const winner = results.find((result) => result.status === 201);
    if (!winner?.body.ok) throw new Error("Missing created trial.");
    expect(await readPerformances(source.REKISTERINUMERO)).toHaveLength(1);
    expect(savedIds(await submit(source), 200)).toEqual(winner.body.data);
  });

  it("rolls back the admin event when the second era violates uniqueness", async () => {
    const { firstEntry, event, source } = await adminFixture();
    // Bypass service validation to force a real child constraint failure.
    const { createAdminTrialWithEntryDb } = await import("@beagle/db");
    const { parseAdminTrialEntryWriteInput } =
      await import("@server/admin/trials/manage/internal/parse-admin-trial-entry-write-input");
    const parsed = parseAdminTrialEntryWriteInput(firstEntry, {
      mode: "create",
    });
    if (!parsed.ok) throw new Error(parsed.issue.reason);
    await expect(
      createAdminTrialWithEntryDb({
        event,
        seasonKey: null,
        firstEntry: {
          ...parsed.data,
          entry: { ...parsed.data.entry, koetyyppi: "NORMAL" },
          canonicalRegistrationNo: source.REKISTERINUMERO,
          eras: [...parsed.data.eras, ...parsed.data.eras],
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
    expect(
      await prisma.trialEvent.findUnique({ where: { sklKoeId: source.SKLid } }),
    ).toBeNull();
  });

  it("stores three distinct performances under one SKLid and updates only the matching result", async () => {
    const first = payload();
    const second = {
      ...first,
      REKISTERINUMERO: `${first.REKISTERINUMERO}-OTHER`,
      KOEPAIKKA: "Turku",
      yt: "Second judge",
      SKLkoemuoto: "BEAJ",
    };
    const third = {
      ...first,
      Koepvm: "2026-03-02",
      KOEPAIKKA: "Oulu",
      yt: "Third judge",
    };
    const original = await submit(first);
    const firstIds = savedIds(original, 201);
    expect(original.body).toMatchObject({
      data: { warnings: [{ code: "DOG_NOT_FOUND" }] },
    });
    const secondIds = savedIds(await submit(second), 201);
    const thirdIds = savedIds(await submit(third), 201);
    expect(
      new Set([
        firstIds.trialEventId,
        secondIds.trialEventId,
        thirdIds.trialEventId,
      ]).size,
    ).toBe(3);

    const updated = {
      ...first,
      REKISTERINUMERO: ` ${first.REKISTERINUMERO.toLowerCase()} `,
      yt: "New judge",
      YTkertomus: "New report",
    };
    expect(savedIds(await submit(updated), 200)).toEqual(firstIds);
    const firstDog = await readPerformances(first.REKISTERINUMERO);
    expect(firstDog).toMatchObject([
      {
        id: firstIds.trialEventId,
        koepaiva: new Date(first.Koepvm),
        koekunta: "Helsinki",
        ylituomariNimi: "New judge",
        ytKertomus: "New report",
        sklKoeId: null,
        kokoKaudenKoeSklId: first.SKLid,
        entries: [{ id: firstIds.trialEntryId, dogId: null }],
      },
      {
        id: thirdIds.trialEventId,
        koepaiva: new Date(third.Koepvm),
        koekunta: "Oulu",
        ylituomariNimi: "Third judge",
        entries: [{ id: thirdIds.trialEntryId }],
      },
    ]);
    expect(await readPerformances(second.REKISTERINUMERO)).toMatchObject([
      {
        id: secondIds.trialEventId,
        koepaiva: new Date(second.Koepvm),
        koekunta: "Turku",
        ylituomariNimi: "Second judge",
        entries: [{ id: secondIds.trialEntryId, koemuoto: "BEAJ" }],
      },
    ]);
  });

  it("rejects an empty keyed event at commit", async () => {
    const request = payload();
    const key = `KOKOKAUDENKOE:${request.Koepvm}|REG:${request.REKISTERINUMERO}`;
    let insertCompleted = false;
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.trialEvent.create({
          data: {
            koepaiva: new Date(request.Koepvm),
            koekunta: request.KOEPAIKKA,
            kokoKaudenKoeAvain: key,
            kokoKaudenKoeSklId: request.SKLid,
          },
        });
        insertCompleted = true;
      }),
    ).rejects.toThrow();
    expect(insertCompleted).toBe(true);
    expect(
      await prisma.trialEvent.count({ where: { kokoKaudenKoeAvain: key } }),
    ).toBe(0);
  });

  it("rejects a second dog in a keyed event at commit and keeps the first result", async () => {
    const request = payload();
    const { trialEventId, trialEntryId } = savedIds(await submit(request), 201);
    const registration = `${request.REKISTERINUMERO}-OTHER`;
    let insertCompleted = false;
    await expect(
      prisma.$transaction(async (tx) => {
        await tx.trialEntry.create({
          data: {
            trialEventId,
            rekisterinumeroSnapshot: registration,
            yksilointiAvain: `KOKOKAUDENKOE:${request.Koepvm}|REG:${registration}`,
            koetyyppi: "KOKOKAUDENKOE",
            lahde: "MANUAL_ADMIN",
          },
        });
        insertCompleted = true;
      }),
    ).rejects.toThrow();
    expect(insertCompleted).toBe(true);
    expect(
      await prisma.trialEntry.findMany({
        where: { trialEventId },
        select: { id: true },
      }),
    ).toEqual([{ id: trialEntryId }]);
  });

  it("replaces a keyed manual result and preserves its IDs and unmatched dog link", async () => {
    const request = payload();
    const key = `KOKOKAUDENKOE:${request.Koepvm}|REG:${request.REKISTERINUMERO}`;
    const dog = await prisma.dog.create({ data: { name: "AJOK test dog" } });
    try {
      const manual = await prisma.trialEvent.create({
        data: {
          koepaiva: new Date(request.Koepvm),
          koekunta: "Manual place",
          kokoKaudenKoeAvain: key,
          kokoKaudenKoeSklId: request.SKLid,
          entries: {
            create: {
              rekisterinumeroSnapshot: request.REKISTERINUMERO,
              yksilointiAvain: key,
              koetyyppi: "KOKOKAUDENKOE",
              lahde: "MANUAL_ADMIN",
              tja: 1,
              dogId: dog.id,
              eras: { create: { era: 4 } },
            },
          },
        },
        include: { entries: true },
      });
      const result = await submit(request);
      expect(savedIds(result, 200)).toEqual({
        trialEventId: manual.id,
        trialEntryId: manual.entries[0]?.id,
      });
      expect(result.body).toMatchObject({
        data: {
          warnings: expect.not.arrayContaining([
            expect.objectContaining({ code: "DOG_NOT_FOUND" }),
          ]),
        },
      });
      expect(await readPerformances(request.REKISTERINUMERO)).toMatchObject([
        {
          koekunta: request.KOEPAIKKA,
          entries: [
            {
              dogId: dog.id,
              tja: null,
              lahde: "KOIRATIETOKANTA_API",
              eras: [{ era: 1 }],
            },
          ],
        },
      ]);
    } finally {
      await prisma.dog.delete({ where: { id: dog.id } });
    }
  });

  it("rejects PITKAKOE and groups ordinary entries by SKLid", async () => {
    const ordinary = { ...payload(), koekaudenkoe: "0" };
    const second = {
      ...ordinary,
      REKISTERINUMERO: `${ordinary.REKISTERINUMERO}-OLD`,
      pitkakoe: "0",
    };
    const ordinaryIds = savedIds(await submit(ordinary), 201);
    expect(await submit({ ...second, pitkakoe: true })).toMatchObject({
      status: 400,
      body: { code: "VALIDATION_ERROR" },
    });
    const secondIds = savedIds(await submit(second), 201);
    expect(ordinaryIds.trialEventId).toBe(secondIds.trialEventId);
    expect(ordinaryIds.trialEntryId).not.toBe(secondIds.trialEntryId);
    const event = await prisma.trialEvent.findUniqueOrThrow({
      where: { sklKoeId: ordinary.SKLid },
      include: { entries: { orderBy: { rekisterinumeroSnapshot: "asc" } } },
    });
    expect(event).toMatchObject({
      kokoKaudenKoeAvain: null,
      kokoKaudenKoeSklId: null,
      entries: [
        {
          koetyyppi: "NORMAL",
          yksilointiAvain: `SKL:${ordinary.SKLid}|REG:${ordinary.REKISTERINUMERO}`,
        },
        {
          koetyyppi: "NORMAL",
          yksilointiAvain: `SKL:${ordinary.SKLid}|REG:${second.REKISTERINUMERO}`,
        },
      ],
    });
  });

  it.each([false, true])(
    "serializes concurrent first submissions (SKLid conflict: %s)",
    async (conflict) => {
      const first = { ...payload(), KOEPAIKKA: "AJOK TEST RACE first" };
      const second = {
        ...first,
        SKLid: conflict ? payload().SKLid : first.SKLid,
        KOEPAIKKA: "AJOK TEST RACE second",
        I_AJO_MIN: "40",
        "111_PALJAS_MAA": "2",
      };
      const requests = [first, second];
      const results = await submitConcurrently(first, second);
      const created = results.findIndex((result) => result.status === 201);
      expect(created).toBeGreaterThanOrEqual(0);
      const ids = savedIds(results[created]!, 201);
      const other = results[1 - created]!;
      if (conflict) {
        expect(other).toMatchObject({
          status: 409,
          body: { ok: false, code: "SEASON_TRIAL_SKL_ID_CONFLICT" },
        });
      } else {
        expect(savedIds(other, 200)).toEqual(ids);
      }
      const accepted = requests[conflict ? created : 1 - created]!;
      expect(await readPerformances(first.REKISTERINUMERO)).toMatchObject([
        {
          id: ids.trialEventId,
          kokoKaudenKoeSklId: accepted.SKLid,
          koekunta: accepted.KOEPAIKKA,
          entries: [
            {
              id: ids.trialEntryId,
              raakadataJson: JSON.stringify(accepted),
              eras: [
                {
                  era: 1,
                  ajomin: Number(accepted.I_AJO_MIN),
                  lisatiedot: [
                    { koodi: "11", arvo: accepted["111_PALJAS_MAA"] },
                  ],
                },
              ],
            },
          ],
        },
      ]);
    },
  );

  it("rolls back both creation and replacement if an era write fails", async () => {
    const valid = payload();
    // The integer parses, but it overflows the database field on the second era.
    const invalid = {
      ...valid,
      KOEPAIKKA: "Failed update",
      II_AJO_MIN: "2147483648",
    };
    const failed = {
      status: 500,
      body: { ok: false, code: "UNEXPECTED_ERROR" },
    };
    await expect(submit(invalid)).resolves.toMatchObject(failed);
    expect(
      await prisma.trialEvent.count({
        where: { kokoKaudenKoeSklId: valid.SKLid },
      }),
    ).toBe(0);
    expect(
      await prisma.trialEntry.count({
        where: { rekisterinumeroSnapshot: valid.REKISTERINUMERO },
      }),
    ).toBe(0);

    savedIds(await submit(valid), 201);
    const before = await readPerformances(valid.REKISTERINUMERO);
    await expect(submit(invalid)).resolves.toMatchObject(failed);
    expect(await readPerformances(valid.REKISTERINUMERO)).toEqual(before);
  });
});
