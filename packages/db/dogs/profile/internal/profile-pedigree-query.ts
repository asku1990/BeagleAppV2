// Loads distinct nodes for the existing three-generation profile pedigree.
import { prisma } from "@db/core/prisma";
import type { DogStatus } from "@prisma/client";
import type { PedigreeDogNode } from "./profile-types";

type PedigreeRow = {
  id: string;
  sireId: string | null;
  damId: string | null;
  name: string;
  status: DogStatus;
  ekNo: number | null;
  registrationNo: string | null;
  registrationCreatedAt: Date | null;
};

const displayDepth = 3;

export async function getProfilePedigreeParents(
  sireId: string | null,
  damId: string | null,
): Promise<{ sire: PedigreeDogNode | null; dam: PedigreeDogNode | null }> {
  if (sireId === null && damId === null) return { sire: null, dam: null };

  const rows = await prisma.$queryRaw<PedigreeRow[]>`
    WITH RECURSIVE ancestry AS (
      SELECT dog."id", dog."sireId", dog."damId", 1 AS depth
      FROM (VALUES (${sireId}::text), (${damId}::text)) AS seed("id")
      JOIN "Dog" AS dog ON dog."id" = seed."id"

      UNION

      SELECT parent."id", parent."sireId", parent."damId", ancestry.depth + 1
      FROM ancestry
      CROSS JOIN LATERAL (
        VALUES (ancestry."sireId"), (ancestry."damId")
      ) AS parent_link("id")
      JOIN "Dog" AS parent ON parent."id" = parent_link."id"
      WHERE ancestry.depth < ${displayDepth}
    )
    SELECT dog."id", dog."sireId", dog."damId", dog."name", dog."status", dog."ekNo",
      registration."registrationNo", registration."createdAt" AS "registrationCreatedAt"
    FROM (SELECT DISTINCT "id" FROM ancestry) AS ancestor
    JOIN "Dog" AS dog ON dog."id" = ancestor."id"
    LEFT JOIN "DogRegistration" AS registration ON registration."dogId" = dog."id"
  `;

  const nodes = new Map<
    string,
    { dog: PedigreeDogNode; sireId: string | null; damId: string | null }
  >();
  for (const row of rows) {
    let node = nodes.get(row.id);
    if (!node) {
      node = {
        dog: {
          id: row.id,
          name: row.name,
          status: row.status,
          ekNo: row.ekNo,
          registrations: [],
        },
        sireId: row.sireId,
        damId: row.damId,
      };
      nodes.set(row.id, node);
    }
    if (row.registrationNo !== null && row.registrationCreatedAt !== null) {
      node.dog.registrations.push({
        registrationNo: row.registrationNo,
        createdAt: row.registrationCreatedAt,
      });
    }
  }

  // Rebuild each branch so a shared ancestor still appears in every position.
  function buildBranch(
    id: string | null,
    remaining: number,
  ): PedigreeDogNode | null {
    if (id === null || remaining === 0) return null;
    const node = nodes.get(id);
    if (!node) return null;
    return {
      ...node.dog,
      sire: buildBranch(node.sireId, remaining - 1),
      dam: buildBranch(node.damId, remaining - 1),
    };
  }

  return {
    sire: buildBranch(sireId, displayDepth),
    dam: buildBranch(damId, displayDepth),
  };
}
