// Loads the base dog profile record from Prisma and assembles
// pedigree plus grouped offspring data for service-level mapping.
import {
  profileBaseDbTimingsEnabled,
  withProfileBaseDbTimings,
  type ProfileBaseDbTimings,
  type ProfileDbIoTimings,
} from "@db/core/profile-base-db-timings";
import {
  buildLitters,
  buildOffspringSummary,
} from "./internal/offspring-litters";
import { getDogProfileBaseRow } from "./internal/profile-base-query";
import { getProfileOffspring } from "./internal/profile-offspring-query";
import { buildProfilePedigree } from "./internal/profile-pedigree";
import {
  buildSiblings,
  buildSiblingsSummary,
  createSiblingProfileContext,
} from "./internal/profile-siblings";
import { getSiblingCandidates } from "./internal/profile-siblings-query";
import {
  getPrimaryRegistrationNo,
  mapParent,
  toSexCode,
} from "./internal/profile-mappers";
import type { BeagleDogProfileDb } from "./internal/profile-types";
export type {
  BeagleDogProfileDb,
  BeagleDogProfileLitterDb,
  BeagleDogProfileOffspringRowDb,
  BeagleDogProfileOffspringSummaryDb,
  BeagleDogProfileParentDb,
  BeagleDogProfilePedigreeCardDb,
  BeagleDogProfilePedigreeGenerationDb,
  BeagleDogProfileSiblingRowDb,
  BeagleDogProfileSiblingsSummaryDb,
  BeagleDogProfileSexDb,
  BeagleDogProfileTitleDb,
} from "./internal/profile-types";

async function readProfileBase(dogId: string) {
  const dog = await withProfileBaseDbTimings("identityAndPedigree", () =>
    getDogProfileBaseRow(dogId),
  );
  if (!dog) return null;

  const offspring = await getProfileOffspring(dog.id);
  return { dog, offspring };
}

function createDbIoTimings(): ProfileDbIoTimings {
  return {
    queryMs: [],
    reusedConnectionAcquireMs: [],
    newConnectionAcquireMs: [],
  };
}

export async function getBeagleDogProfileDb(
  dogId: string,
  timings?: {
    baseReadMs?: number;
    baseReadDb?: ProfileBaseDbTimings & { queryCount: number };
    siblingReadMs?: number;
    siblingReadDb?: ProfileDbIoTimings & { queryCount: number };
  },
): Promise<BeagleDogProfileDb | null> {
  const baseReadStartedAt = performance.now();
  const baseReadDb: ProfileBaseDbTimings | undefined =
    timings && profileBaseDbTimingsEnabled
      ? { ...createDbIoTimings(), phases: {} }
      : undefined;
  const base = await withProfileBaseDbTimings(baseReadDb, () =>
    readProfileBase(dogId),
  );
  if (timings) {
    timings.baseReadMs = Math.round(performance.now() - baseReadStartedAt);
    if (baseReadDb) {
      timings.baseReadDb = {
        ...baseReadDb,
        queryCount: baseReadDb.queryMs.length,
      };
    }
  }

  if (!base) {
    return null;
  }

  const { dog, offspring } = base;
  const pedigree = buildProfilePedigree(dog);

  const sex = toSexCode(dog.sex);
  const litters = buildLitters(
    dog.id,
    sex,
    offspring.whelpedPuppies,
    offspring.siredPuppies,
  );
  const siblingContext = createSiblingProfileContext({
    id: dog.id,
    birthDate: dog.birthDate,
    sire: dog.sire,
    dam: dog.dam,
  });
  const siblingReadDb =
    baseReadDb && siblingContext ? createDbIoTimings() : undefined;
  const siblingReadStartedAt = performance.now();
  const siblingCandidates = siblingContext
    ? await withProfileBaseDbTimings(siblingReadDb, () =>
        getSiblingCandidates(siblingContext),
      )
    : [];
  if (timings && siblingContext) {
    timings.siblingReadMs = Math.round(
      performance.now() - siblingReadStartedAt,
    );
    if (siblingReadDb) {
      timings.siblingReadDb = {
        ...siblingReadDb,
        queryCount: siblingReadDb.queryMs.length,
      };
    }
  }
  const siblings = buildSiblings(siblingCandidates);

  return {
    id: dog.id,
    name: dog.name,
    title: null,
    registrationNo: getPrimaryRegistrationNo(dog.registrations),
    registrationNos: dog.registrations.map(
      (registration) => registration.registrationNo,
    ),
    birthDate: dog.birthDate,
    sex,
    color: dog.color,
    ekNo: dog.ekNo,
    sire: mapParent(dog.sire),
    dam: mapParent(dog.dam),
    pedigree,
    offspringSummary: buildOffspringSummary(litters),
    litters,
    siblingsSummary: buildSiblingsSummary(siblings),
    siblings,
    titles: (dog.titles ?? []).map((title) => ({
      awardedOn: title.awardedOn,
      titleCode: title.titleCode,
      titleName: title.titleName,
    })),
  };
}
