import type {
  AdminDogImportPreviewRow,
  DogImportIssue,
  DogImportPossibleDuplicate,
} from "@beagle/contracts";
import type { DogImportDuplicateCandidateDb } from "@beagle/db";
import { issueFromDogImportFact } from "../issues/dog-import-issues";
import type { CanonicalDogImportRow } from "../model/canonical-dog-import";

const normalizeName = (value: string) =>
  value.trim().toLocaleUpperCase("fi-FI");
const dateValue = (value: Date | null) =>
  value?.toISOString().slice(0, 10) ?? null;
const normalizeRegistrationNo = (value: string) =>
  value.trim().toLocaleUpperCase("fi-FI");

function possibleDuplicate(
  source: CanonicalDogImportRow,
  candidate: DogImportDuplicateCandidateDb,
): DogImportPossibleDuplicate | null {
  const sourceName = source.name;
  const sourceRegistrationNo = source.registrationNo;
  const sourceSex = source.sex;
  if (
    !sourceName ||
    !sourceRegistrationNo ||
    !sourceSex ||
    normalizeName(sourceName) !== normalizeName(candidate.name) ||
    candidate.registrationNos.some(
      (registrationNo) =>
        normalizeRegistrationNo(registrationNo) ===
        normalizeRegistrationNo(sourceRegistrationNo),
    )
  )
    return null;

  const sourceBirthDate = source.birthDate;
  const candidateBirthDate = dateValue(candidate.birthDate);
  if (
    sourceBirthDate &&
    candidateBirthDate &&
    sourceBirthDate !== candidateBirthDate
  )
    return null;
  if (sourceSex && candidate.sex !== "UNKNOWN" && sourceSex !== candidate.sex)
    return null;

  const matchedFields: DogImportPossibleDuplicate["matchedFields"] = ["name"];
  const notComparedFields: DogImportPossibleDuplicate["notComparedFields"] = [];
  if (sourceBirthDate && candidateBirthDate) matchedFields.push("birthDate");
  else
    notComparedFields.push({
      field: "birthDate",
      missingFrom:
        sourceBirthDate === null && candidateBirthDate === null
          ? "BOTH"
          : sourceBirthDate === null
            ? "SOURCE"
            : "DATABASE",
    });
  if (candidate.sex !== "UNKNOWN") matchedFields.push("sex");
  else
    notComparedFields.push({
      field: "sex",
      missingFrom: "DATABASE",
    });

  return {
    source: {
      name: sourceName,
      registrationNo: sourceRegistrationNo,
      birthDate: sourceBirthDate,
      sex: sourceSex,
    },
    candidate: {
      name: candidate.name,
      registrationNos: [...candidate.registrationNos].sort(),
      birthDate: candidateBirthDate,
      sex: candidate.sex,
    },
    matchedFields,
    notComparedFields,
  };
}

/** Adds advisory warnings to CREATE rows without changing the import write plan. */
export function addPossibleDogDuplicateWarnings(
  previewRows: readonly AdminDogImportPreviewRow[],
  sourceRows: readonly CanonicalDogImportRow[],
  candidates: readonly DogImportDuplicateCandidateDb[],
): {
  rows: AdminDogImportPreviewRow[];
  issues: DogImportIssue[];
} {
  const sourceByRowNumber = new Map(
    sourceRows.map((source) => [source.sourceRowNumber, source]),
  );
  const candidatesByName = new Map<string, DogImportDuplicateCandidateDb[]>();
  for (const candidate of candidates) {
    const name = normalizeName(candidate.name);
    const nameCandidates = candidatesByName.get(name) ?? [];
    nameCandidates.push(candidate);
    candidatesByName.set(name, nameCandidates);
  }
  const issuesByRow = new Map<number, DogImportIssue[]>();
  const issues: DogImportIssue[] = [];

  for (const previewRow of previewRows) {
    if (previewRow.status !== "CREATE") continue;
    const source = sourceByRowNumber.get(previewRow.sourceRowNumber);
    if (!source) continue;

    const rowCandidates = new Set<string>();
    const nameCandidates = source.name
      ? (candidatesByName.get(normalizeName(source.name)) ?? [])
      : [];
    for (const candidate of nameCandidates) {
      if (rowCandidates.has(candidate.id)) continue;
      const possible = possibleDuplicate(source, candidate);
      if (!possible) continue;
      rowCandidates.add(candidate.id);
      const issue = {
        ...issueFromDogImportFact({
          code: "POSSIBLE_EXISTING_DOG",
          field: "registrationNo",
          registrationNo: source.registrationNo,
          sourceRowNumber: source.sourceRowNumber,
        }),
        possibleDuplicate: possible,
      };
      const rowIssues = issuesByRow.get(source.sourceRowNumber) ?? [];
      rowIssues.push(issue);
      issuesByRow.set(source.sourceRowNumber, rowIssues);
      issues.push(issue);
    }
  }

  return {
    rows: previewRows.map((row) => ({
      ...row,
      ...(issuesByRow.has(row.sourceRowNumber)
        ? {
            issues: [...row.issues, ...issuesByRow.get(row.sourceRowNumber)!],
          }
        : {}),
    })),
    issues,
  };
}
