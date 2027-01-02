# Admin Trial Management

Developer notes for the admin trial event flow (`BEJ-76`, `BEJ-81`, `BEJ-103`
and follow-up admin flow redesign).

## Historical trial type

Only legacy imports create `PITKAKOE` (Pitkä koe). New results use `NORMAL`
or `KOKOKAUDENKOE`. The editor preserves the stored type. The update checks
the exact type in the same write and never rewrites it.

Use the stored type, regardless of the event date. No separate creation flow
or date cutoff is needed. Keep legacy import, statistics and `PK` rendering intact.

## Combined creation

`prepareAdminTrialAction` validates the event and returns the rule window for
the result form without writing anything. For an occupied ordinary SKL ID it
also returns `existingTrialEventId` so the form can link to that workspace.
`createAdminTrialWithEntryAction`
requires an event type, event metadata, the expected window ID (including
`null`) and a first result without its own type. Both services require admin
access. A changed window returns `TRIAL_RULE_WINDOW_CHANGED` before writing.

The transaction inserts the event, linked or unlinked result, eras and
additional information together. Ordinary events use `sklKoeId`. Season-long
events store the submitted ID in `kokoKaudenKoeSklId` and use the AJOK API's
date and canonical registration key for both event and result. A duplicate
returns `SEASON_TRIAL_CONFLICT`, `SKL_KOE_ID_CONFLICT` or
`TRIAL_ENTRY_REGISTRATION_CONFLICT` without updating existing rows.
The first step keeps event details locally. Returning from the result step
retains the result draft. A changed event judge or number replaces the
corresponding result default only if it still matches the previous default.
A field-set change requires confirmation before discarding fields unavailable
in the new period. Cancelling restores the date. A marker with an explicit
zero keeps a three-way control when moving to the current period. The create
form keeps values whose input kind changes and requires correction of invalid
numeric values before submission, identifying the code and era.

## Event management

- Numeric searches match both the ordinary SKL ID and the season grant ID.
  Each result in the event list opens by event ID. `trialTypes` lists the
  stored types, including mixed historical data. Empty events default to normal.
- Only an event with a performance key has a `season` object containing the
  grant and registration number. Neither a missing ordinary ID nor an imported
  season result alone enables single-performance behavior.
- All saved dates and identifiers are read-only, including on empty events.
  Updates use the date and ordinary SKL ID as preconditions. A mismatch returns
  `TRIAL_EVENT_IDENTITY_LOCKED`. A grant is never submitted as an ordinary ID.
  Changing the event judge or number replaces the judge details on every
  result. Other metadata edits omit both judge fields to preserve individual
  overrides and recent judge changes. The date lock applies to admin writes;
  ordinary Koiratietokanta upserts still update event metadata including the date.
- A keyed event has no add-dog action. On confirmation, the transaction
  deletes the parent scoped by event and result IDs, cascading to its sole
  result. This follows the API lock order (event before result). The response
  sets `deletedTrialEvent` and the workspace returns to the list.

## Primary purpose

- The admin list page is a navigation-only event index for canonical AJOK
  `TrialEvent` rows.
- An admin can create and search events, then open an event at the stable
  `/admin/trials/[trialEventId]` workspace URL to inspect and edit its metadata
  and dog rows or delete a result.
- Empty events remain available to administrators. They can be deleted
  explicitly from their workspace, but only while they have no result rows.
- Per-dog inspection opens the generated trial PDF. Event editing stays modal.
  “Muokkaa tulosta” opens `/admin/trials/[trialEventId]/results/[trialEntryId]/edit`.
  The card editor displays the stored type and registration as read-only.
  The results list falls back to the event judge for display. Editing uses
  the result's own judge, including an empty value.
  Saving or cancelling returns to the event workspace.
- An admin can create one manual result at a time from an event workspace.
  The full-page form supports saving another result for the same event or
  finishing back at the workspace.
- Manual result creation resolves its visible score, era, and lisätieto fields
  from the event's persisted `trialRuleWindowId`. The 2023+ window is verified
  against its PDF field set; older, null, and unknown windows retain the
  complete compatibility form with a warning. The canonical timeline, field
  sets, and fallback semantics are documented in
  [Trial rule windows](./trials/rule-windows.md).
- Manual result creation presents the unchanged single draft in independently
  collapsible cards grouped by the official PDF's domain structure without
  copying its matrix geometry. Era- and entry-level values remain separate
  controlled draft fields inside their shared domain card. Lisätiedot uses a
  business-domain-grouped workspace with individually collapsible groups and
  one controlled row editor; removing a row clears its unsaved era values.

## Main files

