import { DOG_REGISTRY_IMPORT_TX_CONFIG } from "@db/core/interactive-write-transaction";
import {
  runInAuditContextDb,
  type AuditContextDb,
} from "@db/core/audit-context";
import type { DogImportStateDb, DogImportWritePlanDb } from "./types";
import { loadDogImportStateDb } from "./load-dog-import-state";
import { createDogImportRecords } from "./create-dog-import-records";
import { Prisma } from "@prisma/client";

const date = (value: string | null | undefined) =>
  value ? new Date(`${value}T00:00:00.000Z`) : null;
const normalizeRegistrationNo = (value: string) =>
  value.trim().toLocaleUpperCase("fi-FI");

export type DogImportWritePhase =
  | "acquireTransaction"
  | "setAuditContext"
  | "reloadState"
  | "verifyPlan"
  | "writeDogs"
  | "writeRegistrations"
  | "linkParents"
  | "linkHistoricalEntries"
  | "commit";

export async function applyDogImportPlanDb(
  registrations: readonly string[],
  kennelNames: readonly (string | null)[],
  audit: AuditContextDb,
  verifyPlan: (state: DogImportStateDb) => DogImportWritePlanDb,
  onPhase?: (phase: DogImportWritePhase) => void,
) {
  return runInAuditContextDb(
    audit,
    async (tx) => {
      onPhase?.("reloadState");
      const state = await loadDogImportStateDb(registrations, kennelNames, tx);
      onPhase?.("verifyPlan");
      const plan = verifyPlan(state);
      const ids = new Map(
        state.dogs.map(({ registrationNo, id }) => [registrationNo, id]),
      );
      await createDogImportRecords(tx, plan, ids, onPhase);
      const resolveParent = (registrationNo: string) => {
        const id = ids.get(normalizeRegistrationNo(registrationNo));
        if (!id) throw new Error("DOG_IMPORT_STALE");
        return id;
      };
      for (const update of plan.updates) {
        onPhase?.("writeDogs");
        const result = await tx.dog.updateMany({
          where: { id: update.id, updatedAt: update.expectedUpdatedAt },
          data: {
            ...update.data,
            ...(update.data.birthDate !== undefined
              ? { birthDate: date(update.data.birthDate) }
              : {}),
            sireId: resolveParent(update.sireRegistrationNo),
            damId: resolveParent(update.damRegistrationNo),
          },
        });
        if (result.count !== 1) throw new Error("DOG_IMPORT_STALE");
        if (update.registeredOn !== undefined) {
          onPhase?.("writeRegistrations");
          const registrationResult = await tx.dogRegistration.updateMany({
            where: {
              id: update.registrationId,
              dogId: update.id,
              updatedAt: update.expectedRegistrationUpdatedAt,
            },
            data: { registeredOn: date(update.registeredOn) },
          });
          if (registrationResult.count !== 1)
            throw new Error("DOG_IMPORT_STALE");
        }
      }
      onPhase?.("linkParents");
      for (let offset = 0; offset < plan.creates.length; offset += 500) {
        const links = plan.creates.slice(offset, offset + 500).map(
          (create) =>
            Prisma.sql`(${resolveParent(create.registrationNo)}::text,
                      ${resolveParent(create.sireRegistrationNo)}::text,
                      ${resolveParent(create.damRegistrationNo)}::text)`,
        );
        const count = await tx.$executeRaw`
          UPDATE "Dog" AS dog
          SET "sireId" = links.sire, "damId" = links.dam,
              "updatedAt" = clock_timestamp() AT TIME ZONE 'UTC'
          FROM (VALUES ${Prisma.join(links)}) AS links(id, sire, dam)
          WHERE dog.id = links.id
        `;
        if (count !== links.length) throw new Error("DOG_IMPORT_STALE");
      }
      onPhase?.("linkHistoricalEntries");
      for (const links of plan.historicalLinks) {
        const dogId = ids.get(normalizeRegistrationNo(links.registrationNo));
        if (!dogId) throw new Error("DOG_IMPORT_STALE");
        const showEntryIds = [...new Set(links.showEntryIds)];
        const trialEntryIds = [...new Set(links.trialEntryIds)];
        const showUpdate = await tx.showEntry.updateMany({
          where: { id: { in: showEntryIds }, dogId: null },
          data: { dogId },
        });
        if (showUpdate.count !== showEntryIds.length) {
          throw new Error("DOG_IMPORT_STALE");
        }

        const trialUpdate = await tx.trialEntry.updateMany({
          where: { id: { in: trialEntryIds }, dogId: null },
          data: { dogId },
        });
        if (trialUpdate.count !== trialEntryIds.length) {
          throw new Error("DOG_IMPORT_STALE");
        }
      }
      onPhase?.("commit");
      return {
        createdCount: plan.creates.length,
        updatedCount: plan.updates.length,
        referenceCount: plan.references.length,
      };
    },
    DOG_REGISTRY_IMPORT_TX_CONFIG,
    () => onPhase?.("setAuditContext"),
  );
}
