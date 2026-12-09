import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it, vi } from "vitest";
import {
  loadDogPedigreeAncestryDb,
  loadDogPedigreeAncestryForParentsDb,
} from "../pedigree-ancestry";

const url = process.env.DOG_PEDIGREE_TEST_DATABASE_URL;
const db = url
  ? new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) })
  : undefined;

vi.mock("@db/core/prisma", () => ({
  prisma: {
    $queryRaw(query: Prisma.Sql) {
      if (!db) {
        throw new Error("DOG_PEDIGREE_TEST_DATABASE_URL is required");
      }

      // The fixture shadows the persistent Dog table without modifying it.
      return db.$queryRaw(Prisma.sql`
        WITH "Dog" ("id", "sireId", "damId", "status") AS (
          VALUES
            ('root'::text, 'sire'::text, 'dam'::text, 'NORMAL'::text),
            ('sire', 'shared', NULL, 'NORMAL'),
            ('dam', NULL, 'shared', 'NORMAL'),
            ('shared', 'beyond', NULL, 'REFERENCE_ONLY'),
            ('beyond', NULL, NULL, 'NORMAL')
        )
        SELECT * FROM (${query}) AS fixture_result
      `);
    },
  },
}));

const parentNodes = {
  sire: { id: "sire", sireId: "shared", damId: null },
  dam: { id: "dam", sireId: null, damId: "shared" },
  shared: { id: "shared", sireId: "beyond", damId: null },
};

describe.skipIf(!db)("bounded pedigree ancestry in PostgreSQL", () => {
  afterAll(() => db?.$disconnect());

  it("includes the cutoff generation and keeps a shared reference-only ancestor", async () => {
    await expect(loadDogPedigreeAncestryDb("root", 2)).resolves.toEqual({
      rootId: "root",
      nodes: {
        root: { id: "root", sireId: "sire", damId: "dam" },
        ...parentNodes,
      },
    });
  });

  it("starts both virtual parents at depth zero", async () => {
    await expect(
      loadDogPedigreeAncestryForParentsDb("sire", "dam", 1),
    ).resolves.toEqual({
      rootId: "sire:dam",
      nodes: parentNodes,
    });
  });
});
