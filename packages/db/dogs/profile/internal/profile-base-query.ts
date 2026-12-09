// Fetches the public dog's identity, titles, and display pedigree.
import { prisma } from "@db/core/prisma";
import { DogStatus } from "@prisma/client";
import { getProfilePedigreeParents } from "./profile-pedigree-query";

export async function getDogProfileBaseRow(dogId: string) {
  const dog = await prisma.dog.findFirst({
    where: { id: dogId, status: DogStatus.NORMAL },
    include: {
      registrations: true,
      titles: {
        select: {
          awardedOn: true,
          titleCode: true,
          titleName: true,
          sortOrder: true,
          createdAt: true,
          id: true,
        },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      },
      color: {
        select: {
          code: true,
          nameFi: true,
          nameSv: true,
          nameEn: true,
          status: true,
        },
      },
    },
  });
  if (!dog) return null;

  const parents = await getProfilePedigreeParents(dog.sireId, dog.damId);
  return { ...dog, ...parents };
}

export type DogProfileBaseRow = NonNullable<
  Awaited<ReturnType<typeof getDogProfileBaseRow>>
>;
