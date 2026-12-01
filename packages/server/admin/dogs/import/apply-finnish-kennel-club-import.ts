import { createHash } from "node:crypto";
import {
  applyDogImportPlanDb,
  loadDogImportStateDb,
  type AuditContextDb,
  type DogImportStateDb,
} from "@beagle/db";
import type {
  AdminFinnishKennelClubImportApplyResponse,
  CurrentUserDto,
} from "@beagle/contracts";
import { DOG_IMPORT_MAX_FILE_BYTES } from "@beagle/contracts";
import { requireAdmin } from "@server/admin/core/service";
import type { ServiceResult } from "@server/core/result";
import { withLogContext } from "@server/core/logger";
import { isPrismaTransactionTimeoutError } from "@server/core/prisma-transaction-timeout";
import { parseFinnishKennelClubWorkbook } from "./internal/sources/finnish-kennel-club/parse-finnish-kennel-club-workbook";
import { WorkbookArchiveLimitError } from "./internal/sources/finnish-kennel-club/read-bounded-workbook-archive";
import { evaluateDogImportRows } from "./internal/runtime/evaluate-dog-import-rows";
import {
  startDogImportWriteTiming,
  type DogImportAttemptTiming,
} from "./internal/runtime/dog-import-write-timing";
import { DOG_IMPORT_POLICY_VERSION } from "./internal/policy/dog-import-policy";

const MAX_SERIALIZABLE_RETRIES = 2;

function isSerializableTransactionError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;

  const { code, meta } = error as {
    code?: unknown;
    meta?: { driverAdapterError?: { cause?: { originalCode?: unknown } } };
  };
  // Prisma wraps errors from raw SQL as P2010 and keeps the SQLSTATE in the adapter cause.
  return (
    code === "P2034" ||
    (code === "P2010" &&
      meta?.driverAdapterError?.cause?.originalCode === "40001")
  );
}

function getWriteRejectionReason(error: unknown) {
  if (error instanceof Error) {
    if (error.message === "DOG_IMPORT_PREVIEW_CHANGED")
      return "preview_changed_in_transaction";
    if (error.message === "DOG_IMPORT_STALE")
      return "write_precondition_failed";
  }
  if (isSerializableTransactionError(error)) return "serialization_conflict";
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  )
    return "unique_constraint_conflict";
  if (isPrismaTransactionTimeoutError(error)) return "transaction_timeout";
  return null;
}

