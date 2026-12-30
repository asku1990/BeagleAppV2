import {
  type KoiratietokantaAjokUpsertRequest,
  type KoiratietokantaAjokValidationIssue,
  type KoiratietokantaAjokWarning,
} from "@beagle/contracts";
import {
  buildTrialEntryIdentity,
  type KoiratietokantaAjokEntryDbInput,
  type KoiratietokantaAjokEraDbInput,
  type KoiratietokantaAjokEventDbInput,
  TrialEntryHuomautus,
  TrialEntryKoetyyppi,
} from "@beagle/db";
import {
  isValidRegistrationNo,
  normalizeRegistrationNo,
} from "@server/dogs/core";
import { buildSeasonTrialIdentity } from "@server/trials/core";
import { mapKoiratietokantaAjokEraWrites } from "./map-ajok-era-writes";
import { mapAjokResultFields } from "./map-ajok-result-fields";
import {
  isRecord,
  normalizeText,
  parseBooleanFlag,
  parseInteger,
  parseKoepvm,
} from "./parse-ajok-payload";
import { mapKoiratietokantaAjokLisatiedot } from "./map-ajok-lisatiedot";

type MappedEvent<T = KoiratietokantaAjokEventDbInput> =
  T extends KoiratietokantaAjokEventDbInput
    ? Omit<T, "trialRuleWindowId">
    : never;

type MapperResult =
  | {
      ok: true;
      event: MappedEvent;
      entry: KoiratietokantaAjokEntryDbInput;
      eras: KoiratietokantaAjokEraDbInput[];
      lisatiedot: ReturnType<typeof mapKoiratietokantaAjokLisatiedot>;
      warnings: KoiratietokantaAjokWarning[];
    }
  | {
      ok: false;
      issues: KoiratietokantaAjokValidationIssue[];
    };

function joinUniqueText(values: Array<string | null>): string | null {
  const seen = new Set<string>();
  const parts: string[] = [];

  for (const value of values) {
    if (!value || seen.has(value)) {
      continue;
    }
    seen.add(value);
    parts.push(value);
  }

  return parts.length > 0 ? parts.join(" ") : null;
}

