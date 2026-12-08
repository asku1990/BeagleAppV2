import { prisma } from "@db/core/prisma";
import { DogStatus } from "@prisma/client";

export async function publicDogProfileExistsDb(
  dogId: string,
): Promise<boolean> {
  const dog = await prisma.dog.findUnique({
    where: { id: dogId, status: DogStatus.NORMAL },
    select: { id: true },
  });

  return dog !== null;
}
