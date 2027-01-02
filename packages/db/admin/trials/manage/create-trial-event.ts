import { prisma } from "@db/core/prisma";

export type CreateAdminTrialEventWriteRequestDb = {
  eventDate: Date;
  eventPlace: string;
  jarjestaja: string | null;
  ylituomari: string | null;
  ylituomariNumero: string | null;
  ytKertomus: string | null;
  kennelpiiri: string | null;
  kennelpiirinro: string | null;
  sklKoeId: number;
  trialRuleWindowId: string | null;
};

export async function findAdminTrialBySklIdDb(sklKoeId: number) {
  return prisma.trialEvent.findUnique({
    where: { sklKoeId },
    select: { id: true },
  });
}

export function trialEventData(input: CreateAdminTrialEventWriteRequestDb) {
  return {
    koepaiva: input.eventDate,
    koekunta: input.eventPlace,
    jarjestaja: input.jarjestaja,
    ylituomariNimi: input.ylituomari,
    ylituomariNumero: input.ylituomariNumero,
    ytKertomus: input.ytKertomus,
    kennelpiiri: input.kennelpiiri,
    kennelpiirinro: input.kennelpiirinro,
    sklKoeId: input.sklKoeId,
    trialRuleWindowId: input.trialRuleWindowId,
  };
}
