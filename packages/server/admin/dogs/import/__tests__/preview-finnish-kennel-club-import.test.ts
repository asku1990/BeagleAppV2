import { beforeEach, describe, expect, it, vi } from "vitest";
import { DOG_IMPORT_MAX_FILE_BYTES } from "@beagle/contracts";
import { previewFinnishKennelClubDogImport } from "../preview-finnish-kennel-club-import";
import { WorkbookArchiveLimitError } from "../internal/sources/finnish-kennel-club/read-bounded-workbook-archive";

const { parseMock, loadStateMock, findCandidatesMock, evaluateMock } =
  vi.hoisted(() => ({
    parseMock: vi.fn(),
    loadStateMock: vi.fn(),
    findCandidatesMock: vi.fn(),
    evaluateMock: vi.fn(),
  }));

vi.mock(
  "../internal/sources/finnish-kennel-club/parse-finnish-kennel-club-workbook",
  () => ({
    parseFinnishKennelClubWorkbook: parseMock,
  }),
);
vi.mock("../internal/runtime/evaluate-dog-import-rows", () => ({
  evaluateDogImportRows: evaluateMock,
}));
vi.mock("@beagle/db", () => ({
  loadDogImportStateDb: loadStateMock,
  findDogImportDuplicateCandidatesDb: findCandidatesMock,
}));

const admin = {
  id: "admin-1",
  email: "admin@example.com",
  username: "admin",
  role: "ADMIN" as const,
};
const row = {
  source: "FINNISH_KENNEL_CLUB",
  sourceRowNumber: 2,
  registrationNo: "FI12345/24",
  name: "DOG",
  sex: "MALE",
  birthDate: null,
  registeredOn: null,
  kennel: null,
  originTypeText: null,
  originCountryText: null,
  colorName: null,
  tailText: null,
  sireRegistrationNo: null,
  damRegistrationNo: null,
};

