import { formatTrialDateOnly } from "./date-only";

// The grant's SKLid is shared by every performance in a season-long trial.
export function buildSeasonTrialIdentity(
  canonicalRegistrationNo: string,
  performanceDate: Date,
): string {
  return `KOKOKAUDENKOE:${formatTrialDateOnly(performanceDate)}|REG:${canonicalRegistrationNo}`;
}
