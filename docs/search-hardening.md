# Catalogue search hardening evidence

DR-191 and DR-206. Candidate application source `74ef2f23cd2b4c33570217cb6d60bfde1485f22d`. Runs used disposable, loopback PostgreSQL 18.7 on Windows with four logical CPUs available to Node and 7.9 GiB RAM. The production Contabo resource profile remains unverified.

## Search behavior and limits

- Native keeps the 250 ms debounce, normalizes equivalent input, waits for two letters or digits, cancels superseded or unfocused requests, and reuses 12 recent public results for 10 seconds. Only the active term can update the screen. The retry control respects server backoff.
- The API uses bound SQL parameters, name substring matching and UUID keyset ordering. Search defaults to 12 and tops out at 24 products, with a maximum of 32 variant previews per product and a 128 KiB response cap. In-stock variants take priority when trimming a preview. Product detail uses a fresh read and returns the complete existing variant response.
- Each API process admits at most four search DB reads and four browse/detail DB reads at once. These are separate limits against the existing 10-connection pool. Each catalogue SQL statement has a 750 ms local deadline. Search uses a process-wide bucket of 120 requests per second including cache hits, with 24 DB misses per second. This prevents the shared-IP penalty of a tight NAT-wide identity quota. Fair per-actor or per-client limits still need the verified proxy/identity path.
- Search coalesces identical in-flight misses, bounds waiters, and caches at most 128 public results for 10 seconds. Browse shares a small first page for five seconds. Product detail only shares concurrent in-flight reads. Cart validation continues to use PostgreSQL. Publisher changes outside this API are bounded by the short TTL. A publication endpoint needs explicit invalidation when introduced.
- Search overload returns 429 and browse/detail saturation returns 503, both with `Retry-After: 1`. Stalled SQL returns 503 and the connection is returned after rollback. Isolated integration verified forced PostgreSQL lock timeout and successful recovery on the same search. Control includes resident memory, active/rejected reads, hits, sharing, query timeouts and p50/p95/p99 for up to 128 recent search DB reads. These percentiles cover admission through transaction completion.

## PostgreSQL plans

The benchmark grows the same synthetic catalogue through 1k, 10k, 50k and 100k products, with three variants per product, a mix of names and 20% inactive rows. The SQL rewrite limits matching products before aggregating their variants. Representative single warm samples use the same 12-product page and search semantics.

| Products | Rare cotton tee buffer hits, original → bounded page | No-match execution, original → bounded page |
| --- | --- | --- |
| 1,000 | 3,288 → 999 | 1.0 → 0.8 ms |
| 10,000 | 3,225 → 789 | 4.9 → 6.6 ms |
| 50,000 | 2,489 → 740 | 45.2 → 46.5 ms |
| 100,000 | 2,121 → 1,151 | 65.3 → 64.2 ms |

A no-match search still touched 100,435 buffers at 100k. On isolated PostgreSQL with experimental indexes, the product-ID-only prefix, full-text and trigram-backed LIKE samples took approximately 1.4, 1.9 and 1.3 ms. Those samples exclude variant retrieval and use different matching semantics. The benchmark creates those indexes on its disposable database after the load run. The application keeps substring semantics and the schema-007 release contract. Category, size, colour and typo-tolerant search remain outside this contract.

## HTTP load on 100,000 products

Each simulated user took six paced public actions across browse, search and one hot product detail. The client and Hono shared the test host and used loopback. The historical percentiles below cover the full response body and combine successful and rejected requests. Pool waiting is sampled every 20 ms.

| Simulated users | Requests/s | HTTP 200 / 429 / 503 | p50 / p95 / p99 ms | Peak pool waiting |
| --- | --- | --- | --- | --- |
| 1 | 5 | 6 / 0 / 0 | 8 / 106 / 106 | 0 |
| 10 | 47 | 60 / 0 / 0 | 11 / 118 / 201 | 0 |
| 25 | 90 | 149 / 1 / 0 | 8 / 149 / 268 | 0 |
| 50 | 203 | 298 / 2 / 0 | 6 / 16 / 141 | 0 |
| 100 | 342 | 569 / 31 / 0 | 8 / 55 / 160 | 0 |
| 200 | 365 | 864 / 201 / 135 | 75 / 272 / 451 | 0 |

