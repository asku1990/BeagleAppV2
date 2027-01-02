import type {
  AdminTrialEntryValidationIssue,
  CreateAdminTrialEntryResponse,
  CreateAdminTrialWithEntryRequest,
  CurrentUserDto,
} from "@beagle/contracts";
import { createAdminTrialWithEntryDb } from "@beagle/db";
import { toErrorLog, withLogContext } from "@server/core/logger";
import type { ServiceResult } from "@server/core/result";
import {
  isValidRegistrationNo,
  normalizeRegistrationNo,
} from "@server/dogs/core";
import { buildSeasonTrialIdentity } from "@server/trials/core";
import { parseAdminTrialEntryWriteInput } from "./internal/parse-admin-trial-entry-write-input";
import { prepareAdminTrial } from "./prepare-trial";

export async function createAdminTrialWithEntry(
  input: CreateAdminTrialWithEntryRequest,
  user: CurrentUserDto | null,
): Promise<ServiceResult<CreateAdminTrialEntryResponse>> {
  const startedAt = Date.now();
  const prepared = await prepareAdminTrial(input, user);
  if (!prepared.body.ok)
    return { status: prepared.status, body: prepared.body };
  const { event, existingTrialEventId } = prepared.body.data;
  const log = withLogContext({
    layer: "service",
    useCase: "admin-trials.createAdminTrialWithEntry",
    actorUserId: user?.id,
  });
  function reject(
    status: number,
    code: string,
    error: string,
    details?: AdminTrialEntryValidationIssue,
  ) {
    log.warn(
      {
        event: "create_rejected",
        status,
        code,
        reason: details?.reason ?? code,
        durationMs: Date.now() - startedAt,
      },
      "Trial creation rejected",
    );
    return {
      status,
      body: {
        ok: false as const,
        code,
        error,
        ...(details ? { details } : {}),
      },
    };
  }
  if (
    input.expectedTrialRuleWindowId !== null &&
    typeof input.expectedTrialRuleWindowId !== "string"
  )
    return reject(
      400,
      "INVALID_TRIAL_RULE_WINDOW",
      "Expected a rule window id or null.",
    );
  if (existingTrialEventId)
    return reject(
      409,
      "SKL_KOE_ID_CONFLICT",
      "An event already uses this SKL koe id.",
    );
  if (event.trialRuleWindowId !== input.expectedTrialRuleWindowId)
    return reject(
      409,
      "TRIAL_RULE_WINDOW_CHANGED",
      "Review the result under the current trial rules.",
    );

  const first = input.firstEntry;
  const canonicalRegistrationNo =
    typeof first?.registrationNo === "string"
      ? normalizeRegistrationNo(first.registrationNo)
      : null;
  if (
    !canonicalRegistrationNo ||
    !isValidRegistrationNo(canonicalRegistrationNo)
  )
    return reject(
      400,
      "INVALID_REGISTRATION_NUMBER",
      "Registration number is invalid.",
    );
  if (
    !first.entry ||
    typeof first.entry !== "object" ||
    Array.isArray(first.entry) ||
    "koetyyppi" in first.entry
  )
    return reject(
      400,
      "INVALID_TRIAL_ENTRY",
      "Supply result fields without a trial type.",
    );
  const parsed = parseAdminTrialEntryWriteInput(
    { ...first, entry: { ...first.entry, koetyyppi: input.koetyyppi } },
    { mode: "create" },
  );
  if (!parsed.ok) {
    const code = {
      entry: "INVALID_TRIAL_ENTRY",
      eras: "INVALID_TRIAL_ERAS",
      additional_info: "INVALID_TRIAL_ADDITIONAL_INFO",
    }[parsed.issue.area];
    return reject(400, code, "Trial result fields are invalid.", parsed.issue);
  }
  const seasonKey =
    input.koetyyppi === "KOKOKAUDENKOE"
      ? buildSeasonTrialIdentity(canonicalRegistrationNo, event.eventDate)
      : null;
  try {
    log.info({ event: "start" }, "Trial creation started");
    const result = await createAdminTrialWithEntryDb({
      event,
      seasonKey,
      firstEntry: { ...parsed.data, canonicalRegistrationNo },
    });
    switch (result.status) {
      case "skl_conflict":
        return reject(
          409,
          "SKL_KOE_ID_CONFLICT",
          "An event already uses this SKL koe id.",
        );
      case "season_conflict":
        return reject(
          409,
          "SEASON_TRIAL_CONFLICT",
          "This dog already has a season trial on this date.",
        );
      case "registration_conflict":
        return reject(
          409,
          "TRIAL_ENTRY_REGISTRATION_CONFLICT",
          "Registration already exists in this event.",
        );
    }
    const { trialEventId, trialEntryId } = result;
    log.info(
      {
        event: "success",
        trialEventId,
        trialEntryId,
        durationMs: Date.now() - startedAt,
      },
      "Trial created",
    );
    return {
      status: 201,
      body: { ok: true, data: { trialEventId, trialEntryId } },
    };
  } catch (error) {
    log.error(
      {
        event: "exception",
        durationMs: Date.now() - startedAt,
        ...toErrorLog(error),
      },
      "Trial creation failed",
    );
    return {
      status: 500,
      body: {
        ok: false,
        code: "INTERNAL_ERROR",
        error: "Trial creation failed.",
      },
    };
  }
}
