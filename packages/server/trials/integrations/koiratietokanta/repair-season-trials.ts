// Exercise the same writes and deferred constraints in both modes. A successful
// dry run exits the interactive transaction by throwing a private rollback signal.
import { isDeepStrictEqual } from "node:util";
import { runSeasonTrialRepairDb } from "@beagle/db";
import { withLogContext } from "@server/core/logger";
import {
  planSeasonTrialRepair,
  type RepairRange,
} from "./internal/plan-season-trial-repair";

type RepairReport = {
  mode: "dry-run" | "apply";
  sourceEvents: number;
  results: number;
  issues: ReturnType<typeof planSeasonTrialRepair>["issues"];
  verified?: {
    retainedEvents: number;
    newEvents: number;
    eras: number;
    details: number;
  };
};

class DryRunRollback extends Error {
  constructor(readonly report: RepairReport) {
    super("Season-long trial repair dry run complete");
  }
}

export async function repairSeasonTrials(
  range: RepairRange,
  mode: RepairReport["mode"],
): Promise<RepairReport> {
  const startedAt = Date.now();
  let phase = "transaction";
  try {
    return await runSeasonTrialRepairDb(range, async (repository) => {
      phase = "planning";
      const events = await repository.loadEvents();
      const windows = await repository.listRuleWindows();
      const { changes, issues } = planSeasonTrialRepair(events, windows, range);
      const report: RepairReport = {
        mode,
        sourceEvents: events.length,
        results: events.reduce((n, event) => n + event.entries.length, 0),
        issues,
      };
      if (!changes.length) return report;

      const keys = changes.map(({ data }) => data.kokoKaudenKoeAvain);
      const used = await repository.findUsedKeys(keys);
      for (const change of changes) {
        if (used.has(change.data.kokoKaudenKoeAvain)) {
          issues.push({
            eventId: change.oldEventId,
            entryId: change.entryId,
            reason: "target_key_in_use",
          });
        }
      }
      if (issues.length) return report;

      const ids = changes.map((change) => change.entryId);
      const before = await repository.readSnapshot(ids);
      phase = "write";
      await repository.write(changes);
      phase = "verification";
      const after = await repository.readSnapshot(ids);
      const remaining = await repository.loadEvents();
      if (
        remaining.length ||
        before.length !== ids.length ||
        !isDeepStrictEqual(before, after)
      ) {
        throw new Error("Season-long trial repair verification failed");
      }
      const eras = after.flatMap((entry) => entry.eras);
      report.verified = {
        retainedEvents: events.length,
        newEvents: changes.length - events.length,
        eras: eras.length,
        details: eras.reduce((n, era) => n + era.lisatiedot.length, 0),
      };
      if (mode !== "apply") throw new DryRunRollback(report);
      phase = "commit";
      return report;
    });
  } catch (error) {
    if (error instanceof DryRunRollback) return error.report;
    // Database error messages can include raw rows and registration numbers.
    const code = error instanceof Error && "code" in error ? error.code : null;
    withLogContext({
      layer: "service",
      useCase: "trials.repairSeasonTrials",
    }).error(
      {
        event: "repair_failed",
        mode,
        phase,
        code:
          typeof code === "string" && /^[A-Z0-9]{5}$/.test(code)
            ? code
            : "REPAIR_FAILED",
        durationMs: Date.now() - startedAt,
      },
      "Season-long trial repair failed",
    );
    throw error;
  }
}
