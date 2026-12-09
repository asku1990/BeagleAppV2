// Fetches the public dog's identity, titles, and display pedigree.
import { prisma } from "@db/core/prisma";
import { DogStatus } from "@prisma/client";

export async function getDogProfileBaseRow(dogId: string) {
  return prisma.dog.findFirst({
    where: { id: dogId, status: DogStatus.NORMAL },
    include: {
      registrations: true,
      sire: {
        include: {
          registrations: true,
          sire: {
            include: {
              registrations: true,
              sire: { include: { registrations: true } },
              dam: { include: { registrations: true } },
            },
          },
          dam: {
            include: {
              registrations: true,
              sire: { include: { registrations: true } },
              dam: { include: { registrations: true } },
            },
          },
        },
      },
      dam: {
        include: {
          registrations: true,
          sire: {
            include: {
              registrations: true,
              sire: { include: { registrations: true } },
              dam: { include: { registrations: true } },
            },
          },
          dam: {
            include: {
              registrations: true,
              sire: { include: { registrations: true } },
              dam: { include: { registrations: true } },
            },
          },
        },
      },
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
}

export type DogProfileBaseRow = NonNullable<
  Awaited<ReturnType<typeof getDogProfileBaseRow>>
>;
