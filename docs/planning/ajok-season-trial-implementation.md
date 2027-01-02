# Koiratietokanta AJOK: remaining season-long trial changes

**Status:** 2026-12-30. The API change is implemented and verified on a separate
local PostgreSQL 16 database. The [event model and repair plan](./ajok-season-trial-events.md)
defines the identity rules. The earlier local repair split 10 events into 24
and a repeat dry run found no pending events. Repair status on Develop and
production remains unverified.

## 1. [AJOK upsert](../features/trials/koiratietokanta-api-ajok-upsert.md) (implemented)

- Payload shape stays unchanged. The mapper computes the performance key and
  the repair planner reuses it as the destination key. The repair planner
  checks the stored `SKL:…|REG:…` key separately with `buildTrialEntryIdentity`.
- The Prisma upsert uses PostgreSQL `ON CONFLICT` on `kokoKaudenKoeAvain`;
  it serializes submissions before the result lookup inside the transaction.
  The check for a different grant ID aborts the transaction before result writes.
- The PostgreSQL test gates both concurrent inserts and verifies both outcomes,
  including stored era and lisätieto data. It also checks manual replacement,
  ordinary grouping, and rollback on creation and update.

To run the integration test, use a dedicated loopback PostgreSQL database
named `beagle_ajok_test`, with the existing migrations applied. In a separate
test env file set `DATABASE_URL` and `AJOK_TEST_DATABASE_URL` to that same
`127.0.0.1` URL with no query parameters. The test creates a temporary test
trigger and fixtures in that database, and is skipped without `AJOK_TEST_DATABASE_URL`.
Run one suite at a time against that database.

The [sample AJOK payloads](../../packages/server/trials/integrations/koiratietokanta/__tests__/fixtures/season-trial-performances.json)
are synthetic factory input. Each array item is one request: two dogs on the
same date, then the first dog on another date, all under one grant. On an empty
dataset expect three events and three results; replaying the first item should
update the original result. The file does not seed a database automatically.

```bash
pass-cli run --env-file "$AJOK_TEST_ENV_FILE" -- pnpm db:migrate:deploy
pass-cli run --env-file "$AJOK_TEST_ENV_FILE" -- pnpm --filter @beagle/server test:unit trials/integrations/koiratietokanta
```

## 2. Adapt [admin trial management](../features/admin-trial-management.md)

The two-step form now saves an event with its first result. Keep the
creation change on the feature branch until the search, edit and delete
changes below are complete and tested together.

- **Trial type:** Choose “Normaali” or “Koko kauden koe” once, when creating
  the event. Remove the type selector from result creation and editing when
  the combined creation flow ships. The server assigns `NORMAL` to results
  added to ordinary events and `KOKOKAUDENKOE` to the single result created
  with a season-long event. Never use a result form field to decide the type.
  Edits preserve the stored type, including historical `PITKAKOE` entries.
- **Incomplete historical eras:** Allow edits when an existing result has no
  eras or gaps in its era numbers. Warn the administrator and preserve the
  stored numbering without inserting missing eras or renumbering existing ones.
  New results still require consecutive eras starting at 1.
- **Create:** Both ordinary and season-long events require the first result
  at creation. Offer “Koko kauden koe” on `/admin/trials/new`. Keep event fields
  in the form while entering the result. Reuse the result editor and have the
  server resolve the rule window from the date for display and again on save.
  Submit both parts through one authorized Server Action. Reject duplicate
  performances without overwriting an existing result. Open the saved workspace.
- **Search and display:** Search both SKL ID columns. Expose the grant ID and
  whether the event uses the new key in list and detail contracts. Show each
  performance separately and keep navigation keyed by `trialEventId`. A null
  `sklKoeId` alone also occurs in legacy data.
- **Edit:** Lock the date and SKL ID for every saved event, even when empty.
  For keyed events hide “add another dog” and reject it on the server. Prevent ordinary
  create/edit paths from switching into or out of `KOKOKAUDENKOE`. For keyed
  events, keep registration, date, and grant ID read-only until a correction
  workflow is defined. Allow other edits without copying the grant into `sklKoeId`.
- **Delete:** Warn that removing the result also removes its event. Delete both
  in one transaction and return the existing `deletedTrialEvent: true` flag.
  Return to the index and refresh affected queries. Ordinary events can stay empty.

## 3. Verify before enabling writes

- **Admin type:** Verify both creation paths without a result type selector.
  A forged result request cannot override the event type. Editing a historical
  result must preserve its type even when the form omits it.
