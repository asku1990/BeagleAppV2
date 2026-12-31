// Validate the operator's target before the repair can lock or write any rows.
import { resolveDatabaseUrl } from "@beagle/db";
import { parseIsoDateOnly } from "@server/trials/internal/iso-date";

export class UsageError extends Error {}

const loopback = new Set(["127.0.0.1", "localhost", "[::1]"]);

function isStagingTarget(url: URL, expected: string | undefined) {
  const host = url.hostname.toLowerCase();
  const params = url.searchParams;
  const tls = params.getAll("sslmode");
  const binding = params.getAll("channel_binding");
  return (
    expected === `${host}:${url.port || "5432"}${url.pathname}` &&
    /^[a-z0-9.-]+\.[a-z]+$/.test(host) &&
    !host.endsWith(".localhost") &&
    !host.endsWith(".postgres.database.azure.com") &&
    /^\/[a-zA-Z0-9_-]+$/.test(url.pathname) &&
    !/(^|[._/-])prod(uction)?([._/-]|$)/i.test(host + url.pathname) &&
    // pg accepts routing overrides in the query string. Allow only TLS options.
    [...params.keys()].every(
      (key) => key === "sslmode" || key === "channel_binding",
    ) &&
    tls.length === 1 &&
    ["require", "verify-ca", "verify-full"].includes(tls[0]) &&
    (binding.length === 0 || (binding.length === 1 && binding[0] === "require"))
  );
}

export function parseKokokaudenkoeCommand(
  args: string[],
  env: NodeJS.ProcessEnv,
) {
  const staging = args[0] === "--staging";
  const [flag, first, last, ...extra] = staging ? args.slice(1) : args;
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
      "Usage: repair:kokokaudenkoe [--staging] (--dry-run|--apply) YYYY-MM-DD YYYY-MM-DD",
    );
  }

  const raw = env.DATABASE_URL;
  if (
    !raw ||
    env.VERCEL_ENV === "production" ||
    env.CONFIRM_PROD ||
    raw !== resolveDatabaseUrl(env, "runtime") ||
    raw !== resolveDatabaseUrl(env, "migration")
  ) {
    throw new UsageError("Expected one explicit non-production DATABASE_URL");
  }
  const url = new URL(raw);
  if (!["postgres:", "postgresql:"].includes(url.protocol) || url.hash) {
    throw new UsageError("Expected a PostgreSQL target");
  }
  // pg inherits PGPORT when the URL omits the port we validate as 5432.
  if (!url.port && env.PGPORT && env.PGPORT !== "5432") {
    throw new UsageError("Set the port in DATABASE_URL or unset PGPORT");
  }
  if (staging) {
    if (!isStagingTarget(url, env.KOKOKAUDENKOE_STAGING_TARGET)) {
      throw new UsageError("Expected the configured staging database with TLS");
    }
    if (flag === "--apply" && env.CONFIRM_KOKOKAUDENKOE_STAGING !== "YES") {
      throw new UsageError(
        "Staging apply requires CONFIRM_KOKOKAUDENKOE_STAGING=YES",
      );
    }
  } else if (
    !loopback.has(url.hostname) ||
    url.pathname !== "/beagle_db_v2" ||
    (url.port && url.port !== "5432") ||
    url.search
  ) {
    throw new UsageError("Expected an explicit local beagle_db_v2 database");
  }
  return {
    from,
    to,
    mode: flag === "--apply" ? "apply" : "dry-run",
    staging,
  } as const;
}
