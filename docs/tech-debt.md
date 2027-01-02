# Tech Debt

This document is the default place to record cleanup, follow-up fixes, and technical debt discovered during coding but not addressed in the current change.

## How to use

- Add an entry when work should be revisited later and the note would be useful beyond the current file.
- Prefer this document over relying on memory or leaving scattered long comments in code.
- Keep entries short and actionable.
- If the note only makes sense next to the touched code, a brief inline `TODO` / `FIXME` is acceptable. Add a ticket when possible.

## Entry template

Use this format for new entries:

```md
## YYYY-MM-DD - Short title

- Area:
- Issue:
- Impact:
- Suggested fix:
- Trigger to revisit:
- Ticket:
```

## Entries

## 2027-01-02 - Ordinary AJOK date corrections through Koiratietokanta

- Area: `packages/db/trials/integrations/koiratietokanta/internal/upsert-ajok-event.ts`.
- Issue: The admin date lock does not cover ordinary API upserts by SKL ID.
- Impact: Incoming data can change the date for all results in the event.
- Suggested fix: Agree with the integration owner whether a different date is a correction or a conflict before changing the API contract.
- Trigger to revisit: Defining a correction workflow for locked identifiers.

## 2026-12-31 - AJOK entry editor interactions

- Area: `apps/web/components/admin/trials/admin-trial-entry-editor.tsx`.
- Issue: Static render tests miss the transition to the next dog.
- Impact: Regressions in reset behavior may escape unit tests.
- Suggested fix: In Playwright, check that preview writes nothing, returning to event details preserves the first dog's draft, and saving opens the new event's next-dog form with cleared fields and lisätiedot, only the basic card open, and no unsaved-change prompt.
- Trigger to revisit: When wiring the shared editor into the new trial workflow.

## 2026-12-23 - Split public trial clipboard helpers

- Area: `apps/web/lib/public/beagle/trials/clipboard.ts`.
- Issue: The module mixes formatting, clipboard writes and notifications. Single and bulk exports duplicate trial detail headers and rows.
- Impact: Column and formatting changes can leave the two exports inconsistent.
- Suggested fix: Separate formatters by view, share the detail row and header logic, and preserve public exports and clipboard output. Verify with the existing clipboard tests.
- Trigger to revisit: Before adding another trial export or changing its columns.
- Ticket: Unassigned follow-up.

## 2026-12-23 - Prevent deadlocks during concurrent trial edits and deletions

- Area: `packages/db`, admin trial writes and `check_kokokaudenkoe_entries`.
- Issue: An event edit locks the event before its entries. A concurrent entry deletion locks the entry first, then the deferred trigger locks the event even for ordinary trials.
- Impact: Reproduced locally on an ordinary trial. PostgreSQL aborts one transaction (`40P01`); the failed action must be retried.
- Suggested fix: Align lock order or narrow trigger locking in a new migration. Retest with two connections and verify the one-entry constraint during concurrent writes.
- Trigger to revisit: A reported deadlock or increased overlap between admin and API writes.
- Ticket: Unassigned follow-up.

## 2026-12-23 - Remove the AJOK season-long trial repair tooling