- **Historical eras:** Correct a score on a result with no eras and another
  with only era 2. Verify that neither edit changes the era numbers or related
  lisätiedot. Reject the same incomplete sequences on creation.
- **PostgreSQL:** Test concurrent submissions, a manual result followed by an
  API update, conflicting grant IDs, and rollback on a failed child write.
  Check that an empty keyed event and a second dog both fail at commit.
- **Admin and public views:** Under one grant, record two dogs on the same day
  and one of them again on another day. Expect three workspaces, three public
  events, and two results for the returning dog. Check each date, place, and
  judge in the result and PDF. Deleting one must leave the other two intact.
- **Regression:** Re-run repair tests with the updated mapper. Verify ordinary
  grouping, historical `PITKAKOE`, and legacy imports. Update the two feature
  docs above and `CHANGELOG.md` under `Unreleased` with the implementation.

## 4. Coordinate the data repair and rollout

Merging the API PR and enabling writes are separate decisions. Wait for any
refresh to finish. Before deploying the API change to an environment receiving
writes, have the sender pause its AJOK submissions and block the upsert POST at
the environment's ingress. Hold admin trial edits by restricting the trial
write actions to the rollout operator or keeping the write-capable deployment
offline during maintenance if the host cannot enforce that restriction.
Verify both blocks before any repair. If they cannot be enforced, defer the
deployment. Resume writes only after the target's old rows (including manual
ones) are resolved and the new admin path cannot create old-key rows.

Verify PostgreSQL 16+, the [migration](../../packages/db/prisma/migrations/20261222120000_ajok_season_trial_events/migration.sql)
and a regenerated Prisma Client. Runtime and migrations must use the same
explicit `DATABASE_URL`. If the URL omits the port, leave `PGPORT` unset
or set it to `5432`.

**Local** (`beagle_db_v2` on loopback port 5432):

```bash
pass-cli run --env-file .env.local -- pnpm db:generate
pass-cli run --env-file .env.local -- pnpm --filter @beagle/server repair:kokokaudenkoe --dry-run 2026-09-01 2026-12-22
```

**Develop:** [Check the staging host](../ops-env-safety.md#optional-explicit-host-check).
Set `KOKOKAUDENKOE_STAGING_TARGET` in `.env.staging` to the `hostname:port/database`
verified independently in the Develop provider settings. Use a direct URL with
`sslmode=require`, `verify-ca` or `verify-full` and optionally `channel_binding=require`.

```bash
pass-cli run --env-file .env.staging -- pnpm --filter @beagle/db exec prisma migrate status
pass-cli run --env-file .env.staging -- pnpm --filter @beagle/server repair:kokokaudenkoe --staging --dry-run 2026-09-01 2026-12-22
```

The inclusive range matches event dates or raw `Koepvm`. The dry run locks
both tables, checks every sibling, exercises writes and constraints, verifies
links and child IDs, then rolls back. Compare with the [sample](ajok-season-trial-events.md#repair-existing-data).
Before applying the repair, check audit history or source records for
overwritten performances that the repair cannot recover.
Resolve conflicts first. Skip the repair if no events remain.

After a clean dry run, verified backup and separate approval, replace `--dry-run`
with `--apply`. Staging requires an additional one-time confirmation:

```bash
CONFIRM_KOKOKAUDENKOE_STAGING=YES pass-cli run --env-file .env.staging -- pnpm --filter @beagle/server repair:kokokaudenkoe --staging --apply 2026-09-01 2026-12-22
```

Repeat the dry run and expect zero pending events. The command excludes
production. Azure runs migrations before switching application versions;
schedule the production repair separately after both writers are compatible.

## 5. Remove one-off repair tooling after rollout

Track [cleanup](../tech-debt.md#2026-12-23---remove-the-ajok-season-long-trial-repair-tooling)
separately. Keep the tooling through post-release monitoring. Schedule removal
once local, staging, and production checks show no pending repairs, both API
and admin writes use the new identity, and no rerun is expected.

In a separate commit:

- Remove `season-trial-repair.ts`, `season-trial-repair.test.ts`, `plan-season-trial-repair.ts`,
  `repair-season-trials.ts`, `repair-season-trials.test.ts`,
  `repair-kokokaudenkoe.ts`, `parse-kokokaudenkoe-command.ts` and its tests.
- Remove repair-only exports, the `repair:kokokaudenkoe` package script, and
  its link in `docs/ops-env-safety.md`.
- Keep the Prisma schema, migration, database constraints and triggers,
  `season-trial-identity.ts`, and API and admin regression tests.
- Check for stale references, run type checks, and rerun the trial tests.
