import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import {
  ProfileTimedPrismaPg,
  profileBaseDbTimingsEnabled,
} from "./profile-base-db-timings";
import { resolveDatabaseUrl } from "./resolve-database-url";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const configuredDatabaseUrl = resolveDatabaseUrl();
const Adapter = profileBaseDbTimingsEnabled ? ProfileTimedPrismaPg : PrismaPg;
const adapter = new Adapter({ connectionString: configuredDatabaseUrl });

export const prisma = globalForPrisma.prisma ?? new PrismaClient({ adapter });
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
