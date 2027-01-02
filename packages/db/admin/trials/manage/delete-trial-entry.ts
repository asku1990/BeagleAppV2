import { prisma } from "@db/core/prisma";
import { ADMIN_WRITE_TX_CONFIG } from "@db/core/interactive-write-transaction";

export type DeleteAdminTrialEntryWriteRequestDb = {
  trialEventId: string;
  trialEntryId: string;
};

export type DeleteAdminTrialEntryWriteResultDb =
  | { status: "not_found" }
  | {
      status: "deleted";
      deletedTrialEntryId: string;
      trialEventId: string;
      deletedTrialEvent: boolean;
    };

// Deleting TrialEntry cascades to TrialEra and TrialEraLisatieto.
// Only keyed season events must disappear with their sole result.
export async function deleteAdminTrialEntryWriteDb(
  input: DeleteAdminTrialEntryWriteRequestDb,
): Promise<DeleteAdminTrialEntryWriteResultDb> {
  return prisma.$transaction(async (tx) => {
    // Match the API lock order (event first). The FK cascades to the sole entry.
    const parent = await tx.trialEvent.deleteMany({
      where: {
        id: input.trialEventId,
        kokoKaudenKoeAvain: { not: null },
        entries: { some: { id: input.trialEntryId } },
      },
    });
    if (parent.count === 0) {
      const deleted = await tx.trialEntry.deleteMany({
        where: {
          id: input.trialEntryId,
          trialEventId: input.trialEventId,
          trialEvent: { kokoKaudenKoeAvain: null },
        },
      });
      if (!deleted.count) return { status: "not_found" };
    }
    return {
      status: "deleted",
      deletedTrialEntryId: input.trialEntryId,
      trialEventId: input.trialEventId,
      deletedTrialEvent: parent.count === 1,
    };
  }, ADMIN_WRITE_TX_CONFIG);
}
