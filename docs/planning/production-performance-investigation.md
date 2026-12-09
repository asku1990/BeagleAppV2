# Production performance investigation

Status (2026-12-08): waiting for a baseline from the Azure release containing
the PDF viewer and dog-profile HTTP status fixes. Those fixes were verified in
Vercel develop. No performance changes have been made. Keep performance changes
out of this release and review the first 2–3 days of Azure logs before choosing
what to optimize.

## What we know

These successful server-action durations come from an earlier analysis of the
original Azure log export. That export is available for independent
verification, but the investigation can use a fresh Azure log export from the
current release as its baseline. The original export is not attached to this
note. These figures are reference points, not release targets.

| Operation       |   N |     Mean |       P95 |      Max |
| --------------- | --: | -------: | --------: | -------: |
| Dog profile     |  88 |   988 ms | ~2,190 ms | 3,106 ms |
| Home statistics |   4 | 1,011 ms |         — | 1,978 ms |

The earlier summary did not report P50, P99 or failure counts. Four home
statistics samples are too few to characterize tail latency.

A later local development check used six warm requests per operation, excluding
one warm-up. These browser-measured times include framework overhead and are
not directly comparable to the production server-action logs.

| Operation                                              | Median |      Range |
| ------------------------------------------------------ | -----: | ---------: |
| Public profile document GET, time to response headers  |  83 ms |  54–178 ms |
| Missing profile document GET, time to response headers |  95 ms |  61–285 ms |
| Full dog profile action, time to read response body    | 193 ms | 180–274 ms |
| Home statistics action, time to read response body     |  83 ms |  57–112 ms |

The document GET timings do not isolate the new profile existence query. The
valid and missing requests render different content, so their difference is
not the cost of the new lookup.

## Investigation priorities

| Priority | Measure first                                                                                     |
| -------- | ------------------------------------------------------------------------------------------------- |
| High     | Ancestry database round trips and the profile's sequential base/sibling phase                     |
| Medium   | Public profile existence lookup, Prisma result size, home aggregations and browser cache behavior |
| Low      | Additional indexes unless a measured query plan shows a gap                                       |

## Dog profile

On 2026-12-09, three warm local requests for the same profile spent 101–106 ms
in the service. The base read took 48–55 ms, the sibling read 16–20 ms, and
16 ancestry reads took 29–32 ms in total. With one other profile loading
concurrently, the same profile took 162–222 ms; the base read rose to
103–127 ms and ancestry reads to 31–65 ms.

Before the ancestry optimization, 12 requests across two profiles on Vercel
develop spent 2.80–4.51 s in the service. Their 16–18 ancestry reads took
1.50–1.88 s in total. The base read took 0.76–0.89 s in six requests and
2.23–2.38 s in the other six. Repeat the same profiles after deployment to
measure the effect of this change separately from the base-read variation.

With the base-read diagnostic enabled locally, both profiles issued 66 SQL
statements per base read. This is a statement count for one Prisma `findFirst`,
not 66 sequential network round trips; the driver can run statements in parallel.

