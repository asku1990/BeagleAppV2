// Builds the public dog profile DTO by combining base dog profile data with
// show/trial domain fetches and shared legacy result normalization helpers.
import {
  getBeagleDogProfileDb,
  loadDogPedigreeAncestryDb,
  getBeagleShowsForDogDb,
  getBeagleTrialsForDogDb,
  type BeagleDogProfileDb,
  type BeagleShowDogRowDb,
  type BeagleTrialDogRowDb,
} from "@beagle/db";
import type {
  BeagleDogProfileDto,
  BeagleDogProfileParentDto,
} from "@beagle/contracts";
import { toBusinessDateOnly } from "@server/core/date-only";
import { toErrorLog, withLogContext } from "@server/core/logger";
import type { ServiceResult } from "@server/core/result";
import {
  calculateInbreedingCoefficientPct,
  getInbreedingAncestryLoadDepth,
  parseDogId,
} from "@server/dogs/core";
import { encodeShowId } from "@server/shows/internal/show-id";
import { formatTrialAward } from "@server/trials/core";
import { canRenderTrialDogPdf } from "@server/trials/pdf";

export type DogsServiceLogContext = {
  requestId?: string;
  actorUserId?: string;
};

function toPublicParent(
  parent: BeagleDogProfileDb["sire"],
): BeagleDogProfileParentDto | null {
  if (!parent) {
    return null;
  }

  return { ...parent, status: parent.status ?? "NORMAL" };
}

function mapDogProfileFromDb(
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

type ProfileTimings = NonNullable<
  Parameters<typeof getBeagleDogProfileDb>[1]
> & {
  showHistoryMs?: number;
  trialHistoryMs?: number;
  ancestry?: { queryCount: number; readMs: number };
  coefficientMs?: number;
  mappingMs?: number;
};

async function timeHistoryRead<T>(
  read: () => Promise<T>,
  timings: ProfileTimings,
  field: "showHistoryMs" | "trialHistoryMs",
): Promise<T> {
  const startedAt = performance.now();
  const result = await read();
  timings[field] = Math.round(performance.now() - startedAt);
  return result;
}

async function calculateProfileInbreedingCoefficientPct(
  profile: BeagleDogProfileDb,
  parsedDogId: string,
  timings: ProfileTimings,
): Promise<number | null> {
  if (!profile.sire || !profile.dam) {
    return null;
  }

  const ancestryTimings = { queryCount: 0, readMs: 0 };
  const ancestry = await loadDogPedigreeAncestryDb(
    parsedDogId,
    getInbreedingAncestryLoadDepth(9),
    ancestryTimings,
  );
  timings.ancestry = {
    queryCount: ancestryTimings.queryCount,
    readMs: Math.round(ancestryTimings.readMs),
  };

  const startedAt = performance.now();
  const coefficient = calculateInbreedingCoefficientPct(
    parsedDogId,
    ancestry,
    9,
  );
  timings.coefficientMs = Math.round(performance.now() - startedAt);
  return coefficient;
}

export async function getBeagleDogProfileService(
  dogId: string,
  context?: DogsServiceLogContext,
): Promise<ServiceResult<BeagleDogProfileDto>> {
  const startedAt = Date.now();
  const log = withLogContext({
    layer: "service",
    useCase: "dogs.getBeagleDogProfile",
    ...(context?.requestId ? { requestId: context.requestId } : {}),
    ...(context?.actorUserId ? { actorUserId: context.actorUserId } : {}),
  });
  const parsedDogId = parseDogId(dogId);
  log.info(
    { event: "start", dogId: parsedDogId ?? dogId },
    "dog profile fetch started",
  );

  if (!parsedDogId) {
    log.warn(
      { event: "invalid_dog_id", durationMs: Date.now() - startedAt },
      "dog profile fetch rejected: invalid dogId",
    );
    return {
      status: 400,
      body: { ok: false, error: "Dog ID is required." },
    };
  }

  const timings: ProfileTimings = {};
  try {
    const profile = await getBeagleDogProfileDb(parsedDogId, timings);
    if (!profile) {
      log.info(
        {
          event: "not_found",
          dogId: parsedDogId,
          durationMs: Date.now() - startedAt,
          timings,
        },
        "dog profile not found",
      );
      return {
        status: 404,
        body: { ok: false, error: "Dog profile not found." },
      };
    }

    const [inbreedingCoefficientPct, shows, trials] = await Promise.all([
      calculateProfileInbreedingCoefficientPct(profile, parsedDogId, timings),
      timeHistoryRead(
        () => getBeagleShowsForDogDb(parsedDogId),
        timings,
        "showHistoryMs",
      ),
      timeHistoryRead(
        () => getBeagleTrialsForDogDb(parsedDogId),
        timings,
        "trialHistoryMs",
      ),
    ]);
    const mappingStartedAt = performance.now();
    const data = mapDogProfileFromDb(
      profile,
      shows,
      trials,
      inbreedingCoefficientPct,
    );
    timings.mappingMs = Math.round(performance.now() - mappingStartedAt);
    log.info(
      {
        event: "success",
        dogId: parsedDogId,
        durationMs: Date.now() - startedAt,
        timings,
      },
      "dog profile fetch succeeded",
    );
    return {
      status: 200,
      body: { ok: true, data },
    };
  } catch (error) {
    log.error(
      {
        event: "exception",
        dogId: parsedDogId,
        durationMs: Date.now() - startedAt,
        ...toErrorLog(error),
      },
      "dog profile fetch failed",
    );
    return {
      status: 500,
      body: { ok: false, error: "Failed to load dog profile." },
    };
  }
}
