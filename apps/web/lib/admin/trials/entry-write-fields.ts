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

export function parseTrialEntryFields(
  draft: AdminTrialEntryDraft,
  stored?: AdminTrialEventEntry,
):
  | { ok: true; fields: Pick<AdminTrialEntryWriteData, "entry" | "eras"> }
  | { ok: false; section: "entry" | "eras" } {
  const integerValues = [
    draft.entry.koiriaLuokassa,
    draft.entry.hyvaksytytAjominuutit,
  ];
  const decimalValues = [
    draft.entry.points,
    draft.entry.ajoajanPisteet,
    draft.entry.haku,
    draft.entry.hauk,
    draft.entry.yva,
    draft.entry.hlo,
    draft.entry.alo,
    draft.entry.tja,
    draft.entry.pin,
    draft.entry.ansiopisteetYhteensa,
    draft.entry.tappiopisteetYhteensa,
  ];
  if (
    integerValues.some((value) => !isValidOptionalInteger(value)) ||
    decimalValues.some((value) => !isValidOptionalDecimal(value))
  ) {
    return { ok: false, section: "entry" };
  }
  const eras = [...draft.eras].sort((a, b) => a.era - b.era);
  if (
    !eras.length ||
    eras.some(
      (era, index) =>
        era.era !== index + 1 ||
        !isValidOptionalInteger(era.hakumin) ||
        !isValidOptionalInteger(era.ajomin) ||
        [era.haku, era.hauk, era.yva, era.hlo, era.alo, era.tja, era.pin].some(
          (value) => !isValidOptionalDecimal(value),
        ),
    )
  ) {
    return { ok: false, section: "eras" };
  }
  const entry = draft.entry;
  return {
    ok: true,
    fields: {
      entry: {
        koemaasto: writeText(entry.koemaasto, stored?.koemaasto),
        koemuoto: writeText(entry.koemuoto, stored?.koemuoto),
        koetyyppi: entry.koetyyppi,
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
