import { PrismaPg } from "@prisma/adapter-pg";
import { DogStatus, PrismaClient } from "@prisma/client";
import { compareByRegistrationDesc } from "@db/dogs/core/registration";
import { afterAll, describe, expect, it, vi } from "vitest";
import { getProfilePedigreeParents } from "../internal/profile-pedigree-query";
import { buildProfilePedigree } from "../internal/profile-pedigree";

const { queryRaw } = vi.hoisted(() => ({ queryRaw: vi.fn() }));
vi.mock("@db/core/prisma", () => ({ prisma: { $queryRaw: queryRaw } }));

const url = process.env.DOG_PEDIGREE_TEST_DATABASE_URL;
const db = url
  ? new PrismaClient({
      adapter: new PrismaPg({ connectionString: url }, { schema: "pg_temp" }),
    })
  : undefined;

const parentFields = {
  id: true,
  name: true,
  status: true,
  ekNo: true,
  registrations: { select: { registrationNo: true, createdAt: true } },
} as const;
const grandparentFields = {
  ...parentFields,
  sire: { select: parentFields },
  dam: { select: parentFields },
};
const directParentFields = {
  ...parentFields,
  sire: { select: grandparentFields },
  dam: { select: grandparentFields },
};

describe.skipIf(!db)("display pedigree in PostgreSQL", () => {
  afterAll(() => db?.$disconnect());

  it("matches the nested Prisma read and only fetches three generations", async () => {
    await db!.$transaction(async (tx) => {
      // Both readers see only these transaction-local tables.
      await tx.$executeRaw`
        CREATE TEMP TABLE "Dog" (
          "id" text PRIMARY KEY, "sireId" text, "damId" text,
          "name" text NOT NULL, "status" text NOT NULL, "ekNo" integer
        ) ON COMMIT DROP
      `;
      await tx.$executeRaw`
        CREATE TEMP TABLE "DogRegistration" (
          "id" text PRIMARY KEY, "dogId" text NOT NULL,
          "registrationNo" text NOT NULL UNIQUE,
          "createdAt" timestamp(3) NOT NULL
        ) ON COMMIT DROP
      `;
      await tx.$executeRaw`
        INSERT INTO pg_temp."Dog" ("id", "sireId", "damId", "name", "status")
        VALUES
          ('root', 'sire', 'dam', 'Profile', 'NORMAL'),
          ('sire', 'shared', NULL, 'Sire', 'NORMAL'),
          ('dam', NULL, 'branch', 'Dam', 'NORMAL'),
          ('branch', 'shared', NULL, 'Branch', 'NORMAL'),
          ('shared', 'third', NULL, 'Shared ancestor', 'REFERENCE_ONLY'),
          ('third', 'beyond', NULL, 'Third generation', 'NORMAL'),
          ('beyond', NULL, NULL, 'Beyond the cutoff', 'NORMAL')
      `;
      await tx.$executeRaw`
        INSERT INTO pg_temp."DogRegistration" ("id", "dogId", "registrationNo", "createdAt")
        VALUES
          ('reg-1', 'shared', 'fi12345/20', TIMESTAMP '2020-01-01'),
          ('reg-2', 'shared', 'FI12345/20', TIMESTAMP '2020-01-01')
      `;
      expect(compareByRegistrationDesc("fi12345/20", "FI12345/20")).toBe(0);

      const before = await tx.dog.findFirstOrThrow({
        where: { id: "root" },
        select: {
          id: true,
          sire: { select: directParentFields },
          dam: { select: directParentFields },
        },
      });

      const fetchedIds = new Set<string>();
      queryRaw.mockImplementation(
        async (strings: TemplateStringsArray, ...values: unknown[]) => {
          const rows = await tx.$queryRaw<{ id: string }[]>(strings, ...values);
          for (const { id } of rows) fetchedIds.add(id);
          return rows;
        },
      );
      const parents = await getProfilePedigreeParents("sire", "dam");
      const pedigree = buildProfilePedigree({ id: "root", ...parents });

      expect(pedigree).toEqual(buildProfilePedigree(before));
      expect(
        parents.sire?.sire?.registrations
          .map(({ registrationNo }) => registrationNo)
          .sort(),
      ).toEqual(["FI12345/20", "fi12345/20"]);
      expect(fetchedIds).toEqual(
        new Set(["sire", "dam", "branch", "shared", "third"]),
      );
      expect(pedigree[1].cards[0]).toMatchObject({
        sire: { id: "shared", status: DogStatus.REFERENCE_ONLY },
        dam: null,
      });
      expect(pedigree[2].cards[0].sire).toMatchObject({
        id: "third",
        registrationNo: null,
      });
      expect(pedigree[2].cards[3]).toMatchObject({
        sire: { id: "shared", status: DogStatus.REFERENCE_ONLY },
        dam: null,
      });
    });
  });
});
