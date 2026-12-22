# Ops Environment Safety

This guide is for running environment-sensitive commands safely.
Use this file as the source of truth for env-specific command variants.

All commands in this guide assume current directory is repo root: `beagle-app-v2/`.

## Safety rules

- Always load env explicitly with `pass-cli run --env-file ...`.
- Do not use plain `.env` for runtime commands.
- Require `CONFIRM_PROD=YES` for any prod-targeted command.
- Prefer package-scoped commands (`pnpm --filter ...`) so the target area is explicit.
- Avoid shorthand aliases that hide environment intent.
- `pnpm <command>` uses only current process env; `pass-cli run --env-file ... -- pnpm <command>` injects vars from the selected env file.

## Pre-flight checklist

Before running a staging/prod command:

1. Confirm selected env file: `.env.staging` or `.env.prod`.
2. Print and verify target host from `DATABASE_URL`.
3. Confirm command scope (`@beagle/web`, `@beagle/db`, `@beagle/server`).
4. For prod, add `CONFIRM_PROD=YES`.
5. For destructive DB operations, confirm a backup/snapshot exists.

## Safe command templates

Run app:

```bash
pass-cli run --env-file .env.local -- pnpm --filter @beagle/web dev
pass-cli run --env-file .env.staging -- pnpm --filter @beagle/web dev
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm --filter @beagle/web dev
```

Playwright:

```bash
pass-cli run --env-file .env.local -- pnpm test:playwright
pass-cli run --env-file .env.staging -- pnpm test:playwright
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm test:playwright
```

Test suite:

```bash
pass-cli run --env-file .env.local -- pnpm test
pass-cli run --env-file .env.staging -- pnpm test
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm test
```

E2E suite:

```bash
pass-cli run --env-file .env.local -- pnpm test:e2e
pass-cli run --env-file .env.staging -- pnpm test:e2e
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm test:e2e
```

Prisma `db push`:

```bash
pass-cli run --env-file .env.local -- pnpm --filter @beagle/db exec prisma db push
pass-cli run --env-file .env.staging -- pnpm --filter @beagle/db exec prisma db push
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm --filter @beagle/db exec prisma db push
```

Prisma `migrate status` (read-only):

This compares the migration files with the selected database's migration history without applying migrations. Use `--filter @beagle/db` because the Prisma CLI is installed in that workspace package.

```bash
pass-cli run --env-file .env.local -- pnpm --filter @beagle/db exec prisma migrate status
pass-cli run --env-file .env.staging -- pnpm --filter @beagle/db exec prisma migrate status
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm --filter @beagle/db exec prisma migrate status
```

Prisma `migrate dev` (local only):

Note: this may become interactive (for example drift/reset prompts). If that happens, run it directly in an interactive terminal session.

```bash
pass-cli run --env-file .env.local -- pnpm db:migrate:dev
pass-cli run --env-file .env.local -- pnpm db:migrate:dev -- --name <migration_name>
```

Equivalent package-scoped command:

```bash
pass-cli run --env-file .env.local -- pnpm --filter @beagle/db exec prisma migrate dev --name <migration_name>
```

Prisma `migrate reset` (destructive):

Note: via Proton Pass (`pass-cli run --env-file ...`), Prisma runs this as non-interactive.
If Prisma refuses to run in non-interactive mode, add `--force`.

```bash
pass-cli run --env-file .env.local -- pnpm --filter @beagle/db exec prisma migrate reset [--force]
pass-cli run --env-file .env.staging -- pnpm --filter @beagle/db exec prisma migrate reset [--force]
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm --filter @beagle/db exec prisma migrate reset [--force]
```

Prisma `migrate deploy`:

```bash
pass-cli run --env-file .env.local -- pnpm db:migrate:deploy
pass-cli run --env-file .env.staging -- pnpm db:migrate:deploy
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm db:migrate:deploy
```

Equivalent package-scoped commands:

```bash
pass-cli run --env-file .env.local -- pnpm --filter @beagle/db exec prisma migrate deploy
pass-cli run --env-file .env.staging -- pnpm --filter @beagle/db exec prisma migrate deploy
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm --filter @beagle/db exec prisma migrate deploy
```

Prisma Studio:

```bash
pass-cli run --env-file .env.local -- pnpm db:studio
pass-cli run --env-file .env.staging -- pnpm db:studio
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm db:studio
```

Bootstrap first admin:

```bash
pass-cli run --env-file .env.local -- pnpm auth:bootstrap-admin
pass-cli run --env-file .env.staging -- pnpm auth:bootstrap-admin
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm auth:bootstrap-admin
```

Set existing user password:

```bash
pass-cli run --env-file .env.local -- pnpm auth:set-password
pass-cli run --env-file .env.staging -- pnpm auth:set-password
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm auth:set-password
```

Phase-1 import:

```bash
pass-cli run --env-file .env.local -- pnpm import:phase1
pass-cli run --env-file .env.staging -- pnpm import:phase1
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm import:phase1
```

