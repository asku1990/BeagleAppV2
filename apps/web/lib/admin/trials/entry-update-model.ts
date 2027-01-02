// Edits retain stored fields and send only explicitly changed lisätieto cells.
import type {
  AdminTrialEventEntry,
  UpdateAdminTrialEntryRequest,
} from "@beagle/contracts";
import {
  parseNullableString,
  toEntryDraft,
  toLisatietoRows,
  toStoredEraDrafts,
} from "./entry-edit-dialog-model";
import {
  parseTrialEntryFields,
  type AdminTrialEntryDraft,
  type TrialEntryValidationError,
} from "./entry-write-fields";
import type { ResultCreateFieldSet } from "./result-create-field-registry";
import { getAdminTrialLisatietoConfig } from "./entry-edit-config";
import { hasIncompleteEras } from "./entry-era-numbers";

export function createAdminTrialEntryUpdateDraft(
  stored: AdminTrialEventEntry,
  fieldSet: ResultCreateFieldSet,
): AdminTrialEntryDraft {
  const eras = toStoredEraDrafts(stored);
  const lisatiedotRows = toLisatietoRows(stored, eras, fieldSet.lisatiedot);
  // The create checkbox cannot distinguish an explicit zero from no value.
  for (const row of lisatiedotRows) {
    if (row.inputKind === "marker") row.useSemanticControl = false;
  }
  return {
    registrationNo: stored.registrationNo ?? "",
    entry: toEntryDraft(stored),
    eras,
    lisatiedotRows,
  };
}

export function toUpdateAdminTrialEntryRequest(
  trialEventId: string,
  stored: AdminTrialEventEntry,
  draft: AdminTrialEntryDraft,
):
  | { ok: true; request: UpdateAdminTrialEntryRequest }
  | TrialEntryValidationError {
  const parsed = parseTrialEntryFields(draft, stored);
  if (!parsed.ok) return parsed;
  const { entry, eras } = parsed.fields;
  const lisatiedotRows = draft.lisatiedotRows.flatMap((row) => {
    const { koodi, osa } = row;
    const eraValues = eras.flatMap(({ era }) => {
      const original = stored.eras
        ?.find((item) => item.era === era)
        ?.lisatiedot.find((item) => item.koodi === koodi && item.osa === osa);
      const value = row.eraValues[era];
      if (value === undefined || value === (original?.arvo ?? "")) return [];
      const arvo = parseNullableString(value);
      const metadata =
        original && arvo !== null
          ? { nimi: original.nimi, jarjestys: original.jarjestys }
          : undefined;
      return [{ era, arvo, metadata }];
    });
    if (!eraValues.length) return [];
    const config = getAdminTrialLisatietoConfig(koodi, osa);
    return [
      {
        koodi,
        osa,
        nimi: config?.label ?? null,
        jarjestys: config?.persistenceOrder ?? null,
        eraValues,
      },
    ];
  });
  return {
    ok: true,
    request: {
      trialEventId,
      trialEntryId: stored.trialId,
      preserveEraNumbers: hasIncompleteEras(eras),
      entry: { ...entry, koetyyppi: stored.koetyyppi },
      eras,
      lisatiedotRows,
    },
  };
}
