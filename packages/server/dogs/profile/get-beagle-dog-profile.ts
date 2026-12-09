// Loads and times the base profile, result histories, and inbreeding calculation.
import {
  getBeagleDogProfileDb,
  loadDogPedigreeAncestryDb,
  getBeagleShowsForDogDb,
  getBeagleTrialsForDogDb,
  type BeagleDogProfileDb,
} from "@beagle/db";
import type { BeagleDogProfileDto } from "@beagle/contracts";
import { toErrorLog, withLogContext } from "@server/core/logger";
import type { ServiceResult } from "@server/core/result";
import {
  calculateInbreedingCoefficientPct,
  getInbreedingAncestryLoadDepth,
  parseDogId,
} from "@server/dogs/core";
import { mapDogProfileFromDb } from "./internal/map-dog-profile-from-db";

export type DogsServiceLogContext = {
  requestId?: string;
  actorUserId?: string;
};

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
