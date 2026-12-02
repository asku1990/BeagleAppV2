import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";
import { findDogImportDuplicateCandidatesDb } from "../find-dog-import-duplicate-candidates";

describe("findDogImportDuplicateCandidatesDb", () => {
  it("normalizes names, queries once, and groups registrations by dog", async () => {
    const queryRaw = vi.fn().mockResolvedValue([
      {
        id: "dog-1",
        name: "Metsän Aada",
        sex: "FEMALE",
        birthDate: new Date("2024-01-02T00:00:00.000Z"),
        registrationNo: "SE67890/24",
      },
      {
        id: "dog-1",
        name: "Metsän Aada",
        sex: "FEMALE",
        birthDate: new Date("2024-01-02T00:00:00.000Z"),
        registrationNo: "SE67891/24",
      },
      {
        id: "dog-2",
        name: "Metsän Aada",
        sex: "UNKNOWN",
        birthDate: null,
        registrationNo: null,
      },
    ]);

    const result = await findDogImportDuplicateCandidatesDb(
      [" Metsän Aada ", "metsän aada", ""],
      { $queryRaw: queryRaw } as unknown as Prisma.TransactionClient,
    );

    expect(queryRaw).toHaveBeenCalledOnce();
    expect(result).toEqual([
      {
        id: "dog-1",
        name: "Metsän Aada",
        sex: "FEMALE",
        birthDate: new Date("2024-01-02T00:00:00.000Z"),
        registrationNos: ["SE67890/24", "SE67891/24"],
      },
      {
        id: "dog-2",
        name: "Metsän Aada",
        sex: "UNKNOWN",
        birthDate: null,
        registrationNos: [],
      },
    ]);
  });

  it("does not query for empty names", async () => {
    const queryRaw = vi.fn();

    const result = await findDogImportDuplicateCandidatesDb(["", "  "], {
      $queryRaw: queryRaw,
    } as unknown as Prisma.TransactionClient);

    expect(result).toEqual([]);
    expect(queryRaw).not.toHaveBeenCalled();
  });
});
