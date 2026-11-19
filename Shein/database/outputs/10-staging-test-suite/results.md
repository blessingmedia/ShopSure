# Synthetic PostgreSQL 18.7 results

**Status:** Passed locally on synthetic fixtures. **Owner / approver:** QA / engineering. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Local PostgreSQL 18.7 PGDG on x86_64 Ubuntu WSL and the checked-in runner. **Dependencies:** See integrated staging test list. **Open questions:** Live workload and recovery targets.

Run command: `PG_BIN=/path/to/postgresql/18/bin bash Shein/database/outputs/10-staging-test-suite/run.sh`. Exit code 0 on PostgreSQL 18.7 (Ubuntu 18.7-1.pgdg24.04+2).

- Two independent stock claim transactions competed for one unit. Exactly one held it. Subsequent expiry released a separate hold and remained idempotent.
- Concurrent redelivery of one verified observation returned the same receipt under the restricted posting role. Callback-only and wrong-currency evidence denied. A late verified receipt remained unapplied and created a resolution job. Direct posting-role stock writes and execution of its private helper were denied.
- Sealed header update and line deletion denied. Site mismatch, including a locally consistent operator/parcel/challenge at the wrong site, denied. QR repeat with same command returned the prior result, while a new command and a revoked grant denied.
- Bounded identity backfill examined four rows. First run inserted one subject. Repeat inserted zero.
- Reconciliation returned zero unmapped subjects, legacy amount mismatches, stock movement divergences, confirmed orders without receipts and receipts without journals on this fixture. Legacy tables were empty.
- Synthetic custom-format dump and restore matched **aggregate** order, receipt, journal, stock and custody fingerprints. Two orders were 1,050 minor units each. One was confirmed with an applied receipt and one expired with an unapplied receipt. Two USD ledger pairs totalled 2,100 minor units. Final stock balance was on hand 2, held 0, allocated 1. One custody release occurred.

| Local single-run SQL plan | Rows returned | Shared hits | Execution |
|---|---:|---:|---:|
| Catalogue eligibility, 10,000 generated products plus the base fixture, one retailer/location, no price join | 40 | 1,143 | 1.347 ms |
| Stock-location low quantity over the same fixture | 40 | 99 | 0.165 ms |
| Due-job selection, 10,000 generated jobs plus the exception fixture | 20 | 28 | 0.077 ms |

The plans used `catalog_feed`, `stock_location_work` and `jobs_due` respectively. The job query measured a single session, without pressure from competing workers. The benchmark excludes API serialisation, disk cold start, network and mobile rendering. No live query or VPS latency/capacity is established. Integrated staging, Paynow, device and offsite PITR scenarios remain pending.
