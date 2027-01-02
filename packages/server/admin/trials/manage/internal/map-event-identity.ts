// Only keyed performances use single-dog management. Historical events can
// contain mixed result types or lack an ordinary SKL ID.
import type { AdminTrialEventEntry } from "@beagle/contracts";

export function mapEventIdentity(row: {
  kokoKaudenKoeAvain: string | null;
  kokoKaudenKoeSklId: number | null;
  entries: Pick<AdminTrialEventEntry, "koetyyppi" | "registrationNo">[];
}) {
  const trialTypes = [
    ...new Set(row.entries.map((entry) => entry.koetyyppi)),
  ].sort();
  if (!trialTypes.length) trialTypes.push("NORMAL");
  return {
    trialTypes,
    season:
      row.kokoKaudenKoeAvain != null
        ? {
            grantId: row.kokoKaudenKoeSklId,
            registrationNo: row.entries[0]?.registrationNo ?? null,
          }
        : null,
  };
}
