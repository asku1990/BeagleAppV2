import type { ResultCreateFieldSet } from "./result-create-field-registry";

export function formatTrialEntrySummary(values: string[]): string {
  return values
    .filter((value) => value.trim())
    .slice(0, 3)
    .join(" • ");
}

export function getTrialEntryFieldGroups(fieldSet: ResultCreateFieldSet) {
  const entryGroups: Record<string, ResultCreateFieldSet["entryFields"]> = {};
  const eraGroups: Record<string, ResultCreateFieldSet["eraFields"]> = {};
  for (const group of fieldSet.presentationGroups) {
    entryGroups[group.id] = new Set(group.entryFields);
    eraGroups[group.id] = new Set(group.eraFields);
  }
  return { entryGroups, eraGroups };
}
