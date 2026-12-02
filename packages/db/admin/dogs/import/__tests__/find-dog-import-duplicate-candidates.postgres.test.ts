import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@prisma/client";
import { afterAll, describe, expect, it, vi } from "vitest";
import { findDogImportDuplicateCandidatesDb } from "../find-dog-import-duplicate-candidates";
import { loadDogImportStateDb } from "../load-dog-import-state";

const url = process.env.DOG_IMPORT_TEST_DATABASE_URL;
const db = url
  ? new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) })
  : undefined;

vi.mock("@db/core/prisma", () => ({
  get prisma() {
    return db;
  },
}));

describe.skipIf(!db)("dog import duplicate candidates in PostgreSQL", () => {
  afterAll(() => db?.$disconnect());

  it("matches database names with a trailing non-breaking space", async () => {
    const id = randomUUID();
    const registrationNo = `DUPCHECK-${id}`;
    await db!.dog.create({
      data: {
        id,
        name: "Metsän Aada\u00a0",
        sex: "UNKNOWN",
      },
    });

    try {
      await db!.dogRegistration.create({
        data: {
          dogId: id,
          registrationNo,
          source: "TEST",
        },
      });

      const candidates = await findDogImportDuplicateCandidatesDb(
        ["Metsän Aada"],
        db as unknown as Prisma.TransactionClient,
      );

      expect(candidates).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id,
            name: "Metsän Aada\u00a0",
            registrationNos: [registrationNo],
          }),
        ]),
      );
    } finally {
      await db!.dog.deleteMany({ where: { id } });
    }
  });

  it("finds registrations with a trailing non-breaking space", async () => {
    const id = randomUUID();
    const registrationNo = `DUPCHECK-${id}`;
    await db!.dog.create({
      data: {
        id,
        name: "Registration whitespace test",
        sex: "UNKNOWN",
      },
    });

    try {
      await db!.dogRegistration.create({
        data: {
          dogId: id,
          registrationNo: `${registrationNo}\u00a0`,
          source: "TEST",
        },
      });

      const state = await loadDogImportStateDb(
        [registrationNo],
        [],
        db as unknown as Prisma.TransactionClient,
      );

      expect(state.dogs).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id,
            registrationNo: registrationNo.toUpperCase(),
          }),
        ]),
      );
    } finally {
      await db!.dog.deleteMany({ where: { id } });
    }
  });
});
