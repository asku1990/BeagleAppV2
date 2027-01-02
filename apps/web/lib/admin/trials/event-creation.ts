// Keep unsaved event and result data together while navigating the two steps.
import type {
  CreateAdminTrialEventRequest,
  PrepareAdminTrialRequest,
} from "@beagle/contracts";
import { createAdminTrialEntryCreateDraft } from "./entry-create-model";
import type { AdminTrialEntryDraft } from "./entry-write-fields";
import { resolveResultCreateFieldSet } from "./result-create-field-registry";

export type PreparedTrial = PrepareAdminTrialRequest & {
  trialRuleWindowId: string | null;
  draft: AdminTrialEntryDraft;
};

export function parseSklKoeIdDraft(value: string): number | null {
  const normalized = value.trim();
  return /^[1-9]\d*$/.test(normalized) && Number(normalized) <= 2_147_483_647
    ? Number(normalized)
    : null;
}

export function parseTrialEventDraft(
  draft: Record<keyof CreateAdminTrialEventRequest, string>,
) {
  const eventDate = draft.eventDate.trim();
  const eventPlace = draft.eventPlace.trim();
  const sklKoeId = parseSklKoeIdDraft(draft.sklKoeId);
  if (!eventDate)
    return {
      error: "admin.trials.manage.eventModal.validation.invalidDate",
    } as const;
  if (!eventPlace)
    return {
      error: "admin.trials.manage.eventModal.validation.requiredPlace",
    } as const;
  if (sklKoeId === null)
    return {
      error: "admin.trials.manage.eventModal.validation.invalidSklKoeId",
    } as const;
  return {
    event: {
      eventDate,
      eventPlace,
      sklKoeId,
      jarjestaja: draft.jarjestaja.trim() || null,
      ylituomari: draft.ylituomari.trim() || null,
      ylituomariNumero: draft.ylituomariNumero.trim() || null,
      ytKertomus: draft.ytKertomus.trim() || null,
      kennelpiiri: draft.kennelpiiri.trim() || null,
      kennelpiirinro: draft.kennelpiirinro.trim() || null,
    },
  };
}

export function prepareFirstResult(
  request: PrepareAdminTrialRequest,
  trialRuleWindowId: string | null,
  previous: PreparedTrial | null,
): PreparedTrial {
  const fields = resolveResultCreateFieldSet(trialRuleWindowId);
  const initial = createAdminTrialEntryCreateDraft(request.event, fields);
  const next = { ...request, trialRuleWindowId, draft: initial };
  if (!previous) return next;
  const { draft } = previous;
  const entry = { ...draft.entry };
  if (entry.judge === (previous.event.ylituomari ?? ""))
    entry.judge = initial.entry.judge;
  if (
    entry.ylituomariNumeroSnapshot === (previous.event.ylituomariNumero ?? "")
  )
    entry.ylituomariNumeroSnapshot = initial.entry.ylituomariNumeroSnapshot;
  if (fields.id === resolveResultCreateFieldSet(previous.trialRuleWindowId).id)
    return { ...next, draft: { ...draft, entry } };

  // The caller confirms the field change before adopting this new draft.
  const eras = draft.eras.map((era) => ({ ...era }));
  for (const key of ["pin", "tja"] as const) {
    if (!fields.entryFields.has(key)) entry[key] = "";
    if (!fields.eraFields.has(key)) for (const era of eras) era[key] = "";
  }
  const lisatiedotRows = initial.lisatiedotRows.map((row) => {
    const old = draft.lisatiedotRows.find(
      (item) => item.koodi === row.koodi && item.osa === row.osa,
    );
    if (!old) return row;
    // Older windows allow explicit zero; keep the three-way control for it.
    if (
      row.inputKind === "marker" &&
      Object.values(old.eraValues).includes("0")
    )
      return {
        ...row,
        eraValues: old.eraValues,
        useSemanticControl: false,
        toPersistedValue: undefined,
      };
    return { ...row, eraValues: old.eraValues };
  });
  return { ...next, draft: { ...draft, entry, eras, lisatiedotRows } };
}