describe("previewFinnishKennelClubDogImport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    parseMock.mockReturnValue({
      sheetName: "Rekisteri",
      rows: [row],
      sourceRowCount: 1,
      facts: [],
    });
    loadStateMock.mockResolvedValue({
      dogs: [],
      colors: [],
      historicalLinksByRegistration: {},
      breedersByKennel: new Map(),
    });
    findCandidatesMock.mockResolvedValue([]);
    evaluateMock.mockReturnValue({
      previewDigest: "digest",
      hasBlockers: false,
      hasChanges: true,
      createCount: 1,
      updateCount: 0,
      unchangedCount: 0,
      blockedCount: 0,
      referenceCount: 0,
      issues: [],
      rows: [],
    });
  });

  it("requires an administrator", async () => {
    const result = await previewFinnishKennelClubDogImport(
      { bytes: Buffer.from("file"), fileName: "dogs.xlsx" },
      null,
    );
    expect(result.status).toBe(401);
    expect(parseMock).not.toHaveBeenCalled();
  });

  it("returns a preview without writing and forwards registrations to state loading", async () => {
    const bytes = Buffer.from("file");
    const result = await previewFinnishKennelClubDogImport(
      { bytes, fileName: "dogs.xlsx" },
      admin,
    );
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      ok: true,
      data: {
        fileName: "dogs.xlsx",
        sheetName: "Rekisteri",
        previewDigest: "digest",
        applyAllowed: true,
        hasChanges: true,
      },
    });
    expect(loadStateMock).toHaveBeenCalledWith(["FI12345/24"], [null]);
    expect(evaluateMock).toHaveBeenCalledWith([row], expect.anything(), []);
    expect(findCandidatesMock).toHaveBeenCalledWith([]);
  });

  it("searches only names from rows planned for creation and adds advisory warnings", async () => {
    const updateRow = { ...row, sourceRowNumber: 3, registrationNo: "FI2/24" };
    const blockedRow = { ...row, sourceRowNumber: 4, registrationNo: "FI3/24" };
    parseMock.mockReturnValue({
      sheetName: "Rekisteri",
      rows: [row, updateRow, blockedRow],
      sourceRowCount: 3,
      facts: [],
    });
    evaluateMock.mockReturnValue({
      previewDigest: "unchanged-plan-digest",
      hasBlockers: true,
      hasChanges: true,
      createCount: 1,
      updateCount: 1,
      unchangedCount: 0,
      blockedCount: 1,
      referenceCount: 0,
      issues: [],
      rows: [
        {
          sourceRowNumber: 2,
          registrationNo: "FI12345/24",
          name: "DOG",
          status: "CREATE",
          issues: [],
        },
        {
          sourceRowNumber: 3,
          registrationNo: "FI2/24",
          name: "UPDATE NAME",
          status: "UPDATE",
          issues: [],
        },
        {
          sourceRowNumber: 4,
          registrationNo: "FI3/24",
          name: "BLOCKED NAME",
          status: "BLOCKED",
          issues: [],
        },
      ],
    });
    findCandidatesMock.mockResolvedValue([
      {
        id: "dog-1",
        name: "DOG",
        sex: "MALE",
        birthDate: null,
        registrationNos: ["SE123/24"],
      },
    ]);

    const result = await previewFinnishKennelClubDogImport(
      { bytes: Buffer.from("file"), fileName: "dogs.xlsx" },
      admin,
    );

    expect(findCandidatesMock).toHaveBeenCalledWith(["DOG"]);
    expect(result.body).toMatchObject({
      ok: true,
      data: {
        previewDigest: "unchanged-plan-digest",
        issues: [
          {
            code: "POSSIBLE_EXISTING_DOG",
            severity: "WARNING",
            possibleDuplicate: {
              candidate: { registrationNos: ["SE123/24"] },
            },
          },
        ],
        rows: [
          { status: "CREATE", issues: [{ code: "POSSIBLE_EXISTING_DOG" }] },
          { status: "UPDATE", issues: [] },
          { status: "BLOCKED", issues: [] },
        ],
      },
    });
  });

  it("reports a duplicate-check error instead of presenting it as an unreadable workbook", async () => {
    evaluateMock.mockReturnValue({
      previewDigest: "digest",
      hasBlockers: false,
      hasChanges: true,
      createCount: 1,
      updateCount: 0,
      unchangedCount: 0,
      blockedCount: 0,
      referenceCount: 0,
      issues: [],
      rows: [
        {
          sourceRowNumber: 2,
          registrationNo: "FI12345/24",
          name: "DOG",
          status: "CREATE",
          issues: [],
        },
      ],
    });
    findCandidatesMock.mockRejectedValueOnce(new Error("database unavailable"));

    const result = await previewFinnishKennelClubDogImport(
      { bytes: Buffer.from("file"), fileName: "dogs.xlsx" },
      admin,
    );

    expect(result).toMatchObject({
      status: 500,
      body: {
        ok: false,
        code: "POSSIBLE_DUPLICATE_CHECK_FAILED",
        error: "Possible duplicate dogs could not be checked.",
      },
    });
  });

  it("does not allow confirmation when the plan is unchanged", async () => {
    evaluateMock.mockReturnValue({
      hasBlockers: false,
      hasChanges: false,
      unchangedCount: 1,
      rows: [],
      issues: [],
    });
    const result = await previewFinnishKennelClubDogImport(
      { bytes: Buffer.from("file"), fileName: "dogs.xlsx" },
      admin,
    );
    expect(result.body).toMatchObject({
      ok: true,
      data: { applyAllowed: false, hasChanges: false, unchangedCount: 1 },
    });
  });

  it("rejects empty and oversized sources", async () => {
    expect(
      (
        await previewFinnishKennelClubDogImport(
          { bytes: Buffer.alloc(0), fileName: "x" },
          admin,
        )
      ).body,
    ).toMatchObject({ code: "SOURCE_RESOURCE_LIMIT_EXCEEDED" });
    expect(
      (
        await previewFinnishKennelClubDogImport(
          { bytes: Buffer.alloc(DOG_IMPORT_MAX_FILE_BYTES + 1), fileName: "x" },
          admin,
        )
      ).status,
    ).toBe(413);
    expect(parseMock).not.toHaveBeenCalled();
  });

  it("rejects workbooks with too many rows or parser errors", async () => {
    parseMock.mockReturnValueOnce({
      rows: Array(10_001).fill(row),
      sourceRowCount: 10_001,
      sheetName: "x",
      facts: [],
    });
    expect(
      (
        await previewFinnishKennelClubDogImport(
          { bytes: Buffer.from("x"), fileName: "x" },
          admin,
        )
      ).body,
    ).toMatchObject({ code: "SOURCE_RESOURCE_LIMIT_EXCEEDED" });
    parseMock.mockImplementationOnce(() => {
      throw new Error("bad workbook");
    });
    expect(
      (
        await previewFinnishKennelClubDogImport(
          { bytes: Buffer.from("x"), fileName: "x" },
          admin,
        )
      ).body,
    ).toMatchObject({ code: "SOURCE_FILE_UNREADABLE" });
  });

  it("returns 413 for archive expansion limits before loading database state", async () => {
    parseMock.mockRejectedValueOnce(new WorkbookArchiveLimitError());

    const result = await previewFinnishKennelClubDogImport(
      { bytes: Buffer.from("file"), fileName: "dogs.xlsx" },
      admin,
    );

    expect(result).toMatchObject({
      status: 413,
      body: { code: "SOURCE_RESOURCE_LIMIT_EXCEEDED" },
    });
    expect(loadStateMock).not.toHaveBeenCalled();
  });
});
