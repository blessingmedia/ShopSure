# Database completion progress

**Observed:** 2026-11-19 (client local date; Africa/Harare)  
**Working branch:** `ops/database-completion-20261119`  
**Starting checkpoint:** `e50252ddfa5867d0bf6e0f044b71b966661baa28` (`ops/shadow-foundation-v2`)  
**Live database changes:** None

## 2026-11-20 live follow-up

- Git fetch completed; `HEAD` and `origin/ops/database-completion-20261119` both remain `b251918929e06e64601f93c538bd31b9554c24ee`. Worktree was clean.
- DbGate still connects to the `shopsure_db` PostgreSQL 18.7 writable primary. The redacted baseline remains 15 tables (9 `shopsure`, 5 `shopsure_auth`, 1 `shopsure_migrations`), 15 foreign keys, zero invalid indexes, 9,066,175 database bytes, no `ss_next`, and five matching legacy checksums.
- PostgreSQL settings observed: `max_connections=100`, `shared_buffers=128MB`, `wal_level=replica`, `archive_mode=off`, `archive_timeout=0`. This is a point-in-time settings capture, not a capacity or recovery guarantee.
- Easypanel shows the API and database services running. The API deployment history records image tag `shopsure-api:94973ec` deployed 19 November 2026 08:34:17 UTC; the UI did not expose an immutable image digest. No secret environment values were inspected.
- Easypanel database Backups page reports no backups and no backup actions. Resource limits are zero (unlimited); the database container console reported about 96 GB filesystem size, 7.8 GB used, 89 GB available, about 2% inode use, and a 65 MB `/var/lib/postgresql/data` directory. The data directory and container root resolve to the same `/dev/sda1` filesystem; this is not independent backup storage. These are container-visible figures, not host-wide mount inventory.
- The container console provided read-only `df`, `df -i`, and `du` output. No data or settings were changed. No authorised encrypted off-host backup destination is configured or visible in the inspected interfaces.

**Recovery gate remains blocked:** a fresh export cannot yet be placed in an independently authorised encrypted destination. No backup was created, so no restore or migration rehearsal was run.

## Verified

- The working tree was clean on `feat/staff-workspace-polish`; that branch was preserved. A separate completion branch was created from the stated shadow checkpoint.
- The Browse Relay status initially showed `paired-offline`, then `connected` on retry. The connected browser currently exposes zero tabs; no DbGate or Easypanel page was available to inspect.
- The four revision 2 candidate migration blobs match `shadow-v2-sha256.txt` exactly:
  - `011-foundation-shadow.sql`: `298d9e523fc017e7a7de2558aef4ba807ab91ea6ee8eddd5e094466b8cd497b5`
  - `021-commerce-shadow.sql`: `320728cf402f78f4e356a297964a96b0de9203c59500fefe00c5d79aaba223b2`
  - `031-payments-and-fulfilment-shadow.sql`: `eb6d73f0be788ce2fcf7ce92c77fdd582158aa0c6c9cc4c3b5f7e1966f7b7fe1`
  - `040-discovery-and-operations.sql`: `ef122e6a08043cf2e8edf657c21062f8e8ddc1c269eaad33231375a5955d58be`
- WSL has a running PostgreSQL 16 cluster and `psql`; no PostgreSQL 18 binaries or Docker command are installed. The corrected release regression requires exactly PostgreSQL 18.7 (`server_version_num = 180007`). No new PostgreSQL rehearsal was run against the incompatible 16 server.
- No SSH host alias/configuration or active SSH agent was found in the local inspection. No production credential or private key material was read or emitted.
- Read-only source inspection confirms the API still reads/writes the legacy `shopsure.*` schema; no `ss_next` integration adapter was found in the API source. Its Better Auth membership lookup is single-row per user, so it does not implement the proposed multi-role grant model.
- The current legacy checkout snapshots price from `base_minor + markup_minor` and immediately decrements variant stock. The Paynow initiation path stores the poll URL only after a successful response. If initiation is ambiguous, the order remains `awaiting_payment` with stock already deducted and no poll URL available to the reconcile endpoint. No automatic expiry/release path was found in the inspected API/migrations. These are source-review findings only; no runtime reproduction was performed.
- Legacy orders do not store an explicit currency. The candidate schema has currency-aware structures, but the API does not yet use them. This requires a policy and integration gate before historical or new payment amounts can be treated as commercially authoritative.

## Current gate

**Blocked before live reconciliation and recovery.** The current session has neither an authorized DbGate/Easypanel tab nor an approved database/VPS connection profile. Thus the live target, deployed API revision, current backup, separate-storage recovery artifact, and restored-source rehearsal remain unverified. Production DDL remains stopped.

The historical release notes describe prior synthetic PostgreSQL 18.7 results, but those are not a fresh rehearsal against a restored production source and do not satisfy the recovery gate.

## Exact next actions

1. Inspect the user-authorized DbGate and Easypanel tabs after they become available, run the read-only baseline, and record redacted evidence.
2. Establish a current independently stored backup and complete an isolated PostgreSQL 18 restore before any production DDL.
3. Rehearse the exact four hashed candidates against that restored source, then continue only through separately satisfied security, application, payment, fulfillment, and operational gates.

## Release status

**Not deployed.** No database, application service, grants, or migration ledger was changed. No restored-source test or live API authentication test was run in this session.
