// Reconstruct event metadata from each API payload without replaying result writes.
import {
  buildTrialEntryIdentity,
  type ActiveTrialRuleWindowDb,
  type KoiratietokantaAjokEventDbInput,
} from "@beagle/db";
import {
  formatTrialDateOnly,
  resolveTrialRuleWindowId,
} from "@server/trials/core";
import { mapKoiratietokantaAjokPayload } from "./map-ajok-payload";
import { isRecord } from "./parse-ajok-payload";

type SourceEvent = Omit<
  KoiratietokantaAjokEventDbInput,
  "sklKoeId" | "kokoKaudenKoeSklId" | "kokoKaudenKoeAvain"
> & {
  id: string;
  sklKoeId: number | null;
  legacyEventKey: string | null;
  entries: {
    id: string;
    lahde: string;
    koetyyppi: string;
    rekisterinumeroSnapshot: string;
    yksilointiAvain: string;
    raakadataJson: string | null;
  }[];
};

export type RepairRange = { from: string; to: string };

function readPayload(raw: string | null) {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

function planEntry(
  event: SourceEvent,
  entry: SourceEvent["entries"][number],
  windows: ActiveTrialRuleWindowDb[],
  range: RepairRange,
) {
  if (entry.lahde !== "KOIRATIETOKANTA_API") return "non_api_entry";
  if (entry.koetyyppi !== "KOKOKAUDENKOE") return "mixed_trial_types";
  const raw = readPayload(entry.raakadataJson);
  if (!raw) return "missing_or_invalid_json";
  const mapped = mapKoiratietokantaAjokPayload(raw);
  if (!mapped.ok) return "invalid_payload";
  if (mapped.entry.koetyyppi !== "KOKOKAUDENKOE") return "trial_type_mismatch";
  const {
    sklKoeId,
    kokoKaudenKoeSklId,
    kokoKaudenKoeAvain,
    koepaiva,
    ...metadata
  } = mapped.event;
  if (
    sklKoeId !== null ||
    kokoKaudenKoeSklId !== event.sklKoeId ||
    event.legacyEventKey !== null
  )
    return "event_identity_mismatch";
  if (mapped.entry.rekisterinumeroSnapshot !== entry.rekisterinumeroSnapshot)
    return "registration_mismatch";
  if (
    buildTrialEntryIdentity(
      kokoKaudenKoeSklId,
      entry.rekisterinumeroSnapshot,
    ) !== entry.yksilointiAvain
  )
    return "entry_key_mismatch";
  const day = formatTrialDateOnly(koepaiva);
  if (day < range.from || day > range.to) return "event_spans_date_range";
  const trialRuleWindowId = resolveTrialRuleWindowId(windows, koepaiva);
  if (!trialRuleWindowId) return "missing_rule_window";

  const keepEvent =
    koepaiva.getTime() === event.koepaiva.getTime() &&
    (Object.keys(metadata) as (keyof typeof metadata)[]).every(
      (field) => metadata[field] === event[field],
    );
  return {
    entryId: entry.id,
    oldEventId: event.id,
    keepEvent,
    data: {
      ...metadata,
      koepaiva,
      trialRuleWindowId,
      sklKoeId: null,
      kokoKaudenKoeSklId,
      kokoKaudenKoeAvain,
    },
  };
}

type SeasonTrialChange = Exclude<ReturnType<typeof planEntry>, string>;

export function planSeasonTrialRepair(
  events: SourceEvent[],
  windows: ActiveTrialRuleWindowDb[],
  range: RepairRange,
) {
  const issues: { eventId: string; entryId?: string; reason: string }[] = [];
  const changes: SeasonTrialChange[] = [];
  const keys = new Map<string, SeasonTrialChange>();
  for (const event of events) {
    const group: SeasonTrialChange[] = [];
    for (const entry of event.entries) {
      const change = planEntry(event, entry, windows, range);
      if (typeof change === "string") {
        issues.push({ eventId: event.id, entryId: entry.id, reason: change });
        continue;
      }
      const key = change.data.kokoKaudenKoeAvain;
      const other = keys.get(key);
      if (other) {
        issues.push(
          {
            eventId: other.oldEventId,
            entryId: other.entryId,
            reason: "duplicate_key",
          },
          { eventId: event.id, entryId: entry.id, reason: "duplicate_key" },
        );
      }
      keys.set(key, change);
      group.push(change);
    }
    if (group.length !== event.entries.length) continue;
    if (group.filter((change) => change.keepEvent).length !== 1) {
      issues.push({ eventId: event.id, reason: "no_unique_metadata_match" });
      continue;
    }
    changes.push(...group);
  }
  // Never apply a partial plan, including the first occurrence of a duplicate.
  return { issues, changes: issues.length ? [] : changes };
}