// Maps one raw yksi_tulos-style payload into the canonical AJOK event/entry
// write model while preserving optional parse issues as warnings.
export function mapKoiratietokantaAjokPayload(
  payload: KoiratietokantaAjokUpsertRequest,
): MapperResult {
  if (!isRecord(payload)) {
    return {
      ok: false,
      issues: [
        {
          field: "$",
          code: "INVALID",
          message: "Payload must be a JSON object.",
        },
      ],
    };
  }

  const issues: KoiratietokantaAjokValidationIssue[] = [];
  const warnings: KoiratietokantaAjokWarning[] = [];
  const koekaudenkoe = parseBooleanFlag(payload.koekaudenkoe);
  const sklKoeId = parseInteger(payload.SKLid);
  if (sklKoeId === null) {
    issues.push({
      field: "SKLid",
      code: payload.SKLid == null ? "REQUIRED" : "INVALID",
      message: "SKLid is required and must be an integer.",
    });
  } else if (koekaudenkoe === true && (sklKoeId < 1 || sklKoeId > 2147483647)) {
    issues.push({
      field: "SKLid",
      code: "INVALID",
      message:
        "SKLid must be between 1 and 2147483647 for a season-long trial.",
    });
  }

  const registrationNo = normalizeRegistrationNo(
    normalizeText(payload.REKISTERINUMERO),
  );
  if (!registrationNo || !isValidRegistrationNo(registrationNo)) {
    issues.push({
      field: "REKISTERINUMERO",
      code: registrationNo ? "INVALID" : "REQUIRED",
      message: "REKISTERINUMERO is required and must be valid.",
    });
  }

  const koepaiva = parseKoepvm(payload.Koepvm);
  if (!koepaiva) {
    issues.push({
      field: "Koepvm",
      code: payload.Koepvm == null ? "REQUIRED" : "INVALID",
      message: "Koepvm is required and must be a valid date.",
    });
  }

  const koekunta = normalizeText(payload.KOEPAIKKA);
  if (!koekunta) {
    issues.push({
      field: "KOEPAIKKA",
      code: payload.KOEPAIKKA == null ? "REQUIRED" : "INVALID",
      message: "KOEPAIKKA is required.",
    });
  }

  if (
    issues.length > 0 ||
    sklKoeId === null ||
    !registrationNo ||
    !koepaiva ||
    !koekunta
  ) {
    return { ok: false, issues };
  }

  const ylituomariNimi = normalizeText(payload.yt);
  const ylituomariNumero = normalizeText(payload.ytnro);
  const lisatiedot = mapKoiratietokantaAjokLisatiedot(payload);
  const pitkakoe = parseBooleanFlag(payload.pitkakoe);
  const luopui = parseBooleanFlag(payload.luopui);
  const suljettu = parseBooleanFlag(payload.suljettu);
  const keskeytetty = parseBooleanFlag(payload.keskeytti);

  if (koekaudenkoe === true && pitkakoe === true) {
    return {
      ok: false,
      issues: [
        {
          field: "koekaudenkoe",
          code: "INVALID",
          message:
            "koekaudenkoe and pitkakoe cannot both be true for the same entry.",
        },
      ],
    };
  }

  const activeHuomautusFlags = [
    { field: "luopui", value: luopui },
    { field: "suljettu", value: suljettu },
    { field: "keskeytti", value: keskeytetty },
  ].filter((flag) => flag.value === true);

  if (activeHuomautusFlags.length > 1) {
    return {
      ok: false,
      issues: [
        {
          field: activeHuomautusFlags.map((flag) => flag.field).join(","),
          code: "INVALID",
          message:
            "luopui, suljettu and keskeytti are mutually exclusive for the same entry.",
        },
      ],
    };
  }

  const koetyyppi =
    koekaudenkoe === true
      ? TrialEntryKoetyyppi.KOKOKAUDENKOE
      : pitkakoe === true
        ? TrialEntryKoetyyppi.PITKAKOE
        : TrialEntryKoetyyppi.NORMAL;
  const huomautus =
    luopui === true
      ? TrialEntryHuomautus.LUOPUI
      : suljettu === true
        ? TrialEntryHuomautus.SULJETTU
        : keskeytetty === true
          ? TrialEntryHuomautus.KESKEYTETTY
          : null;
  const huomautusTeksti = joinUniqueText([
    normalizeText(payload.HUOMAUTUS),
    normalizeText(payload.VIITE),
  ]);
  const kokoKaudenKoeAvain =
    koetyyppi === TrialEntryKoetyyppi.KOKOKAUDENKOE
      ? buildSeasonTrialIdentity(registrationNo, koepaiva)
      : null;
  const entry: KoiratietokantaAjokEntryDbInput = {
    rekisterinumeroSnapshot: registrationNo,
    yksilointiAvain:
      kokoKaudenKoeAvain ?? buildTrialEntryIdentity(sklKoeId, registrationNo),
    raakadataJson: JSON.stringify(payload),
    ...mapAjokResultFields(payload, warnings),
    koetyyppi,
    keli: normalizeText(payload.KELI),
    huomautus,
    huomautusTeksti,
    tuom1: ylituomariNimi,
    ylituomariNumeroSnapshot: ylituomariNumero,
    ryhmatuomariNimi: normalizeText(payload.palkintotuomari1),
    palkintotuomariNimi: normalizeText(payload.palkintotuomari2),
  };

  return {
    ok: true,
    warnings,
    lisatiedot,
    eras: mapKoiratietokantaAjokEraWrites(entry, lisatiedot),
    event: {
      ...(kokoKaudenKoeAvain === null
        ? { sklKoeId, kokoKaudenKoeAvain: null, kokoKaudenKoeSklId: null }
        : { sklKoeId: null, kokoKaudenKoeAvain, kokoKaudenKoeSklId: sklKoeId }),
      koepaiva,
      koekunta,
      jarjestaja: normalizeText(payload.JARJESTAJA),
      kennelpiiri: normalizeText(payload.KENNELPIIRI),
      kennelpiirinro:
        normalizeText(payload.KENNELPIIRINRO) ??
        normalizeText(payload.SKLkennelpiiri),
      ylituomariNimi,
      ylituomariNumero,
      ytKertomus: normalizeText(payload.YTkertomus),
    },
    entry,
  };
}
