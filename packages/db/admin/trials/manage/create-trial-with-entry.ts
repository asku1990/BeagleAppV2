import { ADMIN_WRITE_TX_CONFIG } from "@db/core/interactive-write-transaction";
import { prisma } from "@db/core/prisma";
import { buildTrialEntryIdentity } from "@db/trials/core/trial-entry-identity";
import {
  insertTrialEntry,
  isEntryIdentityConflict,
  uniqueTarget,
  type CreateAdminTrialEntryWriteRequestDb,
} from "./create-trial-entry";
import {
  trialEventData,
  type CreateAdminTrialEventWriteRequestDb,
} from "./create-trial-event";

type Input = {
  event: CreateAdminTrialEventWriteRequestDb;
  firstEntry: Omit<CreateAdminTrialEntryWriteRequestDb, "trialEventId">;
  seasonKey: string | null;
};

// Insert only. Catch uniqueness errors after rollback, including a conflicting child.
export async function createAdminTrialWithEntryDb({
  event,
  firstEntry,
  seasonKey,
}: Input) {
  try {
    return await prisma.$transaction(async (tx) => {
      const created = await tx.trialEvent.create({
        data: {
          ...trialEventData(event),
          sklKoeId: seasonKey === null ? event.sklKoeId : null,
          kokoKaudenKoeSklId: seasonKey === null ? null : event.sklKoeId,
          kokoKaudenKoeAvain: seasonKey,
        },
        select: { id: true },
      });
      return insertTrialEntry(
        tx,
        { ...firstEntry, trialEventId: created.id },
        seasonKey ??
          buildTrialEntryIdentity(
            event.sklKoeId,
            firstEntry.canonicalRegistrationNo,
          ),
      );
    }, ADMIN_WRITE_TX_CONFIG);
  } catch (error) {
    const target = uniqueTarget(error);
    const field = Array.isArray(target) ? target.join(",") : target;
    if (field === "sklKoeId" || field === "TrialEvent_sklKoeId_key")
      return { status: "skl_conflict" } as const;
    if (
      field === "kokoKaudenKoeAvain" ||
      field === "TrialEvent_kokoKaudenKoeAvain_key"
    )
      return { status: "season_conflict" } as const;
    if (isEntryIdentityConflict(target))
      return {
        status:
          seasonKey === null ? "registration_conflict" : "season_conflict",
      } as const;
    throw error;
  }
}
