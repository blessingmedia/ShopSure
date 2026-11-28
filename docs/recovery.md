# API and database recovery

Use the [ShopSure Ops runbook](https://github.com/blessingmedia/shopsure-ops/blob/main/docs/recovery.md) for database and upload restore commands.

The migration runner serializes execution in a PostgreSQL advisory-locked transaction and stores a SHA-256 checksum for each committed migration. A failed migration rolls back the complete run. On a checksum mismatch, compare the checked-out commit with the recorded database migration before editing. For an applied migration, ship a new forward-repair migration. Revert an application image only when compatibility with the applied schema is verified. Restore into an isolated recovery database before planning a cutover.

Keep an offline or password-manager copy of the Restic password. Losing every copy makes the encrypted backups unrecoverable.

## DR-195 pilot release gate

1. Record the running API image digest, compatible rollback image, PostgreSQL version and applied migration checksums. Inventory the runtime role and policies using read-only catalog queries.
2. Restore the independent backup and required uploads into an isolated PostgreSQL 18.7 environment. Confirm the ledger, application readiness and access with test identities. Keep restore evidence and checksums with the release record.
3. Pin the proposed API commit and exact SQL bytes. Rehearse the approved order, runtime role, access checks and rollback on that restore. The committed pilot SQL under `apps/api/tools` is the disposable CI candidate. Run it in dependency order as recorded in [the pilot handoff](staff-live-continuation.md).
4. Record explicit approval before applying any production migration or privilege change. Confirm production revision, readiness and authorized workflows after cutover. For an application rollback, use the recorded compatible image and retain orders and audit data. A data restore follows the separately approved recovery procedure.

The 18 December backup target falls after the 15 December pilot. Schema-dependent acceptance requires earlier recovery approval or an authorized isolated pilot.

The [PostgreSQL 18.7 CI rehearsal](https://github.com/blessingmedia/ShopSure/actions/runs/46192483657) restored a synthetic schema-007 dump, matched its migration ledger and catalogue fixture, and passed the restricted-runtime suite on the restore. DR-195 still requires a separately stored production backup and an authorized restore from that backup.
