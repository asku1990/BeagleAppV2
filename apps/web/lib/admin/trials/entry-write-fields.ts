// Validate and convert the shared score and era fields before either write.
import type {
  AdminTrialEntryWriteData,
  AdminTrialEventEntry,
} from "@beagle/contracts";
import {
  isValidOptionalDecimal,
  isValidOptionalInteger,
  parseDecimal,
  parseInteger,
  parseNullableString,
  type EntryDraft,
  type EraDraft,
  type LisatietoRowDraft,
} from "./entry-edit-dialog-model";
import { hasIncompleteEras } from "./entry-era-numbers";

export type AdminTrialEntryDraft = {
  registrationNo: string;
  entry: EntryDraft;
  eras: EraDraft[];
  lisatiedotRows: LisatietoRowDraft[];
};

export function areAdminTrialEntryDraftsEqual(
  left: AdminTrialEntryDraft,
  right: AdminTrialEntryDraft,
): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function writeText(value: string, stored?: string | null) {
  return value === stored ? stored : parseNullableString(value);
}

const scoreFields = [
  "haku",
  "hauk",
  "yva",
  "hlo",
  "alo",
  "tja",
  "pin",
] as const;
const entryDecimals = [
  "points",
  "ajoajanPisteet",
  ...scoreFields,
  "ansiopisteetYhteensa",
  "tappiopisteetYhteensa",
] as const;
const entryIntegers = ["koiriaLuokassa", "hyvaksytytAjominuutit"] as const;
const eraIntegers = ["hakumin", "ajomin"] as const;

export type TrialEntryValidationError =
  | {
      ok: false;
      section: "additional";
      code: string;
      era: number;
      kind: "integer" | "decimal";
    }
  | { ok: false; section: "entry"; field: keyof EntryDraft }
  | {
      ok: false;
      section: "eras";
      field?: Exclude<keyof EraDraft, "era">;
      era?: number;
    };

export function parseTrialEntryFields(
  draft: AdminTrialEntryDraft,
  stored?: AdminTrialEventEntry,
):
  | { ok: true; fields: Pick<AdminTrialEntryWriteData, "entry" | "eras"> }
  | TrialEntryValidationError {
  const field =
    entryIntegers.find((key) => !isValidOptionalInteger(draft.entry[key])) ??
    entryDecimals.find((key) => !isValidOptionalDecimal(draft.entry[key]));
  if (field) return { ok: false, section: "entry", field };
  const eras = [...draft.eras].sort((a, b) => a.era - b.era);
  const originalNumbers =
    stored?.eras?.map(({ era }) => era).sort((a, b) => a - b) ?? [];
  const preserve = stored && hasIncompleteEras(stored.eras ?? []);
  const validSequence = preserve
    ? eras.length === originalNumbers.length &&
      eras.every(({ era }, index) => era === originalNumbers[index])
    : !hasIncompleteEras(eras);
  if (!validSequence) return { ok: false, section: "eras" };
  for (const era of eras) {
    const invalid =
      eraIntegers.find((key) => !isValidOptionalInteger(era[key])) ??
      scoreFields.find((key) => !isValidOptionalDecimal(era[key]));
    if (invalid) {
      return { ok: false, section: "eras", field: invalid, era: era.era };
    }
  }
  for (const row of draft.lisatiedotRows) {
    const kind = row.inputKind;
    if (kind !== "integer" && kind !== "decimal") continue;
    const valid =
      kind === "integer" ? isValidOptionalInteger : isValidOptionalDecimal;
    for (const { era } of eras) {
      const value = row.eraValues[era] ?? "";
      if (valid(value)) continue;
      // An unchanged historical value must not block unrelated corrections.
      const original = stored?.eras
        ?.find((item) => item.era === era)
        ?.lisatiedot.find(
          (item) => item.koodi === row.koodi && item.osa === row.osa,
        );
      if (value === original?.arvo) continue;
      return {
        ok: false,
        section: "additional",
        code: row.koodi + row.osa,
        era,
        kind,
      };
    }
  }
  const entry = draft.entry;
  return {
    ok: true,
    fields: {
      entry: {
        koemaasto: writeText(entry.koemaasto, stored?.koemaasto),
        koemuoto: writeText(entry.koemuoto, stored?.koemuoto),
        ke: writeText(entry.ke, stored?.ke),
        lk: writeText(entry.lk, stored?.lk),
        award: writeText(entry.award, stored?.award),
        rank: writeText(entry.rank, stored?.rank),
        points: parseDecimal(entry.points),
        koiriaLuokassa: parseInteger(entry.koiriaLuokassa),
        hyvaksytytAjominuutit: parseInteger(entry.hyvaksytytAjominuutit),
        ajoajanPisteet: parseDecimal(entry.ajoajanPisteet),
        haku: parseDecimal(entry.haku),
        hauk: parseDecimal(entry.hauk),
        yva: parseDecimal(entry.yva),
        hlo: parseDecimal(entry.hlo),
        alo: parseDecimal(entry.alo),
        tja: parseDecimal(entry.tja),
        pin: parseDecimal(entry.pin),
        ansiopisteetYhteensa: parseDecimal(entry.ansiopisteetYhteensa),
        tappiopisteetYhteensa: parseDecimal(entry.tappiopisteetYhteensa),
        judge: writeText(entry.judge, stored?.judge),
        huomautus: entry.huomautus || null,
        huomautusTeksti: writeText(
          entry.huomautusTeksti,
          stored?.huomautusTeksti,
        ),
        ylituomariNumeroSnapshot: writeText(
          entry.ylituomariNumeroSnapshot,
          stored?.ylituomariNumeroSnapshot,
        ),
        ryhmatuomariNimi: writeText(
          entry.ryhmatuomariNimi,
          stored?.ryhmatuomariNimi,
        ),
        palkintotuomariNimi: writeText(
          entry.palkintotuomariNimi,
          stored?.palkintotuomariNimi,
        ),
        omistajaSnapshot: writeText(
          entry.omistajaSnapshot,
          stored?.omistajaSnapshot,
        ),
        omistajanKotikuntaSnapshot: writeText(
          entry.omistajanKotikuntaSnapshot,
          stored?.omistajanKotikuntaSnapshot,
        ),
      },
      eras: eras.map((era) => {
        const original = stored?.eras?.find((item) => item.era === era.era);
        return {
          era: era.era,
          alkoi: writeText(era.alkoi, original?.alkoi),
          hakumin: parseInteger(era.hakumin),
          ajomin: parseInteger(era.ajomin),
          haku: parseDecimal(era.haku),
          hauk: parseDecimal(era.hauk),
          yva: parseDecimal(era.yva),
          hlo: parseDecimal(era.hlo),
          alo: parseDecimal(era.alo),
          tja: parseDecimal(era.tja),
          pin: parseDecimal(era.pin),
          huomautusTeksti: writeText(
            era.huomautusTeksti,
            original?.huomautusTeksti,
          ),
        };
      }),
    },
  };
}