The earlier search-only guard reached a pool queue of 110 at 200 users. With both lanes protected, the comparable 200-user phase deliberately shed 201 search requests and 135 detail requests, reached five sampled pool connections and stopped escalation. In the separate 100-request search burst, 25 succeeded, 75 received 429 and sampled waiting remained zero. Recovery returned 200 with waiting zero. The 100-user phase saw 39 pool acquisitions across 600 HTTP requests. Peak combined API and driver RSS observed during the burst was about 245 MiB.

In a separate mixed check, three customers signed in through Better Auth and made six successful add/remove writes. The three adds competed with 25 distinct searches, of which 21 received 429. SQL confirmed exactly one owned row per customer before removal and zero remaining rows afterward. The longest confirmed cart operation took 1,243 ms on this host. A four-login rehearsal hit the existing single-address authentication rate limit, so the completed workload uses three sessions. These are short local runs. Distinct product mixes, a longer mixed soak, PostgreSQL CPU and disk I/O, and production resource budgets remain open.

Run `node apps/api/tools/catalogue-benchmark.mjs --load --mixed` with `SHOPSURE_BENCH_DATABASE_URL` pointed at a fresh disposable loopback database named `shopsure_benchmark`. It refuses other hostnames, database names, versions and existing ShopSure schemas. It exercises the real migration chain, emits JSON lines and binds the test API to loopback.

New load reports include separate counts and p50, p95 and p99 under `latencyMs.successful` and `latencyMs.rejected`. A group with zero responses has null percentiles. The ramp stops above 10% controlled rejections, when it has no successful responses, or when the successful-response p99 reaches 1,500 ms.

A reporting smoke on disposable PostgreSQL 18.7 with 1,000 products checked both buckets. A 25-request burst produced 13 successes with p50/p95/p99 of 95.6/121.3/121.3 ms and 12 HTTP 429 responses with 74.4/97.4/97.4 ms. Recovery returned HTTP 200, with zero sampled pool waiters. The smoke verified reporting and recovery on this host.

The current cache and concurrent-request sharing substantially reduced DB acquisitions in the measured run. Redis is deferred pending representative Contabo measurements and a need for shared cache or cross-replica admission. No Redis A/B or outage exercise was performed. DR-191 and DR-206 remain In Progress pending the wider directory and mobile acceptance, scoped rate limits, representative soak and verified production rollout.

## Production preflight, 24 November 2026

Easypanel showed one API task with limits of 1.5 CPU and 1,024 MiB. The running container reported four visible processors, about 6.65 GiB of host-visible available memory and 88 GiB free on the uploads filesystem. DbGate independently sampled four PostgreSQL client backends, including one active, out of a configured maximum of 100. These are point-in-time readings. CPU utilization, database query latency under representative traffic and sustained I/O remain open.

The standalone search candidate `5bcc2139ab6b97d6a8d77e040bc342592c16f2ae` on `ops/dr-191-production-search` applies the bounded catalogue read implementation to live API source `ef900b3`. The four admission/cache tests and the PostgreSQL 18.7 integration suite passed, including active-only results, cursor exclusion, a locked-table SQL deadline and HTTP 200 recovery. It preserves the existing default catalogue bound of 100 when a legacy client omits the page limit. Native search requests use 12 items. The candidate has no migration, staff changes or changes to the payment guard. It awaits a separate rollout after the proxy and representative soak review. Production synthetic load and Redis remain deferred.

## Cache freshness and mixed soak

Candidate `009aa79` clears public preview caches after a published price or image edit commits. Older in-flight reads keep their admission slots until they finish. They cannot refill the cache or serve a new reader. Five focused tests and the isolated PostgreSQL 18.7 integration test passed on both the integrated and release branches.

Run the existing benchmark with `--soak` and a fresh disposable loopback database to seed 10,000 products and run 12 paced browse, search and detail clients alongside three authenticated synthetic carts. The mode skips the earlier index experiments and ramp, with a 60-second deadline for public traffic.

On the local host, 648 paced reads completed in 37.6 seconds. Success p50/p95/p99 was 5.6/34.5/597 ms across 646 HTTP 200s. Two controlled detail 503s measured 16.3/28.5/28.5 ms. A separate 25-search burst inside the same run shed 21 with 429. All six cart writes succeeded and independent SQL confirmed no cart rows remained. Peak sampled pool connections/waiting were 10/1. Peak combined API and load-client RSS was about 152 MiB. Recovery returned 200 with no waiting connections. These are local measurements.
