import type {
  CurrentUserDto,
  PrepareAdminTrialRequest,
} from "@beagle/contracts";
import {
  findAdminTrialBySklIdDb,
  listActiveTrialRuleWindowsDb,
  type CreateAdminTrialEventWriteRequestDb,
} from "@beagle/db";
import { requireAdmin } from "@server/admin/core/service";
import { toErrorLog, withLogContext } from "@server/core/logger";
import type { ServiceResult } from "@server/core/result";
import { resolveTrialRuleWindowId } from "@server/trials/core";
import { parseAdminTrialEventWriteInput } from "./internal/parse-admin-trial-event-write-input";

// Resolve from current rules on both the preview and the final submission.
export async function prepareAdminTrial(
  input: PrepareAdminTrialRequest,
  user: CurrentUserDto | null,
): Promise<
  ServiceResult<{
    event: CreateAdminTrialEventWriteRequestDb;
    existingTrialEventId: string | null;
  }>
> {
  const startedAt = Date.now();
  const log = withLogContext({
    layer: "service",
    useCase: "admin-trials.prepareAdminTrial",
    actorUserId: user?.id,
  });
  function warn(reason: string, code: string | undefined, status = 400) {
    log.warn(
      {
        event: "prepare_rejected",
        reason,
        code,
        status,
        durationMs: Date.now() - startedAt,
      },
      "Trial preparation rejected",
    );
  }
  const auth = requireAdmin(user);
  if (!auth.body.ok) {
    warn("forbidden", auth.body.code, auth.status);
    return { status: auth.status, body: auth.body };
  }
  if (input?.koetyyppi !== "NORMAL" && input?.koetyyppi !== "KOKOKAUDENKOE") {
    warn("invalid_koetyyppi", "INVALID_KOETYYPPI");
    return {
      status: 400,
      body: {
        ok: false,
        code: "INVALID_KOETYYPPI",
        error: "Unsupported trial type.",
      },
    };
  }
  const event = input.event;
  if (
    !event ||
    typeof event.eventDate !== "string" ||
    typeof event.eventPlace !== "string" ||
    ![
      event.jarjestaja,
      event.ylituomari,
      event.ylituomariNumero,
      event.ytKertomus,
      event.kennelpiiri,
      event.kennelpiirinro,
    ].every((value) => value === null || typeof value === "string")
  ) {
    warn("invalid_event", "INVALID_TRIAL_EVENT");
    return {
      status: 400,
      body: {
        ok: false,
        code: "INVALID_TRIAL_EVENT",
        error: "Invalid event fields.",
      },
    };
  }
  const parsed = parseAdminTrialEventWriteInput(event, {
    requireSklKoeId: true,
  });
  if (!parsed.ok) {
    const { code, error, event } = parsed.issue;
    warn(event, code);
    return { status: 400, body: { ok: false, code, error } };
  }
  try {
    const [windows, existing] = await Promise.all([
      listActiveTrialRuleWindowsDb(),
      input.koetyyppi === "NORMAL"
        ? findAdminTrialBySklIdDb(event.sklKoeId)
        : null,
    ]);
    const trialRuleWindowId = resolveTrialRuleWindowId(
      windows,
      parsed.data.eventDate,
    );
    return {
      status: 200,
      body: {
        ok: true,
        data: {
          event: {
            ...parsed.data,
            sklKoeId: event.sklKoeId,
            trialRuleWindowId,
          },
          existingTrialEventId: existing?.id ?? null,
        },
      },
    };
  } catch (error) {
    log.error(
      {
        event: "exception",
        durationMs: Date.now() - startedAt,
        ...toErrorLog(error),
      },
      "Trial preparation failed",
    );
    return {
      status: 500,
      body: {
        ok: false,
        code: "INTERNAL_ERROR",
        error: "Trial preparation failed.",
      },
    };
  }
}
