import type { AdminDogImportPreviewRow } from "@beagle/contracts";
import type { DogImportDuplicateCandidateDb } from "@beagle/db";
import { describe, expect, it } from "vitest";
import type { CanonicalDogImportRow } from "@server/admin/dogs/import/internal/model/canonical-dog-import";
import { addPossibleDogDuplicateWarnings } from "../find-possible-dog-duplicates";

const source: CanonicalDogImportRow = {
  source: "FINNISH_KENNEL_CLUB",
  sourceRowNumber: 2,
  registrationNo: "FI12345/24",
  name: "  Metsän Aada ",
  sex: "FEMALE",
  birthDate: "2024-01-02",
  registeredOn: null,
  kennel: null,
  originTypeText: null,
  originCountryText: null,
  colorName: null,
  tailText: null,
  sireRegistrationNo: "FI1/20",
  damRegistrationNo: "FI2/20",
};

const createRow: AdminDogImportPreviewRow = {
  sourceRowNumber: 2,
  registrationNo: "FI12345/24",
  name: "Metsän Aada",
  status: "CREATE",
  issues: [],
};

const candidate: DogImportDuplicateCandidateDb = {
  id: "dog-1",
  name: "metsän aada",
  sex: "FEMALE",
  birthDate: new Date("2024-01-02T00:00:00.000Z"),
  registrationNos: ["SE67890/24", "SE67891/24"],
};

describe("addPossibleDogDuplicateWarnings", () => {
  it("warns for exact normalized names and reports matching identity fields", () => {
    const result = addPossibleDogDuplicateWarnings(
      [createRow],
      [source],
      [candidate],
    );

    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatchObject({
      code: "POSSIBLE_EXISTING_DOG",
      severity: "WARNING",
      overridable: true,
      sourceRowNumber: 2,
      possibleDuplicate: {
        source: {
          name: "  Metsän Aada ",
          registrationNo: "FI12345/24",
        },
        candidate: {
          name: "metsän aada",
          registrationNos: ["SE67890/24", "SE67891/24"],
        },
        matchedFields: ["name", "birthDate", "sex"],
        notComparedFields: [],
      },
    });
    expect(result.rows[0]?.issues).toHaveLength(1);
  });

  it("uses the same Unicode case normalization as the database lookup", () => {
    const result = addPossibleDogDuplicateWarnings(
      [createRow],
      [{ ...source, name: "Straße" }],
      [{ ...candidate, name: "STRASSE" }],
    );

    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]?.possibleDuplicate?.matchedFields).toContain(
      "name",
    );
  });

  it("keeps a candidate when identity data is missing and reports what could not be compared", () => {
    const result = addPossibleDogDuplicateWarnings(
      [createRow],
      [source],
      [{ ...candidate, birthDate: null, sex: "UNKNOWN" }],
    );

    expect(result.issues[0]?.possibleDuplicate).toMatchObject({
      matchedFields: ["name"],
      notComparedFields: [
        { field: "birthDate", missingFrom: "DATABASE" },
        { field: "sex", missingFrom: "DATABASE" },
      ],
    });
  });

  it("keeps a name-only hint when both sides lack birth date and candidate sex", () => {
    const result = addPossibleDogDuplicateWarnings(
      [createRow],
      [{ ...source, birthDate: null }],
      [{ ...candidate, birthDate: null, sex: "UNKNOWN" }],
    );

    expect(result.issues[0]?.possibleDuplicate).toMatchObject({
      matchedFields: ["name"],
      notComparedFields: [
        { field: "birthDate", missingFrom: "BOTH" },
        { field: "sex", missingFrom: "DATABASE" },
      ],
    });
  });

  it("omits candidates with conflicting known birth dates or sex", () => {
    const result = addPossibleDogDuplicateWarnings(
      [createRow],
      [source],
      [
        {
          ...candidate,
          id: "wrong-birth-date",
          birthDate: new Date("2023-01-02T00:00:00.000Z"),
        },
        { ...candidate, id: "wrong-sex", sex: "MALE" },
      ],
    );

    expect(result.issues).toEqual([]);
    expect(result.rows[0]?.issues).toEqual([]);
  });

  it("lists all candidates once and only checks rows planned for creation", () => {
    const updateRow: AdminDogImportPreviewRow = {
      ...createRow,
      sourceRowNumber: 3,
      status: "UPDATE",
    };
    const secondCandidate = {
      ...candidate,
      id: "dog-2",
      registrationNos: ["SE123/24"],
    };
    const result = addPossibleDogDuplicateWarnings(
      [createRow, updateRow],
      [source, { ...source, sourceRowNumber: 3 }],
      [candidate, candidate, secondCandidate],
    );

    expect(result.issues).toHaveLength(2);
    expect(
      result.issues.map(
        (issue) => issue.possibleDuplicate?.candidate.registrationNos,
      ),
    ).toEqual([["SE67890/24", "SE67891/24"], ["SE123/24"]]);
    expect(result.issues.every((issue) => issue.sourceRowNumber === 2)).toBe(
      true,
    );
  });
});
