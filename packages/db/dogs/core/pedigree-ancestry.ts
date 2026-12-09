// Loads the bounded ancestor graph used by pedigree calculations.
import { Prisma } from "@prisma/client";
import { prisma } from "@db/core/prisma";

export type DogPedigreeAncestorDb = {
  id: string;
  sireId: string | null;
  damId: string | null;
};

export type DogPedigreeAncestryDb = {
  rootId: string;
  nodes: Record<string, DogPedigreeAncestorDb>;
};

type AncestryReadTimings = { queryCount: number; readMs: number };

export async function loadDogPedigreeAncestryDb(
  rootId: string,
  maxDepth = 10,
  timings?: AncestryReadTimings,
): Promise<DogPedigreeAncestryDb> {
  return loadDogPedigreeAncestryFromFrontier(
    rootId,
    [rootId],
    maxDepth,
    timings,
  );
}

export async function loadDogPedigreeAncestryForParentsDb(
  sireId: string,
  damId: string,
  maxDepth = 9,
): Promise<DogPedigreeAncestryDb> {
  return loadDogPedigreeAncestryFromFrontier(
    `${sireId}:${damId}`,
    [sireId, damId],
    maxDepth,
  );
}

async function loadDogPedigreeAncestryFromFrontier(
  rootId: string,
  initialFrontier: string[],
  maxDepth: number,
  timings?: AncestryReadTimings,
): Promise<DogPedigreeAncestryDb> {
  if (!Number.isFinite(maxDepth) || maxDepth < 0) {
    return { rootId, nodes: {} };
  }

  // UNION collapses repeated ancestors at the same depth without storing paths.
  const query = Prisma.sql`
    WITH RECURSIVE ancestry AS (
      SELECT dog."id", dog."sireId", dog."damId", 0 AS depth
      FROM "Dog" AS dog
      WHERE dog."id" IN (${Prisma.join(initialFrontier)})

      UNION

      SELECT parent."id", parent."sireId", parent."damId", ancestry.depth + 1
      FROM ancestry
      CROSS JOIN LATERAL (
        VALUES (ancestry."sireId"), (ancestry."damId")
      ) AS parent_link("id")
      JOIN "Dog" AS parent ON parent."id" = parent_link."id"
      WHERE ancestry.depth < ${Math.floor(maxDepth)}
        AND parent_link."id" <> ''
    )
    SELECT DISTINCT "id", "sireId", "damId"
    FROM ancestry
  `;
  const readStartedAt = performance.now();
  const rows = await prisma.$queryRaw<DogPedigreeAncestorDb[]>(query);
  if (timings) {
    timings.queryCount += 1;
    timings.readMs += performance.now() - readStartedAt;
  }

  return {
    rootId,
    nodes: Object.fromEntries(rows.map((row) => [row.id, row])),
  };
}
