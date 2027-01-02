import { ADMIN_WRITE_TX_CONFIG } from "@db/core/interactive-write-transaction";
import { prisma } from "@db/core/prisma";

export type UpdateAdminTrialEventWriteRequestDb = {
  trialEventId: string;
  eventDate: Date;
  eventPlace: string;
  jarjestaja: string | null;
  ylituomari?: string | null;
  ylituomariNumero?: string | null;
  ytKertomus: string | null;
  kennelpiiri: string | null;
  kennelpiirinro: string | null;
  sklKoeId: number | null;
};

export type UpdateAdminTrialEventWriteResultDb =
  | { status: "not_found" }
  | { status: "identity_changed" }
  | { status: "updated"; trialEventId: string };

// Date and ordinary SKL ID are preconditions, never writable metadata.
export async function updateAdminTrialEventWriteDb(
  input: UpdateAdminTrialEventWriteRequestDb,
): Promise<UpdateAdminTrialEventWriteResultDb> {
  return prisma.$transaction(async (tx) => {
    const stored = await tx.trialEvent.findUnique({
      where: { id: input.trialEventId },
      select: { ylituomariNimi: true, ylituomariNumero: true },
    });
    if (!stored) return { status: "not_found" };
    const updated = await tx.trialEvent.updateMany({
      where: {
        id: input.trialEventId,
        koepaiva: input.eventDate,
        sklKoeId: input.sklKoeId,
      },
      data: {
        koekunta: input.eventPlace,
        jarjestaja: input.jarjestaja,
        ...(input.ylituomari !== undefined && {
          ylituomariNimi: input.ylituomari,
          ylituomariNumero: input.ylituomariNumero,
        }),
        ytKertomus: input.ytKertomus,
        kennelpiiri: input.kennelpiiri,
        kennelpiirinro: input.kennelpiirinro,
      },
    });

    if (updated.count === 0) {
      return { status: "identity_changed" };
    }

    if (
      input.ylituomari !== undefined &&
      ((stored.ylituomariNimi?.trim() || null) !== input.ylituomari ||
        (stored.ylituomariNumero?.trim() || null) !== input.ylituomariNumero)
    ) {
      await tx.trialEntry.updateMany({
        where: { trialEventId: input.trialEventId },
        data: {
          tuom1: input.ylituomari,
          ylituomariNumeroSnapshot: input.ylituomariNumero,
        },
      });
    }

    return {
      status: "updated",
      trialEventId: input.trialEventId,
    };
  }, ADMIN_WRITE_TX_CONFIG);
}