- Area: Koiratietokanta AJOK, `packages/server` and `packages/db`.
- Issue: The one-off repair command remains useful while the rollout is being verified.
- Impact: Keeping it indefinitely leaves an unnecessary write command to maintain.
- Suggested fix: Follow the [cleanup checklist](planning/ajok-season-trial-implementation.md#5-remove-one-off-repair-tooling-after-rollout) in a separate commit.
- Trigger to revisit: After post-release monitoring, once all environments are verified and no rerun is expected.
- Ticket: Unassigned follow-up.

## 2026-12-13 - Verify trial summary parity in PostgreSQL

- Area: Ajokokeet laaja, dog and whole-breed summaries.
- Issue: The repository test verifies bound SQL parameters and maps mocked aggregates.
- Impact: Tests do not exercise PostgreSQL group membership or averages.
- Suggested fix: Use the same trial fixture for the dog summary and a PostgreSQL aggregate, then compare counts and averages.
- Trigger to revisit: Next change to summary membership or aggregate rules.
- Ticket: Unassigned follow-up from BEJ-149.

## 2026-12-09 - Batch public dog profile sibling reads

- Area: Public dog profile sibling lookup.
- Issue: The nested sibling lookup issued 17 SQL statements in each of nine develop requests.
- Impact: For the same dog, the lookup took 389 ms on reused connections and 970–973 ms when three new connections were opened.
- Suggested fix: Batch public offspring reads across sibling IDs while preserving sibling selection and each sibling's litter count. See [the benchmark plan](planning/production-performance-investigation.md#develop-verification-for-126).
- Trigger to revisit: Slow profiles recur during Azure monitoring and sibling lookup consistently accounts for much of the latency.
- Ticket: Unassigned follow-up.

## 2026-12-09 - Make tied public dog profile litters deterministic

- Area: Public dog profile litter ordering.
- Issue: Litters with missing dates and the same co-parent can compare equal, leaving their order dependent on the database.
- Impact: A tied litter can move in or out of the first five displayed litters.
- Suggested fix: Agree on a final tie-breaker and test it with reversed input.
- Trigger to revisit: When stable ordering is requested or the litter display is revised.
- Ticket: Unassigned follow-up.

## 2026-12-08 - Measure dog profile and home statistics in Azure

- Area: Public dog profile and home statistics.
- Issue: The first Azure 1.2.6 window showed no profile requests at or above 5 s; a longer comparison and the cause of the historical spikes remain open.
- Impact: The short window covers different traffic from the earlier sample and does not establish the production speedup.
- Suggested fix: Follow the [Azure baseline steps](planning/production-performance-investigation.md#how-to-resume-after-the-azure-release) using the existing phase logs.
- Trigger to revisit: After the first 2–3 days of Azure 1.2.6 logs, or sooner if slow requests recur.
- Ticket: Unassigned follow-up.

## 2026-11-30 - Move shared kennel matching to dog core

- Area: Admin kennel creation and dog registry import.
- Issue: Both features use `findDogImportBreeders` from the importer directory.
- Impact: Kennel creation depends on an internal file owned by another feature.
- Suggested fix: Move the single matcher to `packages/db/admin/dogs/core/` and update both callers without changing normalization.
- Trigger to revisit: Next change to kennel matching or a new caller.
- Ticket: Unassigned follow-up.

## 2026-09-21 - Centralize public trial PDF eligibility for detail DTOs

- Area: Public trial detail PDF actions.
- Issue: The detail page owns a client-side copy of the trial-rule-window eligibility predicate, while listing and dog-profile DTOs receive the eligibility decision from `packages/server`.
- Impact: A future rule-window change can make the detail-page action drift from the server-enforced PDF policy.
- Suggested fix: Add a server-derived eligibility field to the trial detail DTO and remove the client-side predicate.
- Trigger to revisit: Next change to trial PDF eligibility or the public trial detail contract.
- Ticket: Unassigned follow-up.

## 2026-07-23 - Add deterministic dirty-form browser Back interception

- Area: Admin AJOK manual-result navigation guard.
- Issue: Dirty result forms guard explicit internal navigation and full-page unloads, but browser Back intentionally remains unguarded because asynchronous `popstate` recovery can race App Router navigation.
- Impact: Browser Back can discard an unsaved manual result without application confirmation.
- Suggested fix: Design a deliberate history-state guard that preserves Next.js history state, handles repeated traversal, and removes its sentinel cleanly before every confirmed navigation.
- Trigger to revisit: When browser Back confirmation becomes a required result-entry acceptance criterion and can be covered in a real browser.
- Ticket: BEJ-103 follow-up.

## 2026-07-20 - Audit date and time field semantics

- Area: Prisma schema, PostgreSQL storage, imports, and API contracts.
- Issue: Existing date/time fields have not been classified consistently by domain meaning. The audit must classify every field as a date-only calendar value, an actual timestamp/instant, a local scheduled time, or an uncertain legacy value requiring investigation.
- Impact: Without a field-by-field audit, timezone conversion and database-type changes risk shifting calendar dates or changing the meaning of stored timestamps.
- Suggested fix: For each field, record its Prisma type and native database annotation, actual PostgreSQL column type, domain meaning, whether timezone conversion is appropriate, API/contract representation, existing stored-data assumptions, and migration risk. Propose migrations only after this inventory is reviewed.
- Trigger to revisit: Before changing any existing date/time column or introducing shared date/time migration policy.
- Ticket: Unassigned follow-up audit.

## 2026-04-04 - Align show-definition visibility semantics

- Area: `ShowResultDefinition` reads, projections, and admin UI option building.
- Issue: The intended contract is that `isEnabled` controls whether a definition is active/fetchable and `isVisibleByDefault` only controls whether an enabled definition is shown by default, but parts of the current admin show projection still preserve historical values as a compatibility path.
- Impact: The flags are easy to misread as overlapping behavior, which makes future edits risk reintroducing hidden definitions into option lists or dropping historical values unexpectedly.
- Suggested fix: Normalize the active-read path so `isEnabled` is the primary gate for fetch/projection logic, keep `isVisibleByDefault` as UI-only default visibility, and document any historical-value compatibility behavior explicitly at the reader boundary.
- Trigger to revisit: Next change touching admin show projection, option building, or show-definition seed semantics.
- Ticket: BEJ-63 follow-up.

## 2026-03-29 - Clarify historical ShowResult migration artifacts

- Area: Prisma migration history and schema documentation.
- Issue: Runtime `ShowResult` model/path has been removed, but historical migration files still contain legacy `ShowResult` DDL by design.
- Impact: New contributors can misread old migration files as active runtime schema intent.
- Suggested fix: Add a short migration-history note/playbook entry that explicitly separates active schema from historical migration snapshots, and consider migration squashing once release cadence allows it.
- Trigger to revisit: Next migration-history cleanup/squash task.
- Ticket: BEJ-47 follow-up.

## 2026-03-18 - Expand canonical show presentation beyond single judge

- Area: Public show detail and dog-profile show presentation.
- Issue: Public show pages now use structured canonical result fields, but the event-level judge is still collapsed to a single string or `null` when multiple judges exist.
- Impact: Canonical result presentation is now cleaner, but events with multiple judges still lose detail at the event summary level.
- Suggested fix: Add explicit multi-judge support to the public show contract/UI instead of collapsing to one value.
- Trigger to revisit: Next public show UI/contract redesign or workbook-driven show presentation task.
- Ticket: BEJ-45 follow-up.

## 2026-04-14 - AJOK missing event/dog contract fields

- Area: AJOK future poytakirja event and dog field parity.
- Issue: `TrialResult`-based read model does not type event metadata (`sklKoeId`, `rotukoodi`, `jarjestaja`, `koemuoto`) or most dog identity snapshot fields required by the locked flow-gate contract.
- Impact: BEJ-79 schema rollout can drift from BEJ-78 contract unless these fields are implemented with explicit mapping rules.
- Suggested fix: In BEJ-79, add canonical `TrialEvent` and `TrialEntry` typed fields and map them from API/legacy sources with per-field tests against the BEJ-78 contract table.
- Trigger to revisit: BEJ-79 implementation kickoff and schema mapping PR review.
- Ticket: BEJ-79.

## 2026-04-14 - AJOK missing era/result/status contract fields

- Area: AJOK result/era/status read parity.
- Issue: Current read model lacks some era-level timing/score fields and explicit status flag read parity (`luopui`, `suljettu`, `keskeytetty`) expected by the future poytakirja contract.
- Impact: Read-path switch readiness cannot be expanded beyond the BEJ-78 minimum set until these fields are typed and validated.
- Suggested fix: Implement missing result/status fields in BEJ-79 schema and BEJ-80 import mapping, then re-run BEJ-78 flow-gate tests with updated statuses.
- Trigger to revisit: BEJ-80 backfill/import mapping work and BEJ-82 read-switch preparation.
- Ticket: BEJ-80.

## 2026-04-14 - AJOK additional/conditions detail gap follow-up

- Area: AJOK lisatiedot and condition-detail completeness.
- Issue: `lisatiedotJson` remains outside typed read-path parity; the old `paljasMaa`, `lumikeli`, `rokotusOk`, and `tunnistusOk` columns have been dropped from the canonical `TrialEntry` schema.
- Impact: Additional-detail reporting and future PDF/structured rendering remain partial while `lisatiedotJson` is still raw-only.
- Suggested fix: Preserve and normalize lisätiedot into typed read adapters and update the gap catalog status for `lisatiedotJson` when canonical mapping is ready.
- Trigger to revisit: next AJOK additional-field parity task after BEJ-82.
- Ticket: BEJ-82.
