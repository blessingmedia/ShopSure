# Live database expansion operator record

> Historical preflight at d4f1f0b. See the [revision 2 candidate](shadow-v2.md) for the corrected sequence and current release gates.

**Status:** STOP for production DDL. **Recorded:** 2026-11-19 Africa/Harare. **Source:** `docs/postgresql-production-architecture` at `8f8b1fafe96daddb4a619523bbba4c941689cb40`, confirmed as the remote tip for this run.

The attached release pack has four files and SHA-256 `bdb1b92523fe259cff4c9977a8dc2a2770a7b40064f6450d1fc4851281f77ba9`. Use its two DbGate SQL files as read-only evidence inputs. The pack's prompt and runbook describe prerequisites and do not provide deployment approval. The source SQL remains byte-for-byte unchanged. The tracked API migration files and migration-runner implementation match the version at the documented live image revision `94973ec` by repository comparison. The running container digest must still be independently captured.

## Release decision

| Gate | Observed evidence | Decision |
|---|---|---|
| Source and plan | Remote architecture tip equals pinned source SHA. Source defines 23 + 15 + 18 + 15 tables and 32 explicit indexes, apart from constraint indexes. | APPROVE source identity |
| Actual private target | Service map identifies private Easypanel service `shopsure_db`. No private profile, saved SSH alias or accessible DbGate session was available here. PostgreSQL exact version, target identity, live tables/indexes, resolved roles and migration hashes remain unobserved. | STOP |
| Live API revision and health | GET `/health/live` and `/health/ready` each returned HTTP 200. Service map records `94973ec` and its image digest. Current task did not inspect the running container. | APPROVE health only, STOP digest evidence |
| Live backup and restore | Existing docs describe an encrypted local snapshot and a historical restore. No new separate-storage export, independently retrieved backup, backup ID/checksum or isolated live-source restore was observed. | STOP |
| Restored-source rehearsal | Operator needs actual restored production data and the effective migration/runtime grant map. A synthetic role is only a SQL check. | STOP |
| Inert shadow scope | Pinned 010 declares `ss_next.subjects.auth_user_id REFERENCES shopsure_auth."user"(id) ON DELETE SET NULL`. The synthetic PostgreSQL 18.7 rehearsal observed two internal triggers installed on the legacy parent. Scope fails even with empty shadow tables. | STOP |
| Owner authorisation | No separately recorded authorisation extending to the observed legacy-table trigger side effect. No production DDL, data write, grant or deployment occurred. | STOP |

## Executed local verification

Local PostgreSQL 18.7, x86-64 Ubuntu WSL, private socket and fresh synthetic legacy schema. Applied the pinned legacy 001–005 and created an empty migration ledger for catalog shape. Applied only 010–040 as a non-superuser synthetic role with database CREATE, auth schema USAGE and REFERENCES on the auth ID. Both supplemental metadata scripts passed with psql stop-on-error. Same-session advisory lock acquisition, verifier visibility and release all succeeded.

| Schema | Before tables / indexes | After tables / indexes |
|---|---:|---:|
| shopsure | 9 / 19 | 9 / 19 |
| shopsure_auth | 5 / 12 | 5 / 12 |
| shopsure_migrations | 1 / 1 | 1 / 1 |
| ss_next | 0 / 0 | 71 / 186 |

Per-file cumulative shadow table counts were 23, 38, 56 and 71. The shadow was empty and had zero invalid indexes, unvalidated constraints, shadow routines or user-defined triggers. The synthetic runtime role had no shadow schema USAGE or CREATE. Both legacy readiness SQL probes succeeded under that role. No application login against a restored live copy was performed. The internal trigger count on `shopsure_auth."user"` increased from 10 to 12 with `RI_FKey_setnull_del` and `RI_FKey_noaction_upd` for `subjects_auth_user_id_fkey`. The legacy catalog comparison increased from 306 to 308 items and its digest changed. No 050–080 SQL ran during this verification.

## 1. DbGate live preflight

