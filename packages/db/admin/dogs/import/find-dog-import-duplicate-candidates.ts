import { prisma } from "@db/core/prisma";
import { Prisma } from "@prisma/client";
import type { DogImportDuplicateCandidateDb } from "./types";

type CandidateRegistrationRow = {
  id: string;
  name: string;
  sex: DogImportDuplicateCandidateDb["sex"];
  birthDate: Date | null;
  registrationNo: string | null;
};

const normalizeName = (value: string) =>
  value.trim().toLocaleUpperCase("fi-FI");
// Match JavaScript trim(); PostgreSQL btrim() defaults to ordinary spaces only.
const trimCharacters =
  "\u0009\u000a\u000b\u000c\u000d\u0020\u00a0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200a\u2028\u2029\u202f\u205f\u3000\ufeff";

/** Loads name-matched dogs and all their registrations for import review only. */
export async function findDogImportDuplicateCandidatesDb(
  names: readonly string[],
  db: Prisma.TransactionClient = prisma,
): Promise<DogImportDuplicateCandidateDb[]> {
  const wantedNames = [
    ...new Set(names.map(normalizeName).filter(Boolean)),
  ].sort();
  if (wantedNames.length === 0) return [];

  const rows = await db.$queryRaw<CandidateRegistrationRow[]>(Prisma.sql`
    SELECT dog."id", dog."name", dog."sex"::text AS "sex",
           dog."birthDate" AS "birthDate",
           registration."registrationNo" AS "registrationNo"
    FROM "Dog" AS dog
    LEFT JOIN "DogRegistration" AS registration ON registration."dogId" = dog."id"
    WHERE upper(btrim(dog."name", ${trimCharacters}))
      = ANY(${wantedNames}::text[])
    ORDER BY dog."id", registration."registrationNo"
  `);

  const candidates = new Map<string, DogImportDuplicateCandidateDb>();
  for (const row of rows) {
    let candidate = candidates.get(row.id);
    if (!candidate) {
      candidate = {
        id: row.id,
        name: row.name,
        sex: row.sex,
        birthDate: row.birthDate,
        registrationNos: [],
      };
      candidates.set(row.id, candidate);
    }
    if (row.registrationNo) candidate.registrationNos.push(row.registrationNo);
  }
  return [...candidates.values()];
}
