# Ajokokeet laaja

Developer notes for the public dog-specific `Kokeet laaja` page.

## Purpose

- Show all public AJOK trial rows for one dog on a dedicated page.
- Keep the compact dog profile trial card as the preview and use this page for detailed inspection.
- Mirror the v1 dog-specific `Kaikki koetulokset` view where practical, including the `YHTEENVETO` block below the trial rows.

## Data flow

1. The web route `/beagle/dogs/[dogId]/kokeet-laaja` uses the same server-side visibility check as the dog profile. If the dog is missing or not public, the page returns 404 before loading `/api/beagle/dogs/[dogId]/trials`.
2. `packages/server` resolves the dog identity and dog-scoped trial rows.
3. `packages/db` loads summary source rows for the selected dog and grouped `KOKO ROTU` aggregates.
4. `packages/server` builds the `BeagleDogTrialsSummaryDto`.
5. `apps/web` renders the trial rows, optional era rows, PDF stack link, era stats, and `YHTEENVETO`.

The public trial result is formatted in `packages/server` from the stored prize code and status. An interrupted entry with a result keeps that result and adds `(K)` (for example `Beaj 0 (K)`); withdrawn and excluded entries keep the existing `L` and `S` markers. The compact dog trial card and the trial event detail list use the same formatting, including their copy-to-clipboard output.

The dog profile only links to `Kokeet laaja` when trial rows exist. The direct page/API path still returns a valid empty summary for public dogs with no trials.

## LT/Era Stats

The stats line mirrors the v1 line before `YHTEENVETO`:

`Koekäyntejä(LT): 17(15) kpl, Koe-eriä: 29 kpl, Ajoonjohtaneita eriä: 23 kpl (79.3%), Ajominuuttien ka: 69.09 min.`

Rules:

- `Koekäyntejä`: selected dog's total trial row count.
- `(LT)`: selected dog's trial rows with at least one era row.
- `Koe-eriä`: total era row count across the selected dog's trials.
- `Ajoonjohtaneita eriä`: era rows where `ajomin` is present.
- `Ajoonjohtaneita eriä (%)`: driven era count divided by total era count, rounded to one decimal.
- `Ajominuuttien ka`: average `ajomin` over driven eras, rounded to two decimals.

The server calculates these stats from already loaded dog trial era rows. The stats line is omitted when the dog has no era rows.

## YHTEENVETO groups

The summary is rendered below the trial rows. The `YHTEENVETO` card header can show the v1-style LT/era stats line before the grouped averages. Each group uses the same filter for the selected dog row and the `KOKO ROTU` row.

| DTO field         | V1 heading       | Filter                                                                     |
| ----------------- | ---------------- | -------------------------------------------------------------------------- |
| `allTrials`       | Kaikki kokeet    | all trial rows                                                             |
| `drivenTrials`    | Ajoon johtaneet  | `yva > 0`                                                                  |
| `noPrize`         | Ei palkintosijaa | `pa = "0"`, excluding `LUOPUI` and `SULJETTU`                              |
| `prizePlacements` | Palkintosijoille | `pa IN ("1", "2", "3")`, excluding `LUOPUI` and `SULJETTU`                 |
| `interrupted`     | Keskeytyneet     | `pa IN ("L", "S")` or `huomautus IN ("LUOPUI", "SULJETTU", "KESKEYTETTY")` |

`pa` is the legacy AJOK prize/result code from the imported trial entry. The dog row is omitted for a group when the selected dog has no matching rows. The `KOKO ROTU` row can still render for that group.

The groups can overlap: a `KESKEYTETTY` entry with `pa = "0"` counts in both `Keskeytyneet` and `Ei palkintosijaa`. A `KESKEYTETTY` entry with a recorded prize placement counts in both `Keskeytyneet` and `Palkintosijoille`.

## Aggregate Rules

| Column      | Rule                                                                   |
| ----------- | ---------------------------------------------------------------------- |
| Count       | number of rows in the group                                            |
| Pisteet     | average of `piste`; missing values count as `0` for v1 parity          |
| Haku        | average of `haku`; missing values are ignored                          |
| Haukku      | average of `hauk`; missing values and `0` are ignored                  |
| Ajotaito    | average of `yva`; missing values and `0` are ignored                   |
| Hakulöysyys | average of `hlo`; missing values are ignored                           |
| Ajolöysyys  | average of `alo`; missing values are ignored                           |
| Mi          | average of `pin` only for `trw_range_2005_2011`                        |
| PMi         | average of `pin` only for `trw_pre_20020801` and `trw_range_2002_2005` |

`KOKO ROTU` aggregates are calculated in the database with grouped SQL and `ROUND(AVG(...), 2)`. Dog-specific aggregates are calculated in `packages/server` from the selected dog's source rows and formatted with two decimals in the UI.

The MI/PMI split follows the current v2 trial rule-window mapping. Do not change the rule-window behavior while working on presentation or documentation fixes.

## Layer Ownership

- `packages/db`: persistence queries and grouped `KOKO ROTU` aggregates using outcome codes supplied by the server.
- `packages/server`: outcome codes shared by both summary rows, dog-specific grouping, aggregate DTO shaping, and empty-summary fallback.
- `apps/web`: rendering order, labels, responsive table layout, copy/link controls, and local UI state only.

`packages/server` defines the outcome codes used to classify withdrawals, exclusions, and interrupted trials. `packages/db` uses those codes as SQL parameters. The web layer renders the resulting groups.

## V1 Parity Notes

- The v1 reference is the dog-specific `Kaikki koetulokset` / `YHTEENVETO` behavior, not the admin-only yearly listing summary.
- V1 shows the summary below the result rows, with dog and `KOKO ROTU` rows under each group heading.
- Small numeric differences can exist when v2 source data or rule-window interpretation differs from v1 legacy SQL.

## Tests

- DB aggregate query coverage: `packages/db/trials/__tests__/repository.test.ts`
- Server summary grouping and mapping: `packages/server/dogs/profile/internal/__tests__/beagle-dog-trials-summary.test.ts`
- Server page/API behavior: `packages/server/dogs/profile/__tests__/get-beagle-dog-trials.test.ts`
- Web rendering: `apps/web/components/beagle-dog-profile/__tests__/dog-profile-trials-laaja-page.test.ts`
