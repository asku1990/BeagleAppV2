# Production performance investigation

Status (2026-12-09): 1.2.5 shipped the single-query ancestry read. Azure 1.2.6
now includes the batched offspring and display-pedigree reads. The first
post-release Azure window shows fewer slow requests than the historical
sample. Monitor for 2–3 days before deciding whether to optimize siblings.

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

The December 9 Azure container export (00:00–08:53 UTC) recorded 13 successful
profile actions taking at least 5 seconds. The two slowest took 14.68 s and
18.97 s and finished within 0.31 s of one another. The faster of those same
profiles later took 1.53 s. The export did not include phase timings, so the
cause of those spikes is still unknown. It contained successful PDF generation
and no matching PDF server errors, but did not verify browser rendering or the
deployed version. There were no home-statistics action samples in that export.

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
| High     | Monitor Azure 1.2.6 request durations and errors against comparable pre-release windows           |
| Medium   | Public profile existence lookup, Prisma result size, home aggregations and browser cache behavior |
| Low      | Additional indexes unless a measured query plan shows a gap                                       |

## Dog profile

On 2026-12-09, three warm local requests for the same profile spent 101–106 ms
in the service. The base read took 48–55 ms, the sibling read 16–20 ms, and
16 ancestry reads took 29–32 ms in total. With one other profile loading
concurrently, the same profile took 162–222 ms; the base read rose to
103–127 ms and ancestry reads to 31–65 ms.

### Vercel develop results, December 9

The ancestry comparison used 12 successful requests before and 12 after
(six isolated requests and three pairs of concurrent requests per run).
The windows were 09:20–09:22 UTC before and 09:38–09:40 UTC after.
The public profile IDs were `cmuppaqc60sr4p0l9zmhylv1f` and
`cmuppe19p2blop0l9cpku7g3y`.

| Metric                              | Before |  After |
| ----------------------------------- | -----: | -----: |
| Ancestry database calls per profile |  16–18 |      1 |
| Ancestry read median                | 1.70 s | 0.19 s |
| Profile service median              | 3.66 s | 3.05 s |
| Browser profile action median       | 3.85 s | 3.40 s |

Both profiles kept the same inbreeding coefficients (0.00% and 0.17%), and
virtual pairing returned HTTP 200 after deployment. Ancestry took 100–200 ms
after the change; the concurrent show-history read took 375–394 ms in that run.
This is a develop comparison, not a measurement of the Azure rollout.

The separate base-read diagnostic (10:01–10:03 UTC on develop) found 66 SQL
statements per `findFirst` on the same profiles, both locally and on develop.
Statements can overlap.
On develop, base reads were 0.77–1.18 s when connections were reused and
2.20–2.79 s when new connections were opened. Typical driver statement
duration was about 93 ms, new connection checkout took about 560–770 ms,
and reused connection checkout reached 336 ms. These timings include network
and driver work; they do not establish PostgreSQL execution time or the cause
of the Azure spikes. The ~93 ms floor is a reason to check region placement
separately, not evidence that it is the cause.

### Batch public-profile offspring reads

A read-only local comparison used the same two profiles and five warm runs
per profile and variant. Both dogs had the same statement counts. The
variants omitted relations only for measurement; they were not served as
profile responses.

| Base read variant                   | SQL statements | Local median |
| ----------------------------------- | -------------: | -----------: |
| Full read                           |             66 |        23 ms |
| Without display pedigree            |             38 |      19.5 ms |
| Without offspring and its relations |             32 |        10 ms |
| Without both                        |              4 |         2 ms |

The offspring branches accounted for 34 statements in this sample, versus 28
for the display pedigree. The [replacement reader](../../packages/db/dogs/profile/internal/profile-offspring-query.ts)
starts with a scalar ID lookup in both parent roles and batches the remaining
work only for dogs with public offspring. The existing `baseReadMs` scope covers
the whole replacement.

On December 9, a local browser comparison used the legacy nested selection and
the batched reader against the same running dev server and database. The full
profile payload matched field for field on four legacy reloads each for
`cmuppekjh2kgqp0l97792wgfh`, `cmuppg7xa3ap6p0l9fxjifo4u`, and
`cmuppde7p21u6p0l9ajprkezw`. The middle profile had four litters and 19
puppies. Develop had different internal IDs for nine of those puppies;
the local comparison matched their IDs.

A separate local driver measurement counted base-read SQL statements over five
isolated browser requests per profile and version. Counts were identical in
every repeat. Medians exclude the first request when it opened new connections
(one request per version for `…2wgfh`).

| Profile  | Public puppies | SQL before | SQL after | Warm base median before | Warm base median after |
| -------- | -------------: | ---------: | --------: | ----------------------: | ---------------------: |
| `…2wgfh` |              0 |         66 |        33 |                 51.5 ms |                62.5 ms |
| `…ifo4u` |             19 |         66 |        39 |                   78 ms |                  70 ms |
| `…rkezw` |              0 |         66 |        33 |                   40 ms |                  38 ms |

After making the detail query authoritative for direct offspring membership,
three more isolated requests per profile returned the same SQL counts. The
timings in the table are from before that adjustment. The local times varied
across repeats and do not establish a latency improvement. The counts cover
the base read including offspring, not sibling reads, result histories, or
the ancestry read.

