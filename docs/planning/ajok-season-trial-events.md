# Koiratietokanta AJOK: season-long trial events

**Status:** Proposed as of 2026-12-22. Implementation and data repair are
separate steps.

See [remaining API, admin, and rollout work](./ajok-season-trial-implementation.md).

## What changes?

The current [AJOK upsert](../features/trials/koiratietokanta-api-ajok-upsert.md)
always looks up events by `SKLid`. All performances under a season-long trial
share the same `SKLid`. As a result, different dogs end up in the same event,
and a later performance by the same dog can overwrite an earlier result.

When `koekaudenkoe=1`, treat the result as `KOKOKAUDENKOE` (koko kauden koe).
Create a separate `TrialEvent` with exactly one `TrialEntry` for each performance.
The sender can keep using the current payload.

| Trial type  | Event identity                         | Result identity               |
| ----------- | -------------------------------------- | ----------------------------- |
| Ordinary    | `SKLid`                                | `SKLid` + registration number |
| Season-long | Registration number + performance date | Same as event identity        |

Use the normalized registration number and the calendar date from `Koepvm`.
Every `Koepvm2` value in the local sample was 2027-02-28. Do not assume the
Finnish Kennel Club's temporary ID is available in the inbound payload.

## Schema and writes

- Keep `TrialEvent.sklKoeId` unique for ordinary trials. Leave the two new
  fields null for all trial types other than `KOKOKAUDENKOE`.
- For `KOKOKAUDENKOE`, leave `sklKoeId` null. Store the original `SKLid` in
  `TrialEvent.kokoKaudenKoeSklId` (indexed, non-unique). Set the unique
  `TrialEvent.kokoKaudenKoeAvain` and the entry's `yksilointiAvain` to the
  same value, for example `KOKOKAUDENKOE:2026-10-30|REG:FI12345/22`.
- Use the same key in the API and [admin](../features/admin-trial-management.md).
  Create the event and entry in one transaction. Enforce valid field combinations
  in PostgreSQL and require exactly one matching season-long entry per event at
  commit. Deleting that entry also deletes its event.
- Search both ID fields in the admin `SKLid` search. Preserve ordinary trial
  creation, historical `PITKAKOE` handling, and legacy imports.

A matching API submission updates an existing result, including one created
manually, and preserves both the event and entry IDs. A different date means a
new performance. Handle date corrections separately because the incoming payload
alone cannot distinguish a correction from a new performance. If the same
`kokoKaudenKoeAvain` arrives with a different `SKLid`, flag it for review.
The stability of the payload's `id` field remains unconfirmed.

## Repair existing data

The local sample from 2026-09-01 through 2026-12-22 contained 24 season-long
results across 10 events. Four events had multiple dogs. For 14 results, the
event date differed from the raw payload. All 24 registration number and
performance date pairs were unique.

1. **Dry run:** Check each API result's `raakadataJson`, trial type, `SKLid`,
   registration number, and date. Verify that the proposed keys are unique.
   Report missing data, conflicts, and events with mixed trial types. Investigate
   possible overwrites using the audit history or the source system.
2. **Repair:** Keep the existing event ID for the one result that unambiguously
   matches its metadata. Create separate events for the remaining results from
   their own payloads. Resolve each rule window from the performance date.
   Update event references and entry keys while preserving entry IDs, dog links,
   `TrialEra` rows, and `TrialEraLisatieto` rows.
3. **Verify:** Expect 24 events, 24 entries, 48 `TrialEra` rows, and 2,208
   `TrialEraLisatieto` rows in the local sample. A second dry run should propose
   no further changes.

## Acceptance criteria

- Under one season-long `SKLid`, two dogs on the same day or one dog on two
  different days produce two events. Dogs in an ordinary trial share one event.
- Concurrent retries leave one event and one entry per performance. The database
  rejects attempts to add a second dog to a season-long event.
- Admin search by `SKLid` finds all associated performances. The public trial
  list, dog results, and score sheet show each performance's own date and place.
