import { randomUUID } from "node:crypto";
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
  for (let offset = 0; offset < records.length; offset += 500) {
    const batch = records.slice(offset, offset + 500).map((record) => ({
      ...record,
      dogId: randomUUID(),
    }));

    onPhase?.("writeDogs");
    const dogs = await tx.dog.createMany({
      data: batch.map(({ dog, dogId }) => ({ ...dog, id: dogId })),
    });
    if (dogs.count !== batch.length) throw new Error("DOG_IMPORT_STALE");

    onPhase?.("writeRegistrations");
    const registrations = await tx.dogRegistration.createMany({
      data: batch.map(({ dogId, registrationNo, registeredOn }) => ({
        dogId,
        registrationNo,
        registeredOn,
        source: "FINNISH_KENNEL_CLUB",
      })),
    });
    if (registrations.count !== batch.length)
      throw new Error("DOG_IMPORT_STALE");

    for (const { registrationNo, dogId } of batch)
      ids.set(registrationNo.trim().toLocaleUpperCase("fi-FI"), dogId);
  }
}
