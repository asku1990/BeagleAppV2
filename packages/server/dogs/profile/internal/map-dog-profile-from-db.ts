// Maps the profile, show, and trial rows to the public dog profile DTO.
import type {
  BeagleDogProfileDto,
  BeagleDogProfileParentDto,
} from "@beagle/contracts";
import type {
  BeagleDogProfileDb,
  BeagleShowDogRowDb,
  BeagleTrialDogRowDb,
} from "@beagle/db";
import { toBusinessDateOnly } from "@server/core/date-only";
import { encodeShowId } from "@server/shows/internal/show-id";
import { formatTrialAward } from "@server/trials/core";
import { canRenderTrialDogPdf } from "@server/trials/pdf";

function toPublicParent(
  parent: BeagleDogProfileDb["sire"],
): BeagleDogProfileParentDto | null {
  if (!parent) {
    return null;
  }

  return { ...parent, status: parent.status ?? "NORMAL" };
}

export function mapDogProfileFromDb(
  profile: BeagleDogProfileDb,
  shows: BeagleShowDogRowDb[],
  trials: BeagleTrialDogRowDb[],
  inbreedingCoefficientPct: number | null,
): BeagleDogProfileDto {
  return {
    id: profile.id,
    name: profile.name,
    title: profile.title,
    registrationNo: profile.registrationNo,
    registrationNos: profile.registrationNos,
    birthDate: profile.birthDate ? toBusinessDateOnly(profile.birthDate) : null,
    sex: profile.sex,
    color: profile.color,
    ekNo: profile.ekNo,
    inbreedingCoefficientPct,
    sire: toPublicParent(profile.sire),
    dam: toPublicParent(profile.dam),
    pedigree: profile.pedigree.map((generation) => ({
      ...generation,
      cards: generation.cards.map((card) => ({
        ...card,
        sire: toPublicParent(card.sire),
        dam: toPublicParent(card.dam),
      })),
    })),
    offspringSummary: profile.offspringSummary,
    litters: profile.litters.map((litter) => ({
      id: litter.id,
      birthDate: litter.birthDate ? toBusinessDateOnly(litter.birthDate) : null,
      otherParent: toPublicParent(litter.otherParent),
      puppyCount: litter.puppyCount,
      puppies: litter.puppies,
    })),
    siblingsSummary: profile.siblingsSummary,
    siblings: profile.siblings,
    titles: (profile.titles ?? []).map((title) => ({
      awardedOn: title.awardedOn ? toBusinessDateOnly(title.awardedOn) : null,
      titleCode: title.titleCode,
      titleName: title.titleName,
    })),
    shows: shows.map((show) => {
      const showDate = toBusinessDateOnly(show.date);
      return {
        id: show.id,
        showId: encodeShowId(showDate, show.place, show.eventKey),
        eventCity: show.eventCity,
        place: show.place,
        date: showDate,
        showType: show.showType,
        classCode: show.classCode,
        qualityGrade: show.qualityGrade,
        classPlacement: show.classPlacement,
        pupn: show.pupn,
        awards: show.awards,
        critiqueText: show.critiqueText,
        judge: show.judge,
        heightCm: show.heightCm,
      };
    }),
    trials: trials.map((trial) => ({
      id: trial.id,
      trialEntryId: trial.id,
      trialId: trial.trialEventId,
      trialRuleWindowId: trial.trialRuleWindowId,
      hasDogTrialPdf: canRenderTrialDogPdf(trial.trialRuleWindowId),
      place: trial.place,
      date: toBusinessDateOnly(trial.date),
      weather: trial.weather,
      koetyyppi: trial.koetyyppi,
      koiriaLuokassa: trial.koiriaLuokassa,
      rank: trial.rank,
      points: trial.points,
      award: formatTrialAward(trial.award, trial.classCode, trial.huomautus),
      judge: trial.judge,
      haku: trial.haku,
      hauk: trial.hauk,
      yva: trial.yva,
      hlo: trial.hlo,
      alo: trial.alo,
      tja: trial.tja,
      pin: trial.pin,
    })),
  };
}
