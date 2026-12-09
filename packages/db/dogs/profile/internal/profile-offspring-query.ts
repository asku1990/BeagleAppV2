// Loads both generations of public offspring in batches for profile litter grouping.
import { prisma } from "@db/core/prisma";
import { withProfileBaseDbTimings } from "@db/core/profile-base-db-timings";
import { DogStatus } from "@prisma/client";
import type {
  OffspringDogNode,
  OffspringLitterRelationNode,
} from "./profile-types";

type OffspringByParentRole<T> = {
  whelpedPuppies: T[];
  siredPuppies: T[];
};

function emptyOffspring<T>(): OffspringByParentRole<T> {
  return { whelpedPuppies: [], siredPuppies: [] };
}

const registrationSelect = { registrationNo: true, createdAt: true } as const;
const offspringLinkSelect = {
  id: true,
  birthDate: true,
  sireId: true,
  damId: true,
} as const;

export async function getProfileOffspring(dogId: string) {
  const offspring = emptyOffspring<OffspringDogNode>();
  const directOffspringWhere = {
    status: DogStatus.NORMAL,
    OR: [{ damId: dogId }, { sireId: dogId }],
  };
  const offspringProbe = await withProfileBaseDbTimings("offspringProbe", () =>
    prisma.dog.findMany({
      where: directOffspringWhere,
      select: { id: true },
      take: 1,
    }),
  );
  if (offspringProbe.length === 0) return offspring;

  // An import can replace puppies between the probe and the detail read.
  const puppies = await withProfileBaseDbTimings("puppyDetails", () =>
    prisma.dog.findMany({
      where: directOffspringWhere,
      select: {
        ...offspringLinkSelect,
        name: true,
        sex: true,
        ekNo: true,
        color: true,
        registrations: { select: registrationSelect },
        _count: { select: { showEntries: true, trialEntries: true } },
      },
    }),
  );
  if (puppies.length === 0) return offspring;

  const puppyIds = puppies.map(({ id }) => id);
  const grandchildren = await withProfileBaseDbTimings("grandchildren", () =>
    prisma.dog.findMany({
      where: {
        status: DogStatus.NORMAL,
        OR: [{ damId: { in: puppyIds } }, { sireId: { in: puppyIds } }],
      },
      select: offspringLinkSelect,
    }),
  );

  const puppyRows = puppies.map((puppy) => ({
    ...puppy,
    ...emptyOffspring<OffspringLitterRelationNode>(),
  }));
  const parents = new Set<string>();
  const byPuppy = new Map(puppyRows.map((puppy) => [puppy.id, puppy]));
  for (const { damId, sireId } of puppies) {
    if (damId === dogId && sireId !== null) parents.add(sireId);
    if (sireId === dogId && damId !== null) parents.add(damId);
  }
  for (const { damId, sireId } of grandchildren) {
    if (damId !== null && byPuppy.has(damId) && sireId !== null) {
      parents.add(sireId);
    }
    if (sireId !== null && byPuppy.has(sireId) && damId !== null) {
      parents.add(damId);
    }
  }

  // Co-parents may be reference-only even when the offspring are public.
  const parentRows = parents.size
    ? await withProfileBaseDbTimings("coParents", () =>
        prisma.dog.findMany({
          where: { id: { in: [...parents] } },
          select: {
            id: true,
            name: true,
            status: true,
            ekNo: true,
            registrations: { select: registrationSelect },
          },
        }),
      )
    : [];
  const parentsById = new Map(parentRows.map((parent) => [parent.id, parent]));
  const getParent = (id: string | null) =>
    id === null ? null : (parentsById.get(id) ?? null);

  for (const { id, birthDate, sireId, damId } of grandchildren) {
    const row = {
      id,
      birthDate,
      sire: getParent(sireId),
      dam: getParent(damId),
    };
    if (damId !== null) byPuppy.get(damId)?.whelpedPuppies.push(row);
    if (sireId !== null) byPuppy.get(sireId)?.siredPuppies.push(row);
  }

  for (const { damId, sireId, ...puppy } of puppyRows) {
    const row: OffspringDogNode = {
      ...puppy,
      sire: getParent(sireId),
      dam: getParent(damId),
    };
    if (damId === dogId) offspring.whelpedPuppies.push(row);
    if (sireId === dogId) offspring.siredPuppies.push(row);
  }

  return offspring;
}
