import { prisma } from "@db/core/prisma";

export type AdminDogKennelRowDb = { id: string; name: string };

export async function listAdminDogKennelsDb(): Promise<AdminDogKennelRowDb[]> {
  return prisma.breeder.findMany({
    select: { id: true, name: true },
  });
}
