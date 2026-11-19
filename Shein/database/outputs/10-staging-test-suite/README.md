# Verification run

**Status:** Runnable with disposable local PostgreSQL; integrated and restored-staging scenarios pending. **Owner / approver:** QA and operations / engineering. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** SQL targets 010–070 and current API SQL 001–005. **Dependencies:** PostgreSQL binaries, Bash and a temporary local filesystem. **Open questions:** Full staging prerequisites.

**STAGING-ONLY TEST**

```bash
PG_BIN=/path/to/postgresql/18/bin bash Shein/database/outputs/10-staging-test-suite/run.sh
```

The script starts a new trust-authenticated cluster on a private socket in a mode-0700 temporary directory with TCP disabled and stops it on exit. It uses fixtures and leaves local result files, including a synthetic dump. Never pass a deployed database connection to the test runner. Record the source commit, PostgreSQL version, OS, UTC/Harare date, test case, input cohort, expected/actual result, exit code, duration, redacted plan and remaining risks. Inspect the evidence directory printed by the runner.

[Executed synthetic results](results.md) record the SQL runs and their limits.

| Staging scenario | Entry point, failure and success criteria | Status beyond local synthetic |
|---|---|---|
| Protected HTTP / scope | Two subjects, retailers, sites and courier grants. Switch persona/account, mutate foreign ID, query lists, media and exports, then revoke mid-operation. Deny with scoped error and unchanged rows. | Pending API integration and exact service grants |
| Better Auth and Expo | Verify actual 1.7.26 plugin introspection, Google/Apple account link and revoke. Launch old and current devices, force app kill around checkout and resume same intent. | Pending provider/staging |
| Checkout / stock | Race last unit; repeat at multiple locations and ordered multi-row baskets. Race expiry, payment and cancellation with a held order. Verify no deadlock over retry budget and all roll-ups match. | Basic SQL race passed; additional scenarios pending |
| Payments / settlements | Real sandbox init, callback replay, timeout, mismatch, expiry then capture, duplicate merchant ref and verified external charge. Refund by external evidence, detect second payout, compare provider/bank statements. | Core synthetic receipt covered; merchant sandbox and full finance pending |
| Fulfilment | Two scanners race same QR, rotated credentials, wrong scope, expired session, damaged parcel, precise order split and verified returns. One custody row and no excess line quantity. | Serial replay/cross-site/revocation covered; device and remaining states pending |
| Import and consent | Fail worker after row 68, stale lease completion, same source key different digest, and cross-retailer photo. Opt out mid-Lens request; private data unavailable afterward. | Pending command implementation |
| Baseline and migration | Restore comparable database; existing APIs usable through expand/validate. Restart backfill, simulate old writes and verify final delta and checksum. Dry-run index abort and forward-fix. | Synthetic expand and identity retry covered |
| Sizing and recovery | Benchmark low-stock and high-stock feed, ongoing reconciliation, lease queue, stock skew and capture race. Restore offsite base and WAL before/after chosen transaction; withhold WAL and verify release blocks. Compare financial, storage and custody proofs. | Synthetic plan and logical restore only |

Test provider operations in Paynow sandbox with approved credentials and disable all delivery of emails/webhooks/analytics from restored copies to real users.
