import type {
  AdminTrialEventDetails,
  AdminTrialEventEntry,
  CreateAdminTrialEntryRequest,
  CreateAdminTrialWithEntryRequest,
  PrepareAdminTrialRequest,
} from "@beagle/contracts";
import {
  createEmptyEraDraft,
  parseNullableString,
  toEntryDraft,
  toLisatietoRows,
} from "./entry-edit-dialog-model";
import {
  parseTrialEntryFields,
  type AdminTrialEntryDraft,
  type TrialEntryValidationError,
} from "./entry-write-fields";
import type { ResultCreateFieldSet } from "./result-create-field-registry";

export type AdminTrialEntryCreateValidation =
  | {
      ok: true;
      request: CreateAdminTrialEntryRequest | CreateAdminTrialWithEntryRequest;
    }
  | { ok: false; section: "registration" }
  | TrialEntryValidationError;

type JudgeDefaults = Pick<
  AdminTrialEventDetails,
  "ylituomari" | "ylituomariNumero"
>;

function emptyEntry(event: JudgeDefaults): AdminTrialEventEntry {
  return {
    trialId: "",
    dogId: null,
    dogName: "",
    registrationNo: null,
    entryKey: "",
    koemuoto: null,
    koetyyppi: "NORMAL",
    rank: null,
    award: null,
    points: null,
    judge: event.ylituomari,
    ylituomariNumeroSnapshot: event.ylituomariNumero,
    eras: [],
  };
}

export function createAdminTrialEntryCreateDraft(
  event: JudgeDefaults,
  fieldSet?: ResultCreateFieldSet,
): AdminTrialEntryDraft {
  const entry = emptyEntry(event);
  const eras = [createEmptyEraDraft(1)];
  return {
    registrationNo: "",
    entry: toEntryDraft(entry),
    eras,
    lisatiedotRows: toLisatietoRows(entry, eras, fieldSet?.lisatiedot),
  };
}

export function toCreateAdminTrialEntryRequest(
  target:
    | string
    | (PrepareAdminTrialRequest & { trialRuleWindowId: string | null }),
  draft: AdminTrialEntryDraft,
): AdminTrialEntryCreateValidation {
  const parsed = toFirstTrialEntry(draft);
  if (!parsed.ok) return parsed;
  if (typeof target === "string")
    return { ok: true, request: { trialEventId: target, ...parsed.request } };
  return {
    ok: true,
    request: {
      event: target.event,
      koetyyppi: target.koetyyppi,
      expectedTrialRuleWindowId: target.trialRuleWindowId,
      firstEntry: parsed.request,
    },
  };
}

function toFirstTrialEntry(
  draft: AdminTrialEntryDraft,
):
  | { ok: true; request: Omit<CreateAdminTrialEntryRequest, "trialEventId"> }
  | Exclude<AdminTrialEntryCreateValidation, { ok: true }> {
  if (!draft.registrationNo.trim())
    return { ok: false, section: "registration" };
  const parsed = parseTrialEntryFields(draft);
  if (!parsed.ok) return parsed;
  return {
    ok: true,
    request: {
      registrationNo: draft.registrationNo.trim(),
      ...parsed.fields,
      lisatiedotRows: draft.lisatiedotRows.flatMap((row) => {
        const eraValues = parsed.fields.eras.map(({ era }) => {
          const value = row.eraValues[era] ?? "";
          return {
            era,
            arvo: parseNullableString(row.toPersistedValue?.(value) ?? value),
          };
        });
        if (!eraValues.some(({ arvo }) => arvo !== null)) return [];
        const { koodi, osa, nimi, jarjestys } = row;
        return [{ koodi, osa, nimi, jarjestys, eraValues }];
      }),
    },
  };
}