export async function applyFinnishKennelClubDogImport(
  input: {
    bytes: Buffer;
    sourceFileSha256: string;
    previewDigest: string;
    audit: AuditContextDb;
  },
  user: CurrentUserDto | null,
): Promise<ServiceResult<AdminFinnishKennelClubImportApplyResponse>> {
  const auth = requireAdmin(user);
  if (!auth.body.ok)
    return auth as unknown as ServiceResult<AdminFinnishKennelClubImportApplyResponse>;
  const startedAt = Date.now();
  const requestId = input.audit.requestId?.trim();
  const log = withLogContext({
    layer: "service",
    useCase: "admin-dogs.applyFinnishKennelClubDogImport",
    ...(requestId ? { requestId } : {}),
  });

  function rejectStalePreview(
    reason: string,
    diagnostics?: Record<string, unknown>,
  ): ServiceResult<AdminFinnishKennelClubImportApplyResponse> {
    log.warn(
      {
        event: "rejected",
        status: 409,
        code: "PREVIEW_STALE",
        reason,
        ...diagnostics,
        durationMs: Date.now() - startedAt,
      },
      "Finnish dog import rejected",
    );
    return {
      status: 409,
      body: {
        ok: false,
        code: "PREVIEW_STALE",
        error: "The reviewed import is stale. Validate it again.",
      },
    };
  }
  if (
    createHash("sha256").update(input.bytes).digest("hex") !==
    input.sourceFileSha256
  )
    return {
      status: 409,
      body: {
        ok: false,
        code: "SOURCE_FILE_CHANGED",
        error: "Workbook bytes differ from the reviewed file.",
      },
    };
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
  let parsed: Awaited<ReturnType<typeof parseFinnishKennelClubWorkbook>>;
  try {
    parsed = await parseFinnishKennelClubWorkbook(input.bytes);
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
  const kennelNames = parsed.rows.map((row) => row.kennel);
  const evaluate = (state: DogImportStateDb) =>
    evaluateDogImportRows(parsed.rows, state, parsed.facts);
  let evaluation: ReturnType<typeof evaluateDogImportRows>;
  try {
    evaluation = evaluate(
      await loadDogImportStateDb(registrations, kennelNames),
    );
  } catch {
    log.error(
      {
        event: "exception",
        status: 500,
        code: "IMPORT_EVALUATION_FAILED",
        durationMs: Date.now() - startedAt,
      },
      "Finnish dog import evaluation failed",
    );
    return {
      status: 500,
      body: {
        ok: false,
        code: "IMPORT_EVALUATION_FAILED",
        error: "The import could not be evaluated.",
      },
    };
  }
  if (evaluation.previewDigest !== input.previewDigest)
    return rejectStalePreview("preview_changed_before_transaction");
  if (evaluation.hasBlockers)
    return {
      status: 422,
      body: {
        ok: false,
        code: "IMPORT_BLOCKED",
        error: "The import contains blocking issues and cannot be applied.",
      },
    };
  const attempts: DogImportAttemptTiming[] = [];
  const diagnostics = {
    rowCount: parsed.rows.length,
    plannedCreates: evaluation.createCount,
    plannedUpdates: evaluation.updateCount,
    plannedReferences: evaluation.referenceCount,
    preWriteMs: Date.now() - startedAt,
    attempts,
  };
  try {
    let written = { createdCount: 0, updatedCount: 0, referenceCount: 0 };
    if (evaluation.hasChanges) {
      for (let attempt = 0; ; attempt += 1) {
        const timing = startDogImportWriteTiming(attempt + 1);
        try {
          written = await applyDogImportPlanDb(
            registrations,
            kennelNames,
            {
              ...input.audit,
              source: "WEB",
              intent: "IMPORT_FINNISH_DOG_REGISTRATIONS",
            },
            (state) => {
              const current = evaluate(state);
              if (
                current.previewDigest !== input.previewDigest ||
                current.hasBlockers
              )
                throw new Error("DOG_IMPORT_PREVIEW_CHANGED");
              return current.plan;
            },
            timing.enter,
          );
          break;
        } catch (error) {
          if (
            isSerializableTransactionError(error) &&
            attempt < MAX_SERIALIZABLE_RETRIES
          )
            continue;
          throw error;
        } finally {
          attempts.push(timing.finish());
        }
      }
    }
    log.info(
      { event: "success", ...diagnostics, durationMs: Date.now() - startedAt },
      "Finnish dog import completed",
    );
    return {
      status: 200,
      body: {
        ok: true,
        data: {
          success: true,
          policyVersion: DOG_IMPORT_POLICY_VERSION,
          createdCount: written.createdCount,
          updatedCount: written.updatedCount,
          unchangedCount: evaluation.unchangedCount,
          referenceCount: written.referenceCount,
          issues: evaluation.issues,
        },
      },
    };
  } catch (error) {
    const reason = getWriteRejectionReason(error);
    if (reason) return rejectStalePreview(reason, diagnostics);
    log.error(
      {
        event: "exception",
        status: 500,
        code: "IMPORT_WRITE_FAILED",
        ...diagnostics,
        durationMs: Date.now() - startedAt,
      },
      "Finnish dog import write failed",
    );
    return {
      status: 500,
      body: {
        ok: false,
        code: "IMPORT_WRITE_FAILED",
        error: "The import could not be applied.",
      },
    };
  }
}
