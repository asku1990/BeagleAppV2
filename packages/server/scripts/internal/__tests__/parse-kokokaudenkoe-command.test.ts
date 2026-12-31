import { describe, expect, it } from "vitest";
import {
  parseKokokaudenkoeCommand,
  UsageError,
} from "../parse-kokokaudenkoe-command";

const dates = ["2026-09-01", "2026-12-22"];
const local = { DATABASE_URL: "postgresql://127.0.0.1:5432/beagle_db_v2" };
const staging = {
  DATABASE_URL: "postgresql://user:pass@db.example.org/beagle?sslmode=require",
  KOKOKAUDENKOE_STAGING_TARGET: "db.example.org:5432/beagle",
};
const dryRun = ["--staging", "--dry-run", ...dates];
const apply = ["--staging", "--apply", ...dates];

describe("KOKOKAUDENKOE repair command", () => {
  it("keeps local commands local and requires explicit staging selection", () => {
    expect(parseKokokaudenkoeCommand(["--apply", ...dates], local)).toEqual({
      from: dates[0],
      to: dates[1],
      mode: "apply",
      staging: false,
    });
    expect(() =>
      parseKokokaudenkoeCommand(["--dry-run", ...dates], staging),
    ).toThrow(UsageError);
    expect(() => parseKokokaudenkoeCommand(dryRun, local)).toThrow(UsageError);
    expect(() =>
      parseKokokaudenkoeCommand(["--dry-run", ...dates], {}),
    ).toThrow(UsageError);
    expect(() =>
      parseKokokaudenkoeCommand(["--dry-run", ...dates], {
        DATABASE_URL: `${local.DATABASE_URL}?host=other.example.org`,
      }),
    ).toThrow(UsageError);
  });

  it("rejects an inherited non-default port for local and staging targets", () => {
    expect(() =>
      parseKokokaudenkoeCommand(["--apply", ...dates], {
        DATABASE_URL: "postgresql://127.0.0.1/beagle_db_v2",
        PGPORT: "5433",
      }),
    ).toThrow(/PGPORT/);
    expect(() =>
      parseKokokaudenkoeCommand(dryRun, { ...staging, PGPORT: "5433" }),
    ).toThrow(/PGPORT/);
  });

  it("accepts the default port and respects an explicit URL port", () => {
    expect(
      parseKokokaudenkoeCommand(dryRun, { ...staging, PGPORT: "5432" }).mode,
    ).toBe("dry-run");
    expect(
      parseKokokaudenkoeCommand(["--dry-run", ...dates], {
        ...local,
        PGPORT: "5433",
      }).mode,
    ).toBe("dry-run");
  });

  it("requires a separate confirmation for staging writes", () => {
    expect(parseKokokaudenkoeCommand(dryRun, staging)).toMatchObject({
      staging: true,
      mode: "dry-run",
    });
    expect(() => parseKokokaudenkoeCommand(apply, staging)).toThrow(
      /CONFIRM_KOKOKAUDENKOE_STAGING/,
    );
    expect(
      parseKokokaudenkoeCommand(apply, {
        ...staging,
        DATABASE_URL: `${staging.DATABASE_URL}&channel_binding=require`,
        CONFIRM_KOKOKAUDENKOE_STAGING: "YES",
      }),
    ).toMatchObject({ staging: true, mode: "apply" });
  });

  it.each([
    { KOKOKAUDENKOE_STAGING_TARGET: undefined },
    { KOKOKAUDENKOE_STAGING_TARGET: "other.example.org:5432/beagle" },
    { KOKOKAUDENKOE_STAGING_TARGET: "db.example.org:5433/beagle" },
    { KOKOKAUDENKOE_STAGING_TARGET: "db.example.org:5432/other" },
    { POSTGRES_URL: local.DATABASE_URL },
    { POSTGRES_URL_NO_SSL: local.DATABASE_URL },
    { VERCEL_ENV: "production" },
    { CONFIRM_PROD: "YES" },
  ])("rejects mismatched or production settings (case %#)", (overrides) => {
    expect(() =>
      parseKokokaudenkoeCommand(dryRun, { ...staging, ...overrides }),
    ).toThrow(UsageError);
  });

  it.each([
    "db.postgres.database.azure.com",
    "prod.example.org",
    "production.example.org",
  ])("rejects production host %s even if configured as staging", (host) => {
    expect(() =>
      parseKokokaudenkoeCommand(apply, {
        DATABASE_URL: `postgresql://${host}/beagle?sslmode=require`,
        KOKOKAUDENKOE_STAGING_TARGET: `${host}:5432/beagle`,
        CONFIRM_KOKOKAUDENKOE_STAGING: "YES",
      }),
    ).toThrow(UsageError);
  });

  it.each([
    "",
    "sslmode=disable",
    "sslmode=require&sslmode=disable",
    "sslmode=require&host=other.example.org",
    "sslmode=require&options=override",
  ])("rejects unsafe connection options (case %#)", (query) => {
    expect(() =>
      parseKokokaudenkoeCommand(dryRun, {
        ...staging,
        DATABASE_URL: `postgresql://db.example.org/beagle?${query}`,
      }),
    ).toThrow(UsageError);
  });

  it.each([
    ["--staging", "--apply", ...dates, "--dry-run"],
    ["--staging", "--dry-run", "2026-09-31", dates[1]],
    ["--staging", "--dry-run", dates[1], dates[0]],
  ])("rejects invalid arguments (case %#)", (...args) => {
    expect(() => parseKokokaudenkoeCommand(args, staging)).toThrow(UsageError);
  });
});
