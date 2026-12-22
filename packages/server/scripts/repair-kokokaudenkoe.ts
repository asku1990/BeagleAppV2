// Local operator command. Never print raw payloads, registration numbers or URLs.
import { prisma, resolveDatabaseUrl } from "@beagle/db";
import { parseIsoDateOnly } from "@server/trials/internal/iso-date";
import { repairSeasonTrials } from "@server/trials/integrations/koiratietokanta/repair-season-trials";

class UsageError extends Error {}

async function main() {
  const [flag, first, last, ...extra] = process.argv.slice(2);
  const from = parseIsoDateOnly(first);
  const to = parseIsoDateOnly(last);
  if (
    (flag !== "--dry-run" && flag !== "--apply") ||
    !from ||
    !to ||
    from > to ||
    extra.length
  ) {
    throw new UsageError(
      "Usage: repair:kokokaudenkoe (--dry-run|--apply) YYYY-MM-DD YYYY-MM-DD",
    );
  }
  const url = new URL(resolveDatabaseUrl());
  if (
    !process.env.DATABASE_URL ||
    url.href !== new URL(process.env.DATABASE_URL).href ||
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
    url.pathname !== "/beagle_db_v2" ||
    (url.port && url.port !== "5432") ||
    url.search
  ) {
    throw new UsageError("Expected an explicit local beagle_db_v2 database");
  }
  const report = await repairSeasonTrials(
    { from, to },
    flag === "--apply" ? "apply" : "dry-run",
  );
  console.log(JSON.stringify({ from, to, ...report }, null, 2));
  if (report.issues.length) process.exitCode = 1;
}

main()
  .catch((error: unknown) => {
    const code =
      error instanceof Error && "code" in error ? error.code : undefined;
    console.error(
      "Season-long trial repair failed.",
      error instanceof UsageError
        ? error.message
        : (code ?? "Verification or database error."),
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
