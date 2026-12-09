# Beagle Dog Profile

Developer notes for the public beagle dog profile feature.

## Primary purpose

- The page is a dog-centric detail view.
- The main user task is to inspect one dog's identity, lineage, and results.

## Main files

- `apps/web/components/beagle-dog-profile/beagle-dog-profile-page.tsx`: top-level page composition
- `apps/web/components/beagle-dog-profile/beagle-dog-profile-page-container.tsx`: query state, loading, and error handling
- `apps/web/components/beagle-dog-profile/dog-profile-details-card.tsx`: identity and basic metadata
- `apps/web/components/beagle-dog-profile/dog-profile-titles-card.tsx`: dog title rows
- `apps/web/components/beagle-dog-profile/dog-profile-lineage-card.tsx`: parent links and pedigree tree
- `apps/web/components/beagle-dog-profile/dog-profile-shows-card.tsx`: show results
- `apps/web/components/beagle-dog-profile/dog-profile-trials-card.tsx`: compact trial preview
- `apps/web/components/beagle-dog-profile/dog-profile-trials-laaja-page.tsx`: dedicated dog trial results page
- `apps/web/components/beagle-dog-profile/dog-profile-siblings-card.tsx`: sibling list from one birth litter
- `apps/web/app/actions/public/beagle/dogs/profile/get-dog-profile.ts`: public profile action
- `packages/server/dogs/profile/get-beagle-dog-profile.ts`: service-level profile mapping
- `packages/db/dogs/profile/get-beagle-dog-profile.ts`: DB profile assembly entrypoint

## Data flow

1. Before rendering the profile page, the route checks the dog ID and public
   status. Missing and reference-only dogs use the route's HTTP 404 response.
   The page container fetches full profile data through the public profile
   query/action path.
2. The server dogs profile service combines:
   - base dog profile data from the dogs DB profile module
   - show rows from the shows domain
   - trial rows from the trials domain

   The base reader checks public visibility, then looks up direct public offspring
   in both parent roles. If any exist, it loads row details, the next generation,
   and co-parents in batches before applying the existing litter grouping rules.
   The displayed three-generation pedigree reads distinct ancestor records in
   one bounded query and rebuilds each branch in its original position.

3. Profile sections appear in this order: details, titles, trials, shows,
   pedigree, siblings, and litters. Details and pedigree are always shown;
   the other sections appear only when they have data.
4. The compact trial card stays as the preview, and `Kokeet laaja` shows the full dog-scoped trial rows on a dedicated page. Detailed `Kokeet laaja` behavior is documented in `docs/features/trials/ajokokeet-laaja.md`.
5. Siblings are resolved in DB from one reliable birth litter.
6. Public inbreeding is calculated at read time from current pedigree data rather than from any stored legacy percentage.

## Current contract rules

The public dog profile contract includes:

- basic identity fields
- parent and pedigree data
- `shows[]`
- `trials[]`
- `titles[]`
- `color`
- `offspringSummary`
- `litters[]`
- `siblingsSummary`
- `siblings[]`

Show rows include the event city as `eventCity`; the UI displays it after the
date and uses `-` when it is missing, matching the public show search.

Current note:

- grouped litter data is already part of the profile contract and backend mapping
- title rows are stored and rendered as structured row data (`awardedOn`, `titleCode`, `titleName`)
- `inbreedingCoefficientPct` is derived dynamically from current pedigree ancestry in the public profile read path
- dog colors come from the multilingual `DogColor` lookup linked by `Dog.colorCode` and render in the active Finnish/Swedish locale
- legacy codes without a known name render as a localized unknown color with the original numeric code
- the UI renders litters as grouped pentue blocks with summary counts, co-parent links, and puppy profile links
- each litter uses the shared desktop/mobile listing pattern instead of a custom flat row list
- puppy and sibling rows include registration number, name, sex, color, EK number, trial count, show count, and litter count
- siblings use the same row columns/pattern as litter puppy rows, without litter-group blocks

## Sibling resolution rules

Siblings are resolved from the profile dog's own birth litter using:

1. `Helsinki business date (birthDate day) + sire.id + dam.id`
2. fallback when one parent id is missing: parent registration number (same primary registration normalization as litters logic)
3. if a reliable litter identity cannot be formed, return no siblings

Additional sibling constraints:

- exclude the profile dog itself
- order siblings by registration number ascending, fallback by name ascending

## Litter grouping rules

Profile offspring is grouped into litters using:

1. Helsinki business date (`birthDate` day) + co-parent ID
2. With no co-parent ID, use the primary registration number if available.
3. If either the date or co-parent identity is missing, keep the puppy in its
   own synthetic litter.

Check both parent roles regardless of the profile dog's sex. For puppies
linked through the dam role, the co-parent is the puppy's sire; for puppies
linked through the sire role, it is the puppy's dam. Deduplicate by puppy ID,
preferring the dam-role match when it provides a co-parent.

Ordering:

- litters newest first
- puppies inside a litter sorted by registration number ascending
- fallback puppy sort by name ascending

## Render rules

- Keep the page header focused on dog identity: name and primary registration number
- keep details and lineage always visible as separate cards
- render titles as a separate card after details when `titles.length > 0`
- render siblings/litters/shows/trials only when the corresponding arrays contain rows
- render the laaja trial page from the same dog-scoped trial rows as the compact card
- keep `Kokeet laaja` reachable from the profile as the expanded trial view
- keep `Kokeet laaja` trial-row, era-row, PDF-link, and `YHTEENVETO` rules in `docs/features/trials/ajokokeet-laaja.md`
- on `Kokeet laaja`, keep eräkohtaiset tiedot hidden by default and reveal only
  compact `TrialEra` recap rows from a section-level toggle; do not render dense
  `TrialEraLisatieto` values in the default laaja view
- keep unknown/missing data visible as explicit fallback values instead of collapsing the row unpredictably
- parent links should remain the primary navigation path inside pedigree/profile content
- render siblings as one flat list card (same columns as litter puppy rows)
- render offspring as litters, not a flat child list
- place the siblings card after lineage
- place the litters card after siblings and before shows/trials
- inside each litter, render puppy rows with the same desktop/mobile responsive result split used elsewhere in the app
- apply in-place reveal for long sections: first 5 litters, first 10 shows, first 10 trials, with independent show more/show less state per section
- keep copy-to-clipboard actions operating on full datasets, not only currently visible rows
- use global link style tokens from `beagleTheme` (`textLink` and `entityLink`) for entity navigation links
- use shared identity text composition helper `renderRegistrationNameText` where profile UI renders combined `registration + name` content

## Error and loading behavior

- unknown dog ids render the profile not-found state
- other fetch failures render the generic error panel
- loading uses skeleton placeholders at header and card level

## Tests

- profile page rendering: `apps/web/components/beagle-dog-profile/__tests__/beagle-dog-profile-page.test.ts`
- action contract: `apps/web/app/actions/public/beagle/dogs/profile/__tests__/get-dog-profile.test.ts`
- DB grouping/mapping: `packages/db/dogs/profile/__tests__/get-beagle-dog-profile.test.ts`
- service mapping: `packages/server/dogs/__tests__/service.test.ts`

## When to update this doc

- Update this file when profile card composition changes.
- Update this file when the dog profile contract changes.
- Update this file when litter grouping, ordering, or render rules change.
