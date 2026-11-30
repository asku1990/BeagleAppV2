import { findDogImportBreeders } from "@db/admin/dogs/import/find-dog-import-breeders";
import {
  runInAuditContextDb,
  type AuditContextDb,
} from "@db/core/audit-context";
import { ADMIN_WRITE_TX_CONFIG } from "@db/core/interactive-write-transaction";
import type { AdminDogKennelRowDb } from "./list-dog-kennels";

type CreateAdminDogKennelDbResult =
  | { kind: "duplicate" }
  | { kind: "created"; row: AdminDogKennelRowDb };

// Serialize admin kennel creates using the importer's name matching rule.
export async function createAdminDogKennelDb(
  trimmedName: string,
  actorContext: AuditContextDb,
): Promise<CreateAdminDogKennelDbResult> {
  return runInAuditContextDb<CreateAdminDogKennelDbResult>(
    actorContext,
    async (tx) => {
      // This fixed key is reserved for admin kennel creation. The separate
      // lookup gets a fresh snapshot after any previous lock holder commits.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(713042001::bigint)`;

      const matches = await findDogImportBreeders(tx, [trimmedName]);
      if ((matches.get(trimmedName)?.length ?? 0) > 0) {
        return { kind: "duplicate" };
      }

      const row = await tx.breeder.create({
        data: { name: trimmedName },
        select: { id: true, name: true },
      });
      return { kind: "created", row };
    },
    { ...ADMIN_WRITE_TX_CONFIG, isolationLevel: "ReadCommitted" },
  );
}
