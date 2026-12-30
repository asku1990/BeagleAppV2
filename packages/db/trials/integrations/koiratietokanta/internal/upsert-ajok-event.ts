import type { Prisma } from "@prisma/client";

type AjokEventIdentity =
  | {
      sklKoeId: number;
      kokoKaudenKoeSklId?: null;
      kokoKaudenKoeAvain?: null;
    }
  | {
      sklKoeId: null;
      kokoKaudenKoeSklId: number;
      kokoKaudenKoeAvain: string;
    };

export type KoiratietokantaAjokEventDbInput = AjokEventIdentity & {
  koepaiva: Date;
  koekunta: string;
  jarjestaja: string | null;
  kennelpiiri: string | null;
  kennelpiirinro: string | null;
  trialRuleWindowId: string | null;
  ylituomariNimi: string | null;
  ylituomariNumero: string | null;
  ytKertomus: string | null;
};

export class SeasonTrialSklIdConflictError extends Error {
  constructor() {
    super("The season-long trial already has a different SKLid.");
    this.name = "SeasonTrialSklIdConflictError";
  }
}

// Upsert the parent before reading the entry so same-key writes serialize.
export async function upsertAjokEvent(
  tx: Prisma.TransactionClient,
  input: KoiratietokantaAjokEventDbInput,
) {
  const { sklKoeId, kokoKaudenKoeAvain, kokoKaudenKoeSklId, ...metadata } =
    input;

  if (sklKoeId !== null) {
    return tx.trialEvent.upsert({
      where: { sklKoeId },
      create: { ...metadata, sklKoeId, legacyEventKey: null },
      update: metadata,
      select: { id: true },
    });
  }

  const event = await tx.trialEvent.upsert({
    where: { kokoKaudenKoeAvain },
    create: {
      ...metadata,
      sklKoeId: null,
      legacyEventKey: null,
      kokoKaudenKoeAvain,
      kokoKaudenKoeSklId,
    },
    update: metadata,
    select: { id: true, kokoKaudenKoeSklId: true },
  });

  if (event.kokoKaudenKoeSklId !== kokoKaudenKoeSklId) {
    throw new SeasonTrialSklIdConflictError();
  }
  return event;
}
