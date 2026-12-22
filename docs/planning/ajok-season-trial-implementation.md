# Koiratietokanta AJOK: remaining season-long trial changes

**Status:** Proposed, 2026-12-22. The [event model and repair plan](./ajok-season-trial-events.md)
defines the identity rules. The migration is installed locally. The local dry
run verified the expected counts and rolled back. The data repair is pending.

## 1. Update the [AJOK upsert](../features/trials/koiratietokanta-api-ajok-upsert.md)

- Keep the sender's payload unchanged. For `koekaudenkoe=1`, validate a positive
  `SKLid` and use `buildSeasonTrialIdentity` with the normalized registration
  and `Koepvm`. AJOK and BEAJ share this identity.
- Keep payload parsing separate from key selection. The repair planner currently
  compares the mapper's `yksilointiAvain` with the stored `SKL:…|REG:…` key.
  Validate that old key explicitly with `buildTrialEntryIdentity` so the repair
  still works after the API starts producing `KOKOKAUDENKOE` keys.
- In one transaction, find or create the event by `kokoKaudenKoeAvain`, check
  the grant ID, and write its single entry, eras, and details. Resolve the rule
  window and event metadata from that performance. Concurrent retries must
  return the same IDs, with one creation (`201`) and subsequent updates (`200`).
- Preserve the existing manual-to-API replacement rules and dog linking.
  For the same key with a different grant ID, propose `409 Conflict` with no
  writes. A different date creates a new performance; handle corrections separately.

## 2. Adapt [admin trial management](../features/admin-trial-management.md)

The current form saves an empty event before asking for the dog. A season-long
event needs its dog at the first commit.

- **Create:** Offer “Koko kauden koe” on `/admin/trials/new`. Keep event fields
  in the form while entering the result. Reuse the result editor and have the
  server resolve the rule window from the date for display and again on save.
  Submit both parts through one authorized Server Action. Reject duplicate
  performances without overwriting an existing result. Open the saved workspace.
- **Search and display:** Search both SKL ID columns. Expose the grant ID and
  whether the event uses the new key in list and detail contracts. Show each
  performance separately and keep navigation keyed by `trialEventId`. A null
  `sklKoeId` alone also occurs in legacy data.
- **Edit:** Hide “add another dog” and reject it on the server. Prevent ordinary
  create/edit paths from switching into or out of `KOKOKAUDENKOE`. For keyed
  events, keep registration, date, and grant ID read-only until a correction
  workflow is defined. Allow other edits without copying the grant into `sklKoeId`.
- **Delete:** Warn that removing the result also removes its event. Delete both
  in one transaction and return the existing `deletedTrialEvent: true` flag.
  Return to the index and refresh affected queries. Ordinary events can stay empty.

## 3. Verify before enabling writes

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

1. Apply the local migration, regenerate Prisma Client, and run the
   [local dry run](../ops-env-safety.md). Compare counts with the sample in
   the event model. Resolve every conflict, including manual or mixed events
   that the API-only repair cannot convert automatically.
2. Before an approved repair, verify a backup, pause API and admin writes, and
   repeat the dry run. Apply the repair and confirm a further dry run finds
   zero pending events. Keep writes paused until both updated paths are ready.
3. If verification fails, keep writes paused. The old writer can recreate
   shared events after conversion. The current script is local-only; staging
   and production need a separately reviewed procedure before rollout.

## 5. Remove one-off repair tooling after rollout

Track [cleanup](../tech-debt.md#2026-12-23---remove-the-ajok-season-long-trial-repair-tooling)
separately. Keep the tooling through post-release monitoring. Schedule removal
once local, staging, and production checks show no pending repairs, both API
and admin writes use the new identity, and no rerun is expected.

In a separate commit:

- Remove `season-trial-repair.ts`, `season-trial-repair.test.ts`, `plan-season-trial-repair.ts`,
  `repair-season-trials.ts`, `repair-season-trials.test.ts`, and
  `repair-kokokaudenkoe.ts`.
- Remove repair-only exports, the `repair:kokokaudenkoe` package script, and
  its instructions in `docs/ops-env-safety.md`.
- Keep the Prisma schema, migration, database constraints and triggers,
  `season-trial-identity.ts`, and API and admin regression tests.
- Check for stale references, run type checks, and rerun the trial tests.
