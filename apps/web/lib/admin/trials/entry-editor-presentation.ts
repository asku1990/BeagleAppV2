import type { ResultCreateFieldSet } from "./result-create-field-registry";
import type { TrialEntryValidationError } from "./entry-write-fields";
import type { EntryDraft, EraDraft } from "./entry-edit-dialog-model";

const numericLabels: Partial<
  Record<keyof EntryDraft | keyof EraDraft, string>
> = {
  koiriaLuokassa: "Koiria luokassa",
  hyvaksytytAjominuutit: "Hyväksytyt ajominuutit",
  points: "Loppupisteet",
  ajoajanPisteet: "Ajoajan pisteet",
  haku: "Haku",
  hauk: "Haukku",
  yva: "Ajotaito / yleisvaikutelma",
  hlo: "Hakulöysyys",
  alo: "Ajolöysyys",
  tja: "Tie- ja estetyöskentely",
  pin: "Metsästysinto",
  ansiopisteetYhteensa: "Ansiopisteet yhteensä",
  tappiopisteetYhteensa: "Tappiopisteet yhteensä",
  hakumin: "Hakuminuutit",
  ajomin: "Ajominuutit",
};

export function formatTrialEntryValidationError(
  error: TrialEntryValidationError,
  t: (
    key:
      | `admin.trials.manage.resultCreate.validation.${"entry" | "eras"}`
      | "admin.trials.manage.resultCreate.additional.era",
  ) => string,
) {
  const message = t(
    `admin.trials.manage.resultCreate.validation.${error.section}`,
  );
  const label = error.field && numericLabels[error.field];
  if (!label) return message;
  const prefix =
    error.section === "eras" && error.era !== undefined
      ? `${t("admin.trials.manage.resultCreate.additional.era")} ${error.era}: `
      : "";
  return `${message} ${prefix}${label}`;
}

export function getTrialEntryErrorCard(
  fieldSet: ResultCreateFieldSet,
  error: TrialEntryValidationError | { section: "registration" },
) {
  if (error.section === "registration") return "basic";
  const group = fieldSet.presentationGroups.find(
    ({ entryFields, eraFields }) =>
      error.section === "entry"
        ? entryFields.includes(error.field)
        : error.field && eraFields.includes(error.field),
  );
  return group?.id ?? (error.section === "eras" ? "time" : "result");
}

export function formatTrialEntrySummary(values: string[]): string {
  return values
    .filter((value) => value.trim())
    .slice(0, 3)
    .join(" • ");
}

export function getTrialEntryFieldGroups(
  fieldSet: ResultCreateFieldSet,
  editing = false,
) {
  const entryGroups: Record<string, ResultCreateFieldSet["entryFields"]> = {};
  const eraGroups: Record<string, ResultCreateFieldSet["eraFields"]> = {};
  for (const group of fieldSet.presentationGroups) {
    const fields = new Set(group.entryFields);
    if (editing) fields.delete("koetyyppi");
    entryGroups[group.id] = fields;
    eraGroups[group.id] = new Set(group.eraFields);
  }
  return { entryGroups, eraGroups };
}