Phase-1.25 import:

```bash
pass-cli run --env-file .env.local -- pnpm import:phase1.25
pass-cli run --env-file .env.staging -- pnpm import:phase1.25
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm import:phase1.25
```

Phase-1.5 import:

```bash
pass-cli run --env-file .env.local -- pnpm import:phase1.5
pass-cli run --env-file .env.staging -- pnpm import:phase1.5
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm import:phase1.5
```

Legacy dump restore into MariaDB:

```bash
# Default dump file:
# /Users/akikuivas/personal-projects/beagle/beagle_db_v1_dumps/beagle.sql
pass-cli run --env-file .env.local -- pnpm legacy:restore
pass-cli run --env-file .env.staging -- pnpm legacy:restore
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm legacy:restore

# Override the target database name if needed.
pass-cli run --env-file .env.local -- pnpm legacy:restore /path/to/beagle.sql beagle_db_v1
```

Note: `legacy:restore` drops the target MariaDB database if it exists, recreates it, and restores the dump into it.
Use `CONFIRM_PROD=YES` for any prod-targeted restore.

Phase-2 trial mirror import:

```bash
pass-cli run --env-file .env.local -- pnpm import:phase2
pass-cli run --env-file .env.staging -- pnpm import:phase2
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm import:phase2
```

Trial mirror validation:

```bash
pass-cli run --env-file .env.local -- pnpm import:trials:validate-mirror
pass-cli run --env-file .env.staging -- pnpm import:trials:validate-mirror
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm import:trials:validate-mirror
```

Trial mirror validation CSV export:

```bash
pass-cli run --env-file .env.local -- pnpm import:trials:validate-mirror:csv
pass-cli run --env-file .env.staging -- pnpm import:trials:validate-mirror:csv
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm import:trials:validate-mirror:csv
```

Phase-3 import:

```bash
pass-cli run --env-file .env.local -- pnpm import:phase3
pass-cli run --env-file .env.staging -- pnpm import:phase3
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm import:phase3
```

To limit phase 3 to show events before a boundary date, set
`LEGACY_SHOW_IMPORT_BEFORE_DATE=YYYY-MM-DD` in the selected environment file.
Set it to the first date handled by a newer Excel import. Leave it unset or
blank to import all show rows.

Local AJOK season-long trial repair:

The repair command targets only `beagle_db_v2` on loopback port 5432
(PostgreSQL 16+). Verify the migration and runtime URLs both point there.
The [season-long trial migration](../packages/db/prisma/migrations/20261222120000_ajok_season_trial_events/migration.sql)
must be applied and the Prisma client regenerated before running the script.

```bash
pass-cli run --env-file .env.local -- pnpm db:generate
pass-cli run --env-file .env.local -- pnpm --filter @beagle/server repair:kokokaudenkoe --dry-run 2026-09-01 2026-12-22
```

Both dates are inclusive. The script selects unconverted events by event date
or raw `Koepvm` and checks every sibling. It skips legacy-only events and
stops before writing if it finds ambiguous metadata, invalid identities, mixed
sources, or a group spanning the date range. Review reported IDs and resolve
conflicts first. Investigate suspected overwritten results separately using
audit history or the source system.

The dry run briefly locks both trial tables against other writers, executes the
repair, forces deferred checks, compares entry IDs, dog links and child IDs,
then rolls back. The [planning sample](planning/ajok-season-trial-events.md)
should retain 10 events and create 14 for 24 results.

`--apply` commits the same transaction. Use it only after a separate approval,
a verified backup, and a clean dry run. Keep the old API and admin writers
stopped until they support the new keys. Repeat the dry run after applying;
the same range should have zero pending events.

Phase-5 trial runtime projection:

```bash
pass-cli run --env-file .env.local -- pnpm import:phase5
pass-cli run --env-file .env.staging -- pnpm import:phase5
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm import:phase5
```

Show result definition seed (canonical awards):

```bash
pass-cli run --env-file .env.local -- pnpm --filter @beagle/db seed:show-result-definitions
pass-cli run --env-file .env.staging -- pnpm --filter @beagle/db seed:show-result-definitions
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm --filter @beagle/db seed:show-result-definitions
```

Dog color seed (canonical registration colors):

```bash
pass-cli run --env-file .env.local -- pnpm --filter @beagle/db seed:dog-colors
pass-cli run --env-file .env.staging -- pnpm --filter @beagle/db seed:dog-colors
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm --filter @beagle/db seed:dog-colors
```

Phase 1 runs this seed before importing dogs. The standalone command applies catalog updates without running the legacy import.

Show workbook import schema seed (Kennelliitto workbook metadata):

```bash
pass-cli run --env-file .env.local -- pnpm --filter @beagle/db seed:show-workbook-import-schema
pass-cli run --env-file .env.staging -- pnpm --filter @beagle/db seed:show-workbook-import-schema
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm --filter @beagle/db seed:show-workbook-import-schema
```

