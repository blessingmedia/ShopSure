# API and database recovery

Use the [ShopSure Ops runbook](https://github.com/blessingmedia/shopsure-ops/blob/main/docs/recovery.md) for database and upload restore commands.

The migration runner serializes execution in a PostgreSQL advisory-locked transaction and stores a SHA-256 checksum for each committed migration. A failed migration rolls back the complete run. On a checksum mismatch, compare the checked-out commit with the recorded database migration before editing. For an applied migration, ship a new forward-repair migration. Revert an application image only when compatibility with the applied schema is verified. Restore into an isolated recovery database before planning a cutover.

Keep an offline or password-manager copy of the Restic password. Losing every copy makes the encrypted backups unrecoverable.
