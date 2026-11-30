# Admin Dog Management

Developer notes for the admin dog management flow.

## Primary purpose

- The page is an admin-facing dog management workflow for search, create, edit, and delete.
- The main user task is to find a dog record and maintain dog identity details from one page.
- The list view shows a compact aggregated title-code field (`titlesText`) while preserving full title rows in the read model payload for edit workflows.

## Main files

- `apps/web/app/(admin)/admin/dogs/page.tsx`: route entrypoint for the page.
- `apps/web/components/admin/dogs/admin-dogs-page-client.tsx`: page composition and query wiring.
- `apps/web/hooks/admin/dogs/manage/use-admin-dog-form-flow.ts`: modal/form state + mutation orchestration.
- `apps/web/components/admin/dogs/dog-form-modal.tsx`: thin form modal shell and section composition.
- `apps/web/components/admin/dogs/internal/*`: dog form private section components.
- `apps/web/lib/admin/dogs/manage/dog-form-mappers.ts`: pure query-to-view-model and lookup option shaping helpers.
- `apps/web/lib/admin/dogs/manage/dog-mutation-flow.ts`: pure mutation payload normalization and error-key mapping.
- `apps/web/lib/admin/dogs/manage/dog-form-section-updates.ts`: pure immutable field update helpers for section-level edits.
- `apps/web/components/admin/dogs/delete-dog-confirm-modal.tsx`: delete confirmation modal.
- `apps/web/components/admin/dogs/dog-results.tsx`: dog result table/cards with edit/delete actions.

## Data flow

1. `AdminDogsPageClient` loads dog results with `useAdminDogsQuery`.
2. Admin dog search matches existing fields plus title row `titleCode` and `titleName`.
3. The page delegates modal/form state and submit/delete handlers to `useAdminDogFormFlow`.
4. Lookup queries for breeder/owner/parent/color options are enabled while the form modal is open.
5. Lookup response data and current form values are shaped via pure feature-local `lib` helpers before rendering `DogFormModal`.
6. `DogFormModal` delegates large form areas to private `internal/*` sections while keeping controlled form values in the parent flow.
7. Create/update/delete actions call admin dog mutation hooks, then rely on existing query invalidation behavior from those hooks.

## Kennels

The Kennels link opens `/admin/dogs/kennels`, which lists every stored kennel
name in the active language's alphabetical order, ignoring surrounding
whitespace. Admins can add a name once the initial list has loaded; the
app trims surrounding whitespace, preserves spelling, and uses the registry
importer's case-insensitive match to prevent duplicates. Adding a name refreshes
the kennel list and invalidates cached breeder searches in the dog editor.
Admin creates share a transaction lock. Writers that bypass this path are subject only to the
database's existing unique constraint on the stored spelling.

## Status-aware create and edit

- The existing form supports `NORMAL` and `REFERENCE_ONLY` identities in create
  and edit modes. New dogs default to `NORMAL`.
- Reference-only dogs require a valid primary registration but may omit a known
  name and one or both parents. When the name is unknown, the normalized primary
  registration is stored as the database-required internal fallback.
- All supplied fields remain available and are persisted for either status;
  reference-only status does not imply that other known details are discarded.
- Every save as `NORMAL` applies the normal-dog required-field and parent rules.
  Incomplete legacy normal dogs must be completed before unrelated edits can be
  saved.
- Status changes update the existing dog identity and registration. Changing a
  reference-only dog to normal requires the complete normal-dog validation.
- Parent lookup includes both statuses. Creating or editing a child links only
  explicitly selected existing parents and never creates a missing parent
  identity implicitly.

## Refactor boundary (BEJ-73)

- `AdminDogsPageClient` stays a composition shell.
- Non-UI form flow logic stays in feature-local hook/lib modules.
- `DogFormModal` remains presentational and receives prepared options/handlers as props.
- EK number and its optional assignment date are maintained as dog-level fields in the metadata section; they are not repeatable title rows. Create and update require an EK number when an assignment date is present and reject assignment dates after the current Helsinki business date.
- Admin create/update payloads include optional `colorCode`; the form lists only `SELECTABLE` `DogColor` rows in the active UI language.
- Existing hidden or legacy-unknown colors remain visible on edit and may be preserved, but cannot be newly assigned.

## Tests

- Form modal rendering: `apps/web/components/admin/dogs/__tests__/dog-form-modal.test.ts`
- Page-client wiring and option shaping: `apps/web/components/admin/dogs/__tests__/admin-dogs-page-client.test.tsx`
- Form-flow hook behavior: `apps/web/hooks/admin/dogs/manage/__tests__/use-admin-dog-form-flow.test.ts`
- Pure helper behavior: `apps/web/lib/admin/dogs/manage/__tests__/dog-manage-lib.test.ts`
- Server create/update validation: `packages/server/admin/dogs/manage/__tests__/*-dog.test.ts`

## When to update this doc

- Update this file when admin dog page composition responsibilities change.
- Update this file when admin dog form flow responsibilities move between component, hook, or lib layers.
- Update this file when mutation behavior or lookup option shaping semantics change.