This seed is the bootstrap baseline for `ShowWorkbookColumnRule` /
`ShowWorkbookColumnValueMap` metadata. It is not intended as the long-term
editing path once admin-managed workbook schema settings exist.

Bootstrap import (`auth:bootstrap-admin` -> `seed:show-result-definitions` -> `seed:show-workbook-import-schema` -> `phase1` -> `phase1.25` -> `phase1.5` -> `phase2` -> `phase3` -> `phase5`):

```bash
pass-cli run --env-file .env.local -- pnpm import:bootstrap
pass-cli run --env-file .env.staging -- pnpm import:bootstrap
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm import:bootstrap
```

Note: bootstrap now includes `phase5`, which rebuilds runtime trial projection tables from the phase 2 mirror.

Inspect phase-1 import issues:

```bash
pass-cli run --env-file .env.local -- pnpm import:issues <RUN_ID>
pass-cli run --env-file .env.staging -- pnpm import:issues <RUN_ID>
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm import:issues <RUN_ID>
```

Note: `import:issues` prints to terminal only (no files written).
To export CSV files to `./tmp/import-issues/<RUN_ID>`:

```bash
pass-cli run --env-file .env.local -- pnpm import:issues:csv <RUN_ID>
pass-cli run --env-file .env.staging -- pnpm import:issues:csv <RUN_ID>
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm import:issues:csv <RUN_ID>
```

PostgreSQL dump/restore prerequisites:

- `pg_dump` and `psql` must be available in the shell where you run `pnpm`.
- macOS example: `brew install libpq`
- Add PostgreSQL client binaries to your shell PATH (zsh example: `echo 'export PATH="/opt/homebrew/opt/libpq/bin:$PATH"' >> ~/.zshrc && source ~/.zshrc`).

PostgreSQL dump (schema + data):

```bash
# Default output is nested by env and date:
# ./tmp/db-dumps/<env>/<YYYY-MM-DD>/beagle-<env>-<timestamp>.sql
pass-cli run --env-file .env.local -- pnpm db:dump
CONFIRM_PROD=YES pass-cli run --env-file .env.staging -- pnpm db:dump
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm db:dump

# Optional explicit path:
pass-cli run --env-file .env.local -- pnpm db:dump ./tmp/db-dumps/local/refresh/local-refresh.sql
```

Note: `db:dump`/`db:restore` are fail-safe and require `CONFIRM_PROD=YES` unless the target looks clearly local/staging/dev/test by host or DB name.

PostgreSQL restore from dump (destructive to target DB contents):

```bash
CONFIRM_PROD=YES pass-cli run --env-file .env.staging -- pnpm db:restore ./tmp/db-dumps/local/<YYYY-MM-DD>/beagle-local-<timestamp>.sql
CONFIRM_PROD=YES pass-cli run --env-file .env.prod -- pnpm db:restore ./tmp/db-dumps/local/<YYYY-MM-DD>/beagle-local-<timestamp>.sql
```

Restore staging from a chosen dump (replace only `DUMP_PATH`):

```bash
DUMP_PATH="./tmp/db-dumps/local/<YYYY-MM-DD>/beagle-local-<timestamp>.sql" && \
CONFIRM_PROD=YES pass-cli run --env-file .env.staging -- pnpm db:restore "$DUMP_PATH"
```

Use this when you already know the dump path and want to fully replace staging with that dump.
The restore is destructive to staging contents. Dumps created by `pnpm db:dump` include `pg_dump --clean --if-exists`, so do not run `prisma migrate reset` before this normal restore flow.

If the dump was created from older code and may not include the current migrations, run migrations after the restore:

```bash
pass-cli run --env-file .env.staging -- pnpm --filter @beagle/db exec prisma migrate deploy
```

Suggested local -> staging refresh flow:

1. `pass-cli run --env-file .env.local -- pnpm db:dump`
2. `ls -1t ./tmp/db-dumps/local/*/beagle-local-*.sql | head -n 1`
3. Run the staging restore command above with that dump path.

Example (auto-pick latest local dump and restore staging):

```bash
DUMP_PATH="$(ls -1t ./tmp/db-dumps/local/*/beagle-local-*.sql 2>/dev/null | head -n 1)" && \
test -n "$DUMP_PATH" && \
echo "Restoring staging from: $DUMP_PATH" && \
CONFIRM_PROD=YES pass-cli run --env-file .env.staging -- pnpm db:restore "$DUMP_PATH"
```

## Optional explicit host check

Use this before staging/prod DB commands:

```bash
pass-cli run --env-file .env.staging -- node -e 'const raw = process.env.DATABASE_URL; if (!raw) throw new Error("DATABASE_URL is not set"); const u = new URL(raw); console.log(u.hostname + (u.port ? ":" + u.port : ""));'
pass-cli run --env-file .env.prod -- node -e 'const raw = process.env.DATABASE_URL; if (!raw) throw new Error("DATABASE_URL is not set"); const u = new URL(raw); console.log(u.hostname + (u.port ? ":" + u.port : ""));'
```