- `apps/web/app/(admin)/admin/trials/page.tsx`: route entrypoint for the navigation-only event index
- `apps/web/app/(admin)/admin/trials/new/page.tsx`: full-page event creation route
- `apps/web/app/(admin)/admin/trials/[trialEventId]/page.tsx`: stable event workspace route
- `apps/web/app/(admin)/admin/trials/[trialEventId]/results/new/page.tsx`: manual result creation route
- `apps/web/components/admin/trials/admin-trial-event-create-page-client.tsx`: event creation form and continuation
- `apps/web/components/admin/trials/admin-trials-page-client.tsx`: event filters, event list, and workspace navigation
- `apps/web/components/admin/trials/admin-trial-event-workspace-page-client.tsx`: one-event workspace states and navigation
- `apps/web/components/admin/trials/admin-trial-selected-event-panel.tsx`: selected-event rows and row actions
- `apps/web/components/admin/trials/admin-trial-entry-actions.tsx`: per-dog PDF action
- `apps/web/queries/admin/trials/manage/use-admin-trial-events-query.ts`: event list query hook
- `apps/web/queries/admin/trials/manage/use-admin-trial-event-query.ts`: selected event rows query hook
- `apps/web/app/api/admin/trials/route.ts`: list API route
- `apps/web/app/api/admin/trials/events/[trialEventId]/route.ts`: selected-event rows API route
- `packages/api-client/admin/trials/*`: admin trial API client methods
- `packages/contracts/admin/trials/manage/*`: event list and selected-event contracts
- `packages/server/admin/trials/manage/*`: service-layer event list and selected-event implementations
- `packages/db/admin/trials/manage/*`: DB event list and selected-event mapping
- `apps/web/app/api/trials/[trialId]/pdf/route.ts`: per-dog PDF endpoint used by row actions

## Data flow

1. List page fetches event summaries through `useAdminTrialEventsQuery`.
2. Activating an event row or card opens its stable event workspace.
3. The workspace fetches selected event rows through
   `useAdminTrialEventQuery`, using only the `trialEventId` from its route.
4. Event and result changes use admin Server Action mutations; the PDF action
   opens `/api/trials/[trialEntryId]/pdf` in a new tab.
5. Saving both steps opens the event workspace. For ordinary events the
   administrator may instead continue to a fresh form for the next dog.
6. Manual result creation validates and canonicalizes the typed registration,
   then atomically creates the entry, eras, and lisätiedot. A matching local
   `DogRegistration` links the dog; an unknown registration remains unlinked.
7. Successful result creation refetches admin event data and affected public
   trial, dog-profile trial, and home-statistics queries without optimistic rows.

## Contract rules

- Event list response: paginated event summaries (`total`, `totalPages`,
  `page`, `filters`, `availableYears`, `items[]`).
- Event detail response: one event (`event`) with event header fields and
  selected dog rows (`entries[]`). It includes the event-owned
  `trialRuleWindowId`; clients must not recalculate the window from the date.
- Event creation requires a positive `sklKoeId`, an ISO date, and a non-empty
  place. Duplicate ordinary SKL IDs return `SKL_KOE_ID_CONFLICT`.
- Ordinary result identity is `SKL:<sklKoeId>|REG:<canonicalRegistration>` and
  uses source `MANUAL_ADMIN`. Duplicate registration within an event returns
  `TRIAL_ENTRY_REGISTRATION_CONFLICT`.
- Manual result writes require each normalized lisätieto `(koodi, osa)` pair
  to occur only once across the submitted matrix rows.
- Result updates submit the full list of retained eras. Within each lisätieto
  row, an omitted era value preserves the stored cell; an explicit `arvo: null`
  clears only that era's cell. Result requests omit the type; supplying it is
  rejected. The database reads the stored type during updates. The editor
  compares raw cell values before serialization.
  An explicit `"0"` remains `"0"` even for a current-rule marker.
  Edited cells can supply their own `metadata` (`nimi`, `jarjestys`), including
  nulls. New cells use row defaults. The editor trims changed entry and era
  text; the update service preserves submitted text, including historical
  spacing. Creation continues to normalize text on the server.
- The editor warns about missing or non-consecutive eras. It keeps the
  stored numbers, disables adding/removing eras and sends `preserveEraNumbers`
  on these updates. The transaction checks the stored sequence even if the
  client omits the flag. Incomplete results, including historical era zero,
  require an exact match of the stored
  era set. An era or type mismatch returns `409 TRIAL_ENTRY_CHANGED`;
  a missing target returns `404 ENTRY_NOT_FOUND`.
  Creation still requires consecutive eras starting at 1. Only the last era
  can be removed in creation and editing. The editor requires confirmation
  before removing an era from an existing result.
- Lisätieto UI sorting is separate from its integer persisted `jarjestys`;
  unused create-form rows are omitted from the write payload.