### Develop verification for 1.2.6

The display-pedigree comparison alternated the previous and new deployments,
with six isolated requests per version for each of the three profiles above.
All 36 profile actions returned HTTP 200 and the complete profile payloads
matched, including the three displayed generations. The
`identityAndPedigree` phase dropped from 32 to 5 statements. With both
optimizations, the whole base read went from the original 66 statements to
6 without offspring or 12 with 19 puppies. Browser action medians improved
by 0.35–0.47 s for two dogs and increased by 0.05 s for the third. The
concurrent-load and high-offspring row-count comparisons were not run.

The subsequent sibling diagnostic measured 17 statements in each of nine
develop requests. For the same dog (`…2wgfh`), sibling lookup took 389 ms
with reused connections and 970–973 ms when three new connections were
opened. This identifies a follow-up; it does not establish Azure's
connection behavior.

### First Azure window after 1.2.6

The December 9 export (14:52–17:17 UTC) contained 189 successful profile
actions and no logged profile errors. The P95 was 1.57 s, the slowest action
took 2.16 s, and none took 5 s or more. The two slowest requests spent
827 ms and 957 ms in sibling lookup. Detailed driver diagnostics were off
as planned. This short window and the earlier Azure spike sample cover
different traffic; they do not isolate the effect of 1.2.6.

### Other profile considerations

- The [page route](<../../apps/web/app/(public)/beagle/dogs/%5BdogId%5D/page.tsx#L10>)
  checks public visibility before rendering. The
  [existence query](../../packages/db/dogs/profile/public-dog-profile-exists.ts#L4)
  selects only the dog ID with `status: NORMAL`. For a public dog it adds one
  lookup to the document request; the browser still loads the full profile
  separately. For a missing public profile the page returns 404 before that
  full load. Measure this query separately from the profile action.
- The [base profile reader](../../packages/db/dogs/profile/get-beagle-dog-profile.ts#L41)
  loads the dog, display pedigree and descendants, then fetches siblings when
  there is enough information. The
  [profile service](../../packages/server/dogs/profile/get-beagle-dog-profile.ts#L105)
  waits for that reader to finish before starting show history, trial history
  and inbreeding concurrently.
- The [ancestry reader](../../packages/db/dogs/core/pedigree-ancestry.ts#L42)
  now walks the bounded pedigree in one recursive PostgreSQL read when
  ancestry is needed. It replaces up to 18 sequential batched reads on the
  public profile without changing the result shape or
  [depth](../../packages/server/dogs/core/inbreeding-ancestry-depth.ts#L1).
  Compare the ancestry read separately from the coefficient's CPU time.
- Sibling lookup is the next optimization candidate if slow requests recur.
  Full result histories can be investigated separately if they dominate. Measure
  statements, returned rows and response bytes before narrowing fields or
  changing fetch order. The [schema](../../packages/db/prisma/schema.prisma#L211)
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

To run the PostgreSQL pedigree fixtures, point
`DOG_PEDIGREE_TEST_DATABASE_URL` at a local test database.

1. Collect 2–3 days of Azure 1.2.6 logs and compare with the available
   pre-release windows. Use 1.2.5 as the baseline for the combined offspring
   and display-pedigree release where its logs are available. Leave
   `BEAGLE_PROFILE_BASE_DB_TIMINGS` unset in Azure and use the existing
   `timings` fields. Confirm PDF viewer behavior separately in the browser.
   Redact secrets and personal data before sharing exports.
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
   To investigate the base and sibling reads, set
   `BEAGLE_PROFILE_BASE_DB_TIMINGS=1` on the develop deployment and redeploy.
   In the same success event, `timings.baseReadDb` and
   `timings.siblingReadDb` separately record the SQL statement count,
   per-statement PostgreSQL driver elapsed times, and separate checkout
   times for reused and newly opened connections. `siblingReadDb` is present
   only when the sibling candidate lookup runs. New connection checkout
   includes any pool wait and connection setup; it does not isolate the
   handshake. Query duration includes network and driver time,
   excludes pool checkout, and may overlap with other statements. The
   diagnostic does not record SQL text, arguments, or connection details.
   `timings.baseReadDb.phases` breaks the base read into `identityAndPedigree`,
   `offspringProbe`, `puppyDetails`, `grandchildren`, and `coParents`. Each phase
   records elapsed wall time (`durationMs`), SQL statement count (`queryCount`),
   and new connection checkouts (`newConnectionCount`). A missing phase was
   skipped. Start the comparison with `…2wgfh` and `…ifo4u`, and group
   requests by new connections in the read being compared.
4. Compare query plans on representative data where database work dominates.
   Separate warm connection reuse from requests that opened new connections.
   Use the same data and concurrency for before/after runs. Leave pool settings
   and deployment regions unchanged during the comparison.
5. If slow profiles recur and sibling lookup consistently accounts for much
   of the latency, benchmark a separate sibling batching change. Compare full
   profile responses and latency on the same isolated and concurrent loads
   before merging. No infrastructure scaling is supported by the current
   evidence.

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
