import type { Prisma } from "@prisma/client";
import type { DogImportWritePhase } from "./apply-dog-import-plan";
import type { DogImportWritePlanDb } from "./types";

type NewRecord = {
  registrationNo: string;
  registeredOn: Date | null;
  dog: Prisma.DogCreateManyInput;
};

export async function createDogImportRecords(
  tx: Prisma.TransactionClient,
  plan: DogImportWritePlanDb,
  ids: Map<string, string>,
  onPhase?: (phase: DogImportWritePhase) => void,
) {
  // Prisma generates CUIDs. A unique name within each RETURNING batch gives
  // us a correlation key without assuming row order or globally unique names.
  const batch = new Map<string, NewRecord>();
  async function flush() {
    if (!batch.size) return;
    onPhase?.("writeDogs");
    const dogs = await tx.dog.createManyAndReturn({
      data: Array.from(batch.values(), (record) => record.dog),
      select: { id: true, name: true },
    });
    if (dogs.length !== batch.size) throw new Error("DOG_IMPORT_STALE");
    const registrations = dogs.map(({ id, name }) => {
      const record = batch.get(name);
      if (!record) throw new Error("DOG_IMPORT_STALE");
      batch.delete(name);
      ids.set(record.registrationNo.trim().toLocaleUpperCase("fi-FI"), id);
      return {
        dogId: id,
        registrationNo: record.registrationNo,
        registeredOn: record.registeredOn,
        source: "FINNISH_KENNEL_CLUB",
      };
    });
    onPhase?.("writeRegistrations");
    await tx.dogRegistration.createMany({ data: registrations });
  }

  const records: NewRecord[] = [
    ...plan.creates.map((create) => ({
      registrationNo: create.registrationNo,
      registeredOn: create.registeredOn
        ? new Date(`${create.registeredOn}T00:00:00.000Z`)
        : null,
      dog: {
        status: "NORMAL" as const,
        name: create.name,
        sex: create.sex,
        breederId: create.breederId,
        originTypeText: create.originTypeText,
        originCountryText: create.originCountryText,
        tailText: create.tailText,
        colorCode: create.colorCode,
        birthDate: create.birthDate
          ? new Date(`${create.birthDate}T00:00:00.000Z`)
          : null,
      },
    })),
    ...plan.references.map(({ registrationNo, sex }) => ({
      registrationNo,
      registeredOn: null,
      dog: { status: "REFERENCE_ONLY" as const, name: registrationNo, sex },
    })),
  ];
  for (const record of records) {
    if (batch.size === 500 || batch.has(record.dog.name)) await flush();
    batch.set(record.dog.name, record);
  }
  await flush();
}