1. Select the already approved private profile for the Easypanel production database, confirm the private route and verified TLS settings where the connection crosses a network. Confirm the database name and cluster with its operator before using application-derived names. Do not open a database port. Use a named metadata login that can read the migration ledger and catalogs. Do not copy credentials or session rows into the evidence.
2. In the DbGate SQL editor, execute the attached `01-DbGate-PREFLIGHT-READ-ONLY.sql` as one script and save every result grid privately. Confirm `EXPECTED_DB`, PostgreSQL major 18, writable primary status for the intended DDL target, no existing `ss_next` namespace, and the exact observed table, index, ownership and migration counts. Compare every 001–005 name/checksum with the [manifest](source-sha256.txt). An unexpected existing object or a missing/mismatched ledger entry requires reconciliation. The repository's 000 SQL includes psql metacommands, so use the attachment in DbGate.
3. Run [metadata and effective roles](01-DbGate-metadata-and-roles.sql) in the same approved profile. In a private editor substitute independently confirmed API, Better Auth, intended owner and backup role names. Role labels may identify the same principal. Check inherited roles, SET ROLE paths, global default ACL and event triggers. Intended owner needs database CREATE and only the required legacy auth schema USAGE and id REFERENCES for the pinned 010. Verify direct and inherited runtime shadow access is absent, including if runtime is a superuser or member of the owner role. Record legacy catalog SHA-256 for same-database before/after comparison, names and counts of actual constraints/indexes, internal Better Auth trigger list, and active extensions. Use a private schema-only dump to compare definitions if the narrow catalog digest leaves an unexplained delta.
4. On the approved VPS/Easypanel inspection surface verify available bytes and inodes on the actual data and backup volumes. Capture the running API task's release revision and immutable digest without dumping its environment. For Docker, read `docker inspect --format '{{.Image}} {{.Config.Image}}' "$SHOP_API_CONTAINER"` on the confirmed running task, then `docker image inspect --format '{{.Id}} {{json .RepoDigests}}' "$SHOP_API_IMAGE_ID"`. A local-only image may have an empty RepoDigests list. Compare its immutable ID and deployment revision via the release record. Repeat both health requests and retain HTTP status/time. A public 200 proves reachability/readiness only.

## 2. Live logical export and locked-down restore

The source is the confirmed live database, the destination is an approved encrypted volume on a separate recovery host and the repository is an approved encrypted offsite target. The existing local Ops Restic repository is not a substitute. The backup role must read every required relation, sequences and large objects and have appropriate RLS visibility. Do not add grants on production to work around a backup failure without explicit approval.

Operator command template, executed on the recovery host after configuring named libpq services, approved storage and credentials through their protected channels:

```bash
set -euo pipefail
umask 077
: "${SHOP_RELEASE_EVIDENCE:?Select an approved encrypted directory on the separate recovery host}"
archive="$SHOP_RELEASE_EVIDENCE/shopsure-$(date -u +%Y%m%dT%H%M%SZ).dump"
PGOPTIONS='-c default_transaction_read_only=on' pg_dump --dbname='service=shopsure_live_backup' \
  --format=custom --lock-wait-timeout=5s --file="$archive"
sha256sum "$archive" > "$archive.sha256"
pg_restore --list "$archive" > "$archive.toc"
restic backup --tag shopsure-live-shadow -- "$archive" "$archive.sha256"
```

Require a successful dump exit with no unexplained warning. The dump service must match the confirmed target; if exact source row-count comparison is required while writers are active, export a repeatable-read read-only snapshot in a private coordinator transaction and use `pg_dump --snapshot` and a counts-only session importing the same snapshot. End the coordinator promptly. Do not publish raw database, object manifests or login names. Keep archive, checksum and TOC in the protected evidence location. Record UTC start/end, backup ID, encrypted repository identity, byte count, and a redacted checksum in the release record. The existing Ops runbook's `--no-owner --no-privileges` restore is useful for content recovery but is not a grant rehearsal.

1. Retrieve the identified offsite snapshot to a fresh encrypted path on the recovery host with `restic restore "$SHOP_BACKUP_ID" --verify --target "$SHOP_RESTORE_EXPORT_DIR"`. Verify the retrieved archive against its private SHA-256.
2. Prepare a fresh PostgreSQL 18 cluster on the approved recovery host, on a private Unix socket or equivalent isolated network, with no production outbound routes, callbacks, mail, payment secrets or deploy agents. Provision only the required role names and verified memberships/ACLs as isolated role replicas, with staging-only credentials where authentication is needed. Keep native related assets and test API server isolated as well.
3. Verify that `service=shopsure_restore` resolves to that isolated destination and an empty database. Restore using `pg_restore --exit-on-error --single-transaction --dbname='service=shopsure_restore' "$SHOP_RETRIEVED_ARCHIVE"`. Preserve owner/grant semantics by recreating required isolated roles. Verify source/restore ledger, object lists, constraints, indexes, extension versions, exact counts and representative private integrity aggregates. Diff grant maps. Record the actual digest, time, tool exit codes and restore fingerprint. A logical restore establishes logical recoverability for the snapshot. Retain and label independent PITR evidence per the [release runbook](../outputs/11-backup-restore-deployment-runbook.md).

## 3. Isolated replay and approval boundary