- The [page route](<../../apps/web/app/(public)/beagle/dogs/%5BdogId%5D/page.tsx#L10>)
  checks public visibility before rendering. The
  [existence query](../../packages/db/dogs/profile/public-dog-profile-exists.ts#L4)
  selects only the dog ID with `status: NORMAL`. For a public dog it adds one
  lookup to the document request; the browser still loads the full profile
  separately. For a missing public profile the page returns 404 before that
  full load. Measure this query separately from the profile action.
- The [base profile reader](../../packages/db/dogs/profile/get-beagle-dog-profile.ts#L35)
  loads the dog, display pedigree and descendants, then fetches siblings when
  there is enough information. The
  [profile service](../../packages/server/dogs/profile/get-beagle-dog-profile.ts#L174)
  waits for that reader to finish before starting show history, trial history
  and inbreeding concurrently.
- The [ancestry reader](../../packages/db/dogs/core/pedigree-ancestry.ts#L42)
  now walks the bounded pedigree in one recursive PostgreSQL read when
  ancestry is needed. It replaces up to 18 sequential batched reads on the
  public profile without changing the result shape or
  [depth](../../packages/server/dogs/core/inbreeding-ancestry-depth.ts#L1).
  Compare the ancestry read separately from the coefficient's CPU time.
- The nested [Prisma selection](../../packages/db/dogs/profile/internal/profile-base-query.ts#L6)
  and full result histories are other candidates. Measure statements, returned
  rows and response bytes before narrowing fields, changing fetch order or
  adding an index. The [schema](../../packages/db/prisma/schema.prisma#L211)
  already indexes the dog ID, parent IDs, status and birth date. The browser's
  [five-minute freshness window](../../apps/web/queries/public/beagle/dogs/profile/use-beagle-dog-profile-query.ts#L17)
  does not share results across users.

### Browser cache comparison

Use the same public profile and release for three cases: first visit in a fresh
browser context, reopening via in-app navigation in that same context within
five minutes, and opening in a separate fresh browser context. Keep the app
running between the first two visits so they use the same query cache. Record
time until profile data is visible, document/request timings where applicable,
and whether the profile action ran. A hard reload is a separate case because
it recreates the in-memory cache. Distinguish a browser-cache benefit from a
warm server or database connection before proposing a shared cache.

## Home statistics

- Each uncached [snapshot](../../packages/db/home/statistics/get-home-statistics-snapshot.ts#L24)
  runs eight aggregations, already started concurrently. The registered-dog
  count and youngest registered birth date repeat one eligibility predicate.
  If the measurements justify it, combine those into one aggregate and verify
  count/date parity, including dogs with multiple registrations and an empty
  dataset.
- Keep the existing definitions: entry totals include unlinked entries; the
  distinct-dog counts include only `NORMAL` dogs; date ranges come from events
  with entries. The [client cache](../../apps/web/queries/public/home/statistics/use-home-statistics-query.ts#L8)
  is browser-local. Consider a shared short-lived cache only if repeated
  cross-user requests are significant and the acceptable freshness is agreed.
  Preserve the snapshot's `generatedAt` and do not cache failures.

## How to resume after the Azure release

1. Collect a fresh 2–3-day log export from the current Azure release, use it
   as the new baseline, and confirm that PDF viewer server errors have stopped.
   The original export is optional and useful for a historical comparison.
   Redact secrets and personal data before sharing either export.
2. Record the deployed version and log window. For each operation, report the
   sample size (N), mean, median (P50), P95, P99 when the sample is large enough,
   maximum and failed-operation count. Mark percentiles unavailable for sparse
   samples. Count one action outcome per request; do not add service and action
   durations together. Keep profile document requests separate from profile
   actions and expected HTTP 404s separate from unexpected failures.
3. Join the dog profile action and service outcomes by `requestId`. The service
   success event's `timings` field records the base and sibling reads, show and
   trial histories, ancestry Prisma read count and elapsed time, coefficient
   calculation, and DTO mapping. The history and ancestry phases overlap.
   Ancestry read time is measured around Prisma calls and includes connection
   waits; it is not PostgreSQL execution time. Measure the profile document
   existence lookup and the home statistics aggregates separately if needed.
   To investigate the base read, set `BEAGLE_PROFILE_BASE_DB_TIMINGS=1` on the
   develop deployment and redeploy. The `timings.baseReadDb` field records the
   SQL statement count, per-statement PostgreSQL driver elapsed times, and
   separate checkout times for reused and newly opened connections. New
   connection checkout includes any pool wait and connection setup; it does
   not isolate the handshake. Query duration includes network and driver time,
   excludes pool checkout, and may overlap with other statements. The
   diagnostic does not record SQL text, arguments, or connection details.
4. If database time dominates, compare query plans on representative data and
   measure connection acquisition separately from execution. The
   [Prisma adapter](../../packages/db/core/prisma.ts#L1) uses a PostgreSQL
   connection pool; pool contention and missing indexes have not been
   established. Use the same data and warm/cold conditions for comparisons.
5. Improve one measured bottleneck at a time. No infrastructure scaling is
   supported by the current evidence.

## Acceptance criteria for an optimization

- Inbreeding coefficients, pedigrees and family relationships match the
  pre-change results on the same fixtures, including sparse and deep pedigrees.
- The same input data produces the same home statistics, including totals,
  distinct-dog counts and date ranges.
- Public visibility and access rules are unchanged. Public profiles return
  HTTP 200; nonexistent and `REFERENCE_ONLY` profiles return 404. Unexpected
  failures are not converted to 404.
- The targeted latency metric improves measurably on a comparable before/after
  workload. Agree on the metric and improvement target before the change.
- The change does not add unnecessary database work. Compare statement counts,
  execution time and, where relevant, pool wait or database load under the same
  concurrency. Keep the regression tests for the affected behavior.
