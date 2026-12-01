import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@prisma/client";
import {
  applyDogImportPlanDb,
  type DogImportWritePhase,
} from "../apply-dog-import-plan";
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
    const audit = {
      requestId,
      actorUserId: randomUUID(),
      actorSessionId: randomUUID(),
      source: "WEB" as const,
      intent: "IMPORT_FINNISH_DOG_REGISTRATIONS",
    };
    const sire = `${requestId}-sire`;
    const dam = `${requestId}-dam`;
    const creates = Array.from({ length: 501 }, (_, i) => ({
      registrationNo: `${requestId}-${i}`,
      name: i === 1 ? "Dog 0" : `Dog ${i}`,
      sex: "FEMALE" as const,
      birthDate: null,
      registeredOn: i === 1 ? "2025-02-01" : "2025-01-01",
      breederId: null,
      originTypeText: null,
      originCountryText: null,
      tailText: i === 1 ? "second" : null,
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
      audit,
      requestId,
      registrations,
      plan,
      apply: (onPhase?: (phase: DogImportWritePhase) => void) =>
        applyDogImportPlanDb(
          registrations,
          [],
          audit,
          (state) => {
            if (state.dogs.length > 0)
              throw new Error("DOG_IMPORT_PREVIEW_CHANGED");
            return plan;
          },
          onPhase,
        ),
    };
  }

  it("keeps same-name dogs in the same batch and preserves their registrations", async () => {
    const { apply, audit, registrations, requestId } = fixture();
    const phases: DogImportWritePhase[] = [];
    expect(await apply((phase) => phases.push(phase))).toEqual({
      createdCount: 501,
      referenceCount: 2,
      updatedCount: 0,
    });
    expect(phases.filter((phase) => phase === "writeDogs")).toHaveLength(2);
    expect(
      phases.filter((phase) => phase === "writeRegistrations"),
    ).toHaveLength(2);
    const rows = await db!.dogRegistration.findMany({
      where: { registrationNo: { in: registrations } },
      include: { dog: true },
    });
    const byRegistration = new Map(
      rows.map((row) => [row.registrationNo, row]),
    );
    const sire = byRegistration.get(`${requestId}-sire`)!.dog;
    const dam = byRegistration.get(`${requestId}-dam`)!.dog;
    expect(sire.status).toBe("REFERENCE_ONLY");
    expect(dam.status).toBe("REFERENCE_ONLY");
    for (const [i, registration] of registrations.slice(0, 501).entries()) {
      const row = byRegistration.get(registration)!;
      expect(row.registeredOn?.toISOString().slice(0, 10)).toBe(
        i === 1 ? "2025-02-01" : "2025-01-01",
      );
      expect(row.dog).toMatchObject({
        name: i === 1 ? "Dog 0" : `Dog ${i}`,
        tailText: i === 1 ? "second" : null,
        sireId: sire.id,
        damId: dam.id,
      });
    }
    // Each new dog and registration is audited, plus each parent-link update.
    const events = await db!.auditEvent.findMany({
      where: { requestId },
      select: {
        requestId: true,
        actorUserId: true,
        actorSessionId: true,
        source: true,
        intent: true,
      },
    });
    expect(events).toHaveLength(rows.length * 2 + 501);
    for (const event of events) expect(event).toEqual(audit);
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
    const { apply, registrations } = fixture();
    const results = await Promise.allSettled([apply(), apply()]);
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    const rejected = results.find((result) => result.status === "rejected");
    expect(rejected?.reason).toSatisfy(
      (error: unknown) =>
        (error instanceof Error &&
          error.message === "DOG_IMPORT_PREVIEW_CHANGED") ||
        (error instanceof Prisma.PrismaClientKnownRequestError &&
          ["P2002", "P2034"].includes(error.code)),
    );
    expect(
      await db!.dogRegistration.count({
        where: { registrationNo: { in: registrations } },
      }),
    ).toBe(registrations.length);
  });
});