Rehearse exact 010, 020, 030 and 040 only on the verified restore using the intended least-privilege owner. Save the before inventory and scopes, capture version, time and content hashes, then run one file at a time and stop on SQL error. Check the [shadow verifier](02-DbGate-shadow-scope.sql) after each file, and run the attached `02-DbGate-POST-EXPAND-READ-ONLY.sql` at completion. Verify all shadow rows are absent, projected counts 23 / 38 / 56 / 71, valid indexes, no unauthorized ACLs, zero user-defined shadow routines/triggers, and stable legacy schema and grants. Run old API live/ready routes and test Better Auth login, session and logout on the isolated image. A synthetic readiness SELECT does not satisfy the app smoke. Capture the parent-table RI trigger delta explicitly. The strict shadow-only gate requires **zero** legacy trigger additions. To move forward, scope the FK to a separately reviewed slice or obtain explicit reviewed approval for the exact existing-table trigger effects. Either route requires an approved artifact and restore rehearsal first.

### Execution procedure after approval

This is the procedure for a **future cleared gate**, not an instruction to apply the currently blocked files. Require the matching approved SHA/content, approved pre/post catalog effects, verified restorable offsite backup, recorded role checks and explicit owner approval for the scoped window.

Extract the approved Git objects for release rather than applying a text-editor or line-ending-converted copy. For the current evidence only, `git archive --format=zip --output=shopsure-pinned-review.zip 8f8b1fafe96daddb4a619523bbba4c941689cb40 Shein/database/outputs/09-proposed-migrations` produces the candidate folder for inspection. Check individual extracted hashes using `Get-FileHash -Algorithm SHA256 -LiteralPath <file>` against the manifest. Use the corresponding approved SHA and manifest if the scope decision changes the candidate.

1. Pause release automation and other schema operators for this approved window. On the approved private connection start a fresh, session-pinned SQL editor. Obtain the same advisory key used by the legacy migration runner with `SELECT pg_backend_pid(), pg_try_advisory_lock(291437812::bigint) AS acquired;`. If false or the editor cannot guarantee a single backend, stop. Use a private psql session with `-X -v ON_ERROR_STOP=1` as the preferred alternative, using a single invocation with successive `-f` arguments and guard SQL. Never take the lock across separate psql connections.
2. On the same backend, verify the PID and held lock in the scope verifier immediately before each file. In DbGate, use the editor's full-script mode on the verified file only, with autocommit outside its embedded BEGIN/COMMIT and errors visible. Confirm output terminates in a successful COMMIT. Never auto-run a later file after error, rollback, unknown connection result or scope mismatch. Capture per-file SHA, times, result, schema counts, authorization and legacy digest/allowlisted differences. If the SQL editor releases or switches connections, stop and reconcile from the database before resuming.
3. On failure, inspect the last committed state and release the lock or close the session after rollback of any failed transaction. Preserve existing objects and all source rows. Do not rerun the first file on a partly expanded target, remove legacy objects or write the application migration ledger by hand.
4. On success, repeat both read-only metadata scripts, the attachment post-verifier, old API health and authenticated smoke using approved test identities. Confirm runtime shadow access remains as approved. Release the lock with `SELECT pg_advisory_unlock(291437812::bigint);` in the same session and archive the completed release record.
5. Only after verified shadow deployment, prepare the migration-adapter PR that checks exact SQL hashes and reconciles pre-existing production state without replaying it. Subsequent API/worker work stays behind an off feature flag and retains legacy authority until verified fencing and compatibility. Preserve unsettled charge routing by original intent.

## Separate later gates

| SQL | Review disposition |
|---|---|
| 050 | Separate trigger/routine DDL release. Rehearse lock footprint, constraint validity on actual admitted data, grants, denial, atomicity and concurrency. It modifies shadow objects and enables behaviour. |
| 055 | Separate DBA approval for cluster roles and function ownership. Prove effective role inheritance, fixed search paths and execute-only separation from callback intake. |
| 060 | Separate bounded data migration. Coordinate concurrent signups and final anti-join. Keep text user IDs and cursors private. Do not infer role grants. |
| 070 | Read-only but expects the shadow schema and may examine order/stock aggregates. Schedule it against reviewed cohorts after expansion. |
| 080 | Separate non-transactional concurrent index operation, only after plan evidence and progress/failure strategy. |

**Immediate task:** Execute the read-only preflight from an approved private DbGate session and return the redacted result. Keep 010 on hold pending the scope decision.

[PostgreSQL 18 pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html) · [pg_restore](https://www.postgresql.org/docs/18/app-pgrestore.html) · [Advisory locking](https://www.postgresql.org/docs/18/explicit-locking.html).