- The card editor uses the result-create registry for visibility, ordering,
  grouping, input kinds and value hints. Only creation applies its persistence
  conversions. Both forms validate numeric lisätieto cells and identify the
  code and era on failure. Edits allow unchanged historical values even when
  they do not match the current numeric format.
- Manual-result validation errors may carry safe structured field context for
  localized feedback without exposing raw user-entered values.
- `TrialEvent.koepaiva` is a PostgreSQL `DATE`; all trial contracts serialize
  it as timezone-free `YYYY-MM-DD`.
- Empty event deletion returns `TRIAL_EVENT_NOT_EMPTY` if result rows are
  present and `TRIAL_EVENT_NOT_FOUND` if the event no longer exists.
- `TRIAL_EVENT_NOT_FOUND` is returned for missing event IDs.
- After BEJ-81 switch, event/list identifiers are:
  - `sklKoeId` (preferred when available)
  - `entryKey` (`TrialEntry.yksilointiAvain`) as fallback.

## Render rules

- Event rows/cards open the exact event workspace; the index does not
  auto-select an event or render event details inline.
- The workspace's selected-event header has the event edit action.
- Ordinary events with an SKL ID link to the full-page result form. Dirty result forms
  confirm internal navigation and use native unload protection for refresh or
  close. Browser Back leaves the form without application confirmation because
  the App Router has no reliable asynchronous route-blocking hook.
- The result form shows only a localized rule-period label. For
  `trw_post_20230801`, entry- and era-level `tja`/`pin` are hidden, lisätieto
  codes 25 and 27 expose only part `a` on creation, and codes 19, 23, 26, and 59
  use their verified semantic input kinds. Editing also shows stored parts
  `b` and `c` and distinguishes empty, `0` and `1` for markers.
  Other rule windows show the full compatibility
  set and an unverified-field warning. See
  [Trial rule windows](./trials/rule-windows.md) for the complete verified
  configuration and compatibility boundary.
- Result-create cards may be expanded independently. Koiran ja kokeen tiedot is
  initially open, followed by Koe-erät ja ajoaika, Ansiopisteet,
  Tappiopisteet, Tulos ja huomautukset, Tuomarit, and Lisätiedot. Saving while
  continuing with another dog resets both the draft and presentation state
  back to Koiran ja kokeen tiedot. Card summaries only repeat entered display
  values and do not calculate result data.
- Lisätiedot groups follow the PDF domain order: Olosuhteet, Haku, Haukku,
  Metsästysinto, Ajo, and Muut ominaisuudet. The workspace does not reproduce
  the PDF matrix.
- Selected dog rows have PDF, edit, and result-delete actions.
- A missing workspace event is shown explicitly and never falls back to a
  different event.
- Deleting the final ordinary result leaves its event persisted and displays the valid
  empty-event state in the workspace.
- Explicit event deletion is offered only for an empty event and is enforced
  by both the server and database write. Successful deletion returns to
  `/admin/trials`; failed deletion remains on the workspace.

## Tests

- `apps/web/app/(admin)/admin/trials/new/__tests__/page.test.tsx`
- `apps/web/app/(admin)/admin/trials/[trialEventId]/__tests__/page.test.tsx`
- `apps/web/components/admin/trials/__tests__/admin-trial-event-create-page-client.test.tsx`
- `apps/web/components/admin/trials/__tests__/admin-trial-event-workspace-page-client.test.tsx`
- `apps/web/components/admin/trials/__tests__/admin-trials-page-client.test.tsx`
- `apps/web/components/admin/trials/__tests__/admin-trial-entry-actions.test.tsx`
- `apps/web/components/admin/trials/__tests__/admin-trial-selected-event-panel.test.tsx`
- `apps/web/queries/admin/trials/manage/__tests__/use-admin-trial-queries.test.ts`
- `apps/web/app/api/admin/trials/__tests__/route.test.ts`
- `apps/web/app/api/admin/trials/events/[trialEventId]/__tests__/route.test.ts`
- `packages/api-client/admin/trials/__tests__/create-admin-trials-api-client.test.ts`
- `packages/server/admin/trials/manage/__tests__/*`
- `packages/db/admin/trials/manage/__tests__/*`

Parity sample evidence for BEJ-81:

- `packages/db/admin/trials/manage/__tests__/fixtures/parity-samples.ts`
- `packages/db/admin/trials/manage/__tests__/search-trials.parity.test.ts`
- `packages/db/admin/trials/manage/__tests__/get-trial-event-details.parity.test.ts`

## When to update this doc

- Update this file when the trial summary or selected-event contracts change.
- Update this file when event list filters, navigation model, or row actions change.
