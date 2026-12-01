import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { applyDogImportPlanDb } from "../apply-dog-import-plan";
import type { DogImportWritePlanDb } from "../types";

// Opt in with an isolated, migrated test database; never use the app URL.
const url = process.env.DOG_IMPORT_TEST_DATABASE_URL;
const db = url
  ? new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) })
  : undefined;
vi.mock("@db/core/prisma", () => ({
  get prisma() {
    return db;
  },
}));

describe.skipIf(!db)("dog import writes in PostgreSQL", () => {
  afterAll(() => db?.$disconnect());

  function fixture() {
    const requestId = randomUUID();
    const sire = `${requestId}-sire`;
    const dam = `${requestId}-dam`;
    const creates = Array.from({ length: 501 }, (_, i) => ({
      registrationNo: `${requestId}-${i}`,
      name: i === 500 ? "Dog 0" : `Dog ${i}`,
      sex: "FEMALE" as const,
      birthDate: null,
      registeredOn: i === 500 ? "2025-02-01" : "2025-01-01",
      breederId: null,
      originTypeText: null,
      originCountryText: null,
      tailText: i === 500 ? "second" : null,
      colorCode: null,
      sireRegistrationNo: sire,
      damRegistrationNo: dam,
    }));
    const plan: DogImportWritePlanDb = {
      creates,
      references: [
        { registrationNo: sire, sex: "MALE" },
        { registrationNo: dam, sex: "FEMALE" },
      ],
      breederMatches: [],
      updates: [],
      historicalLinks: [],
    };
    const registrations = [
      ...creates.map((dog) => dog.registrationNo),
      sire,
      dam,
    ];
    return {
      requestId,
      registrations,
      plan,
      apply: () =>
        applyDogImportPlanDb(registrations, [], { requestId }, () => plan),
    };
  }

  it("preserves registrations, parent links and audits across batch boundaries", async () => {
    const { apply, registrations, requestId } = fixture();
    expect(await apply()).toEqual({
      createdCount: 501,
      referenceCount: 2,
      updatedCount: 0,
    });
    const rows = await db!.dogRegistration.findMany({
      where: { registrationNo: { in: registrations } },
      include: { dog: true },
    });
    const dogs = new Map(rows.map((row) => [row.registrationNo, row.dog]));
    const sire = dogs.get(`${requestId}-sire`)!;
    const dam = dogs.get(`${requestId}-dam`)!;
    expect(sire.status).toBe("REFERENCE_ONLY");
    expect(dam.status).toBe("REFERENCE_ONLY");
    for (const [i, registration] of registrations.slice(0, 501).entries()) {
      expect(dogs.get(registration)).toMatchObject({
        name: i === 500 ? "Dog 0" : `Dog ${i}`,
        tailText: i === 500 ? "second" : null,
        sireId: sire.id,
        damId: dam.id,
      });
    }
    // Each new dog and registration is audited, plus each parent-link update.
    expect(await db!.auditEvent.count({ where: { requestId } })).toBe(
      rows.length * 2 + 501,
    );
  });

  it("rolls back earlier batches and audit rows on a late link failure", async () => {
    const { apply, registrations, plan, requestId } = fixture();
    plan.historicalLinks.push({
      registrationNo: registrations[0],
      showEntryIds: ["missing-entry"],
      trialEntryIds: [],
    });
    await expect(apply()).rejects.toThrow("DOG_IMPORT_STALE");
    expect(
      await db!.dogRegistration.count({
        where: { registrationNo: { in: registrations } },
      }),
    ).toBe(0);
    expect(await db!.auditEvent.count({ where: { requestId } })).toBe(0);
  });

  it("commits at most one overlapping write plan", async () => {
    const { apply } = fixture();
    const results = await Promise.allSettled([apply(), apply()]);
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
  });
});
