// Operator command. Never print raw payloads, registration numbers or URLs.
import { prisma } from "@beagle/db";
import { repairSeasonTrials } from "@server/trials/integrations/koiratietokanta/repair-season-trials";
import {
  parseKokokaudenkoeCommand,
  UsageError,
} from "./internal/parse-kokokaudenkoe-command";

async function main() {
  const { from, to, mode, staging } = parseKokokaudenkoeCommand(
    process.argv.slice(2),
    process.env,
  );
  const report = await repairSeasonTrials({ from, to }, mode).catch(() => {
    // The use case has already logged the failure.
    process.exitCode = 1;
  });
  if (!report) return;
  console.log(
    JSON.stringify(
      { target: staging ? "staging" : "local", from, to, ...report },
      null,
      2,
    ),
  );
  if (report.issues.length) process.exitCode = 1;
}

main()
  .catch((error: unknown) => {
    console.error(
      "Season-long trial repair failed.",
      error instanceof UsageError ? error.message : "Unexpected command error.",
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
