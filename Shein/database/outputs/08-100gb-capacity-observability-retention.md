# Capacity, storage, retention and performance

**Status:** Proposed budget and synthetic evidence. **Owner / approver:** Operations and privacy / owner. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Kit 02, service map, local plan, Zimbabwe statute and ZIMRA guidance. **Dependencies:** VPS telemetry and approved retention schedule. **Open questions:** Bucket vendor, counsel and RPO.

| Host allocation | Initial planning ceiling |
|---|---:|
| OS, system and container runtime | 15 GB |
| Container images/build cache and rollout overlap | 12 GB |
| PostgreSQL heap/index/TOAST | 25 GB |
| WAL burst and archive backlog | 10 GB |
| Maintenance/query temp and index build | 8 GB |
| Proxy/application/agent logs and local upload staging | 5 GB |
| Emergency free space and filesystem overhead | 25 GB |

These are proposed caps within the nominal 100 GB SSD, not measured usage or filesystem reservations. Translate to actual mounted bytes/inodes and usable headroom. Restores and long-lived images go off host. Measure host via df, df -i, docker system df and targeted du by mount; monitor database, relation and index sizes, pg_stat_wal deltas, replication slot retained LSN distance, WAL archive lag, temp bytes, dead tuples, longest transactions and queue age. Alert at 70% provisionally; page at 85% or when projected exhaustion is under 24h. Freeze imports, media generation and index builds first, then gracefully stop new checkout initiation before storage is unsafe while preserving verified reconciliation. Protect WAL and original bind. Fix archive/slot cause rather than deleting WAL. Rehearse on a separately size-limited staging volume.

Count preserved local Restic snapshots and their growth against actual usable volume. Admit heavy work only when free bytes and inodes cover measured peak WAL/reconciliation growth, the requested operation and emergency reserve. Stop large writes earlier if free space shrinks faster than a recovery window can restore.

**Storage.** Keep originals and compact derivatives in an off-volume object store. Store provider-agnostic immutable versioned key, digest, type, dimensions, owner and classification in PostgreSQL. Enforce content/size and image-pixel limits, MIME sniffing, file sanitation and EXIF stripping. Separate public catalogue derivatives from quarantined/private verification, returns and Lens objects. Presign exact short-lived key only after row-level application authorisation. Prevent cross-owner deduplication disclosures. Mark unreferenced expired assets in a transaction, delay deletion for restoration window, recheck references/holds and reconcile listing against metadata. Restore bucket versions and DB together.

Withdraw private access immediately when the purpose ends. The purge job locks the asset and captures hold state and object version before admitting irreversible deletion. Delay final deletion for the approved recovery/hold window, use version-specific requests and clear locator/digest in the retained tombstone. Reconcile races with legal hold before releasing the purge. Retain erasure and hold proof independently of the restored database and replay it before private access resumes. Backups, WAL and object versions have explicit expiry and restricted access.

Lens has an explicit live-store exception under SS-VIS-007/018. The proposed API removes the active object and request within the five-second acceptance window for deletion, denies repeat GET and purges retained images when consent is withdrawn. Use reauthorised private download for Lens or invalidate already-issued access immediately. Verify with an existing URL. Keep only a minimal independent erasure tombstone under the approved backup and legal-hold policy.

| Data class | Candidate retention and verification |
|---|---|
| Debug application / security diagnostics | 14 / 28 days respectively as draft. Rotate by byte cap/time and compress; verify oldest available events and replica/bucket expiration. No body, tokens, arbitrary identifiers, payment URLs or photos in logs. |
| Financial, order and tax evidence | ZIMRA reports at least six years for applicable tax records. Confirm trigger date, applicable entities/documents, dispute holds and deletion with counsel. General audit and custody retention based on dispute/operational/legal needs and documented cohorts. |
| Customer account and route PII | Current service need plus agreed dispute window; separate encrypted address/phone values, detach auth pointer and erase unnecessary route data once permitted. Finance pseudonymous history survives. |
| Private verification, cases and returns | Per evidence purpose and legal hold; approval and dispositions can outlast the underlying image. |
| Ephemeral cart, quote, import, invitations, Lens, jobs | Proposed 30 days abandoned cart/import, 7 days unredeemed invites, 24h Lens originals after completion with bounded failed-job maximum, 14 days completed jobs after dedup horizon assessment. Converted quote structure and still-needed dedup identity stay with order. Never expire unresolved payment/payout work. |
| Product/catalogue rows | Archive rather than remove referenced revisions. Private originals subject to consent and rights. |
| PostHog / GlitchTip | Minimise, sample and pseudonymise. Keep generic store available without tracking. Avoid identity/contact/session tokens in SDKs and error breadcrumbs. Approve regions, subprocessors, consent and deletion SLA. |

**Performance.** Benchmark catalogue at 100/1k/10k+ SKUs across sellers and realistic scarcity; compare browse cursor by publication/date and retailer stock by location and SKU. Also test dashboard lists, refund/custody queues, job leases, stock contention and return/settlement writes. Collect p50/p95/p99 with row counts, fresh/cold cache separately, errors, WAL per order, lock waits and plans. Use one connection budget derived from measured memory and headroom for restore/operations; current pool cap is 10 in a single API instance. Multiply per-pool limits by service replicas. Set statement, lock and idle-in-transaction timeouts, and confirm proxy pooling compatibility before adding a pooler.

The first synthetic feed run took 54.351 ms, with 64,060 shared hits and a top-N sort after 10,001 SKU lookups. The planner estimated 9 qualifying rows versus 1,940 observed. After analysing the joined dimensions, the final single-retailer feed eligibility run used the publication index and took 1.347 ms with 1,143 shared hits. The fixture used 10,000 generated products plus the base product, no price join and no network. Low-stock and due-job selection plans were also measured. Test a representative seller/location mix and projection staleness before adding an index, search service, cache or extension. [Synthetic results](10-staging-test-suite/results.md).

[ZIMRA record-keeping guidance](https://www.zimra.co.zw/domestic-taxes/corporate/record-keeping-explained) · [Zimbabwe Cyber and Data Protection Act](https://ictministry.gov.zw/assets/documents/Cyber-and-Data-Protection-Act-Chapter-1207.pdf).
