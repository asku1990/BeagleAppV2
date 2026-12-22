// Exercise the same writes and deferred constraints in both modes. A successful
// dry run exits the interactive transaction by throwing a private rollback signal.
import { isDeepStrictEqual } from "node:util";
import { runSeasonTrialRepairDb } from "@beagle/db";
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
  try {
    return await runSeasonTrialRepairDb(range, async (repository) => {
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
      await repository.write(changes);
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
      return report;
    });
  } catch (error) {
    if (error instanceof DryRunRollback) return error.report;
    throw error;
  }
}
