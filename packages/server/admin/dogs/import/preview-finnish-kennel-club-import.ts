import { createHash } from "node:crypto";
import {
  findDogImportDuplicateCandidatesDb,
  loadDogImportStateDb,
} from "@beagle/db";
import { DOG_IMPORT_MAX_FILE_BYTES } from "@beagle/contracts";
import type {
  AdminFinnishKennelClubImportPreviewResponse,
  CurrentUserDto,
} from "@beagle/contracts";
import { requireAdmin } from "@server/admin/core/service";
import type { ServiceResult } from "@server/core/result";
import { parseFinnishKennelClubWorkbook } from "./internal/sources/finnish-kennel-club/parse-finnish-kennel-club-workbook";
import { WorkbookArchiveLimitError } from "./internal/sources/finnish-kennel-club/read-bounded-workbook-archive";
import { evaluateDogImportRows } from "./internal/runtime/evaluate-dog-import-rows";
import { addPossibleDogDuplicateWarnings } from "./internal/runtime/find-possible-dog-duplicates";
import { DOG_IMPORT_POLICY_VERSION } from "./internal/policy/dog-import-policy";

export async function previewFinnishKennelClubDogImport(
  input: { bytes: Buffer; fileName: string },
  user: CurrentUserDto | null,
): Promise<ServiceResult<AdminFinnishKennelClubImportPreviewResponse>> {
  const auth = requireAdmin(user);
  if (!auth.body.ok)
    return auth as unknown as ServiceResult<AdminFinnishKennelClubImportPreviewResponse>;
  if (
    input.bytes.byteLength === 0 ||
    input.bytes.byteLength > DOG_IMPORT_MAX_FILE_BYTES
  )
    return {
      status: input.bytes.byteLength > DOG_IMPORT_MAX_FILE_BYTES ? 413 : 400,
      body: {
        ok: false,
        code: "SOURCE_RESOURCE_LIMIT_EXCEEDED",
        error: "Workbook exceeds the supported limit.",
      },
    };
  try {
    const parsed = await parseFinnishKennelClubWorkbook(input.bytes);
    if (parsed.rows.length > 10_000)
      return {
        status: 400,
        body: {
          ok: false,
          code: "SOURCE_RESOURCE_LIMIT_EXCEEDED",
          error: "Workbook has too many populated rows.",
        },
      };
    const registrations = parsed.rows
      .flatMap((row) => [
        row.registrationNo,
        row.sireRegistrationNo,
        row.damRegistrationNo,
      ])
      .filter((value): value is string => Boolean(value));
    const evaluation = evaluateDogImportRows(
      parsed.rows,
      await loadDogImportStateDb(
        registrations,
        parsed.rows.map((row) => row.kennel),
      ),
      parsed.facts,
    );
    const newDogNames = evaluation.rows.flatMap((row) =>
      row.status === "CREATE" && row.name ? [row.name] : [],
    );
    // This advisory lookup only enriches review; it never changes the write plan.
    let duplicateCandidates: Awaited<
      ReturnType<typeof findDogImportDuplicateCandidatesDb>
    >;
    try {
      duplicateCandidates =
        await findDogImportDuplicateCandidatesDb(newDogNames);
    } catch {
      return {
        status: 500,
        body: {
          ok: false,
          code: "POSSIBLE_DUPLICATE_CHECK_FAILED",
          error: "Possible duplicate dogs could not be checked.",
        },
      };
    }
    const duplicateWarnings = addPossibleDogDuplicateWarnings(
      evaluation.rows,
      parsed.rows,
      duplicateCandidates,
    );
    return {
      status: 200,
      body: {
        ok: true,
        data: {
          source: "FINNISH_KENNEL_CLUB",
          fileName: input.fileName,
          sheetName: parsed.sheetName,
          policyVersion: DOG_IMPORT_POLICY_VERSION,
          sourceFileSha256: createHash("sha256")
            .update(input.bytes)
            .digest("hex"),
          previewDigest: evaluation.previewDigest,
          applyAllowed: !evaluation.hasBlockers && evaluation.hasChanges,
          hasChanges: evaluation.hasChanges,
          rowCount: parsed.sourceRowCount,
          createCount: evaluation.createCount,
          updateCount: evaluation.updateCount,
          unchangedCount: evaluation.unchangedCount,
          blockedCount: evaluation.blockedCount,
          referenceCount: evaluation.referenceCount,
          issues: [...evaluation.issues, ...duplicateWarnings.issues].sort(
            (a, b) =>
              (a.sourceRowNumber ?? 0) - (b.sourceRowNumber ?? 0) ||
              a.code.localeCompare(b.code),
          ),
          rows: duplicateWarnings.rows,
        },
      },
    };
  } catch (error) {
    if (error instanceof WorkbookArchiveLimitError)
      return {
        status: 413,
        body: {
          ok: false,
          code: "SOURCE_RESOURCE_LIMIT_EXCEEDED",
          error: "Workbook exceeds the supported expansion limit.",
        },
      };
    return {
      status: 400,
      body: {
        ok: false,
        code: "SOURCE_FILE_UNREADABLE",
        error: "Workbook could not be read.",
      },
    };
  }
}
