import { ADMIN_WRITE_TX_CONFIG } from "@db/core/interactive-write-transaction";
import { prisma } from "@db/core/prisma";
import { Prisma, type TrialSourceTag } from "@prisma/client";
import { buildTrialEntryIdentity } from "@db/trials/core/trial-entry-identity";
import type { AdminTrialEntryWriteDataDb } from "./trial-entry-write";

export type CreateAdminTrialEntryWriteRequestDb = AdminTrialEntryWriteDataDb & {
  entry: AdminTrialEntryWriteDataDb["entry"] & {
    koetyyppi: "NORMAL" | "KOKOKAUDENKOE";
  };
  trialEventId: string;
  canonicalRegistrationNo: string;
};

export type CreateAdminTrialEntryWriteResultDb =
  | { status: "event_not_found" }
  | { status: "event_missing_skl_id" }
  | { status: "registration_conflict" }
  | { status: "created"; trialEventId: string; trialEntryId: string };

function decimal(value: number | null): Prisma.Decimal | null {
  return value === null ? null : new Prisma.Decimal(value);
}

// Prisma's PostgreSQL driver adapter reports fields on the underlying cause.
export function uniqueTarget(error: unknown): unknown {
  if (
    !(error instanceof Prisma.PrismaClientKnownRequestError) ||
    error.code !== "P2002"
  ) {
    return undefined;
  }
  const adapter = error.meta?.driverAdapterError as
    | { cause?: { constraint?: { fields?: unknown } } }
    | undefined;
  return adapter?.cause?.constraint?.fields ?? error.meta?.target;
}

export function isEntryIdentityConflict(target: unknown): boolean {
  if (Array.isArray(target)) {
    const fields = target.map(String);
    return (
      (fields.length === 1 && fields[0] === "yksilointiAvain") ||
      (fields.length === 2 &&
        fields.includes("trialEventId") &&
        fields.includes("rekisterinumeroSnapshot"))
    );
  }

  return [
    "yksilointiAvain",
    "trialEventId_rekisterinumeroSnapshot",
    "TrialEntry_yksilointiAvain_key",
    "TrialEntry_trialEventId_rekisterinumeroSnapshot_key",
  ].includes(String(target ?? ""));
}

// Creates one complete manual result and all nested rows atomically.
export async function createAdminTrialEntryWriteDb(
  input: CreateAdminTrialEntryWriteRequestDb,
): Promise<CreateAdminTrialEntryWriteResultDb> {
  try {
    return await prisma.$transaction(async (tx) => {
      const event = await tx.trialEvent.findUnique({
        where: { id: input.trialEventId },
        select: { id: true, sklKoeId: true, kokoKaudenKoeAvain: true },
      });
      if (!event) return { status: "event_not_found" } as const;
      if (event.kokoKaudenKoeAvain || event.sklKoeId === null)
        return { status: "event_missing_skl_id" } as const;
      const yksilointiAvain = buildTrialEntryIdentity(
        event.sklKoeId,
        input.canonicalRegistrationNo,
      );

      const duplicate = await tx.trialEntry.findFirst({
        where: {
          OR: [
            { yksilointiAvain },
            {
              trialEventId: event.id,
              rekisterinumeroSnapshot: input.canonicalRegistrationNo,
            },
          ],
        },
        select: { id: true },
      });
      if (duplicate) return { status: "registration_conflict" } as const;

      return insertTrialEntry(tx, input, yksilointiAvain);
    }, ADMIN_WRITE_TX_CONFIG);
  } catch (error) {
    if (isEntryIdentityConflict(uniqueTarget(error)))
      return { status: "registration_conflict" };
    throw error;
  }
}

// Both creation paths must use the caller's transaction for every child row.
export async function insertTrialEntry(
  tx: Prisma.TransactionClient,
  input: CreateAdminTrialEntryWriteRequestDb,
  yksilointiAvain: string,
) {
  const registration = await tx.dogRegistration.findUnique({
    where: { registrationNo: input.canonicalRegistrationNo },
    select: { dogId: true },
  });
  const entry = input.entry;
  const created = await tx.trialEntry.create({
    data: {
      trialEventId: input.trialEventId,
      dogId: registration?.dogId ?? null,
      yksilointiAvain,
      lahde: "MANUAL_ADMIN" as TrialSourceTag,
      rekisterinumeroSnapshot: input.canonicalRegistrationNo,
      raakadataJson: null,
      koemaasto: entry.koemaasto,
      koemuoto: entry.koemuoto,
      koetyyppi: entry.koetyyppi,
      ke: entry.ke,
      lk: entry.lk,
      pa: entry.award,
      sija: entry.rank,
      piste: decimal(entry.points),
      koiriaLuokassa: entry.koiriaLuokassa,
      hyvaksytytAjominuutit: entry.hyvaksytytAjominuutit,
      ajoajanPisteet: decimal(entry.ajoajanPisteet),
      haku: decimal(entry.haku),
      hauk: decimal(entry.hauk),
      yva: decimal(entry.yva),
      hlo: decimal(entry.hlo),
      alo: decimal(entry.alo),
      tja: decimal(entry.tja),
      pin: decimal(entry.pin),
      ansiopisteetYhteensa: decimal(entry.ansiopisteetYhteensa),
      tappiopisteetYhteensa: decimal(entry.tappiopisteetYhteensa),
      tuom1: entry.judge,
      huomautus: entry.huomautus,
      huomautusTeksti: entry.huomautusTeksti,
      ylituomariNumeroSnapshot: entry.ylituomariNumeroSnapshot,
      ryhmatuomariNimi: entry.ryhmatuomariNimi,
      palkintotuomariNimi: entry.palkintotuomariNimi,
      omistajaSnapshot: entry.omistajaSnapshot,
      omistajanKotikuntaSnapshot: entry.omistajanKotikuntaSnapshot,
    },
    select: { id: true },
  });

  for (const eraWrite of input.eras) {
    const era = await tx.trialEra.create({
      data: {
        trialEntryId: created.id,
        era: eraWrite.era,
        alkoi: eraWrite.alkoi,
        hakumin: eraWrite.hakumin,
        ajomin: eraWrite.ajomin,
        haku: decimal(eraWrite.haku),
        hauk: decimal(eraWrite.hauk),
        yva: decimal(eraWrite.yva),
        hlo: decimal(eraWrite.hlo),
        alo: decimal(eraWrite.alo),
        tja: decimal(eraWrite.tja),
        pin: decimal(eraWrite.pin),
        huomautusTeksti: eraWrite.huomautusTeksti,
        raakadataJson: null,
      },
      select: { id: true, era: true },
    });
    const items =
      input.lisatiedotByEra.find((item) => item.era === era.era)?.items ?? [];
    if (items.length) {
      await tx.trialEraLisatieto.createMany({
        data: items.map((item) => ({ trialEraId: era.id, ...item })),
      });
    }
  }

  return {
    status: "created",
    trialEventId: input.trialEventId,
    trialEntryId: created.id,
  } as const;
}
