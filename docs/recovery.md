# API and database recovery

## 21 December production fulfilment cutover

The production inspection showed `shopsure_db` at migration `007` and an
API image without staff email recovery. The newer candidate has base
migrations `008`–`011`. Connected fulfilment and invitations additionally
require the matching SQL and restricted-role grants under `apps/api/tools`.
Stage those contracts on an isolated restore with the production migration
ledger and upload manifest before a live write. Keep QA hostnames, fixtures,
credentials and order records in QA.

Verify Operations courier and centre-scoped pickup invitations, denial of
privileged and cross-workspace invitations, redemption and audit, then trace
a new order through Studio, Operations, Courier and Collect. Check wrong-centre
and duplicate release handling on the matched deployment. Prior isolated
order `9082bad5` and synthetic SmartHandoff checks cover their tested settings.
Production fulfilment requires its own connected acceptance.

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

## Six-month support and release evidence

The support window starts at production acceptance. These are proposed targets for the release owner to approve with named coverage and alert recipients. Measure them in isolation before making customer commitments.

| Signal | Proposed target | How to measure |
| --- | --- | --- |
| API readiness | At least 99.9% over a rolling 30 days | Check readiness every five minutes. Record failed and missing samples separately. |
| Checkout outcome | At least 99.5% of eligible confirmation attempts reach a known result within two minutes | Count server failures and unknown outcomes. Track expected validation declines separately. Alert immediately on confirmed duplicate orders or negative stock. |
| Checkout latency | p95 below two seconds for the API confirmation step | Measure by currency and fulfilment method in isolated load tests. Exclude provider latency from this timer and track it separately. |
| Primary data recovery | Restore within two hours, with at most 24 hours of data loss | Measure database and upload restore times together from a separately stored encrypted backup. Confirm the age of the newest verified recovery point. |

Before release, run the existing CI and restricted PostgreSQL suites, verify a synthetic order across all authorized roles, independently restore the backup in isolation, and record the compatible rollback image. Tie evidence to the API commit, migration ledger, dashboard build and signed mobile version. Verify the alert path with a synthetic failure before relying on it.

During the support window, triage checkout or data-integrity incidents first, then access and fulfilment failures, then cosmetic defects. Record the incident owner, start time, customer impact, mitigation, recovery checks and follow-up. Review alerts and dependencies weekly, repeat the isolated restore at least monthly, and reassess the targets against observed results. Run the backup and rollback procedure again after changes to schema, storage or runtime roles. Follow the existing approval process for production actions and keep test data and secrets out of incident logs.

### 29 November release evidence

- The last independently recorded production database was PostgreSQL 18.7 with migrations 001–007. The last recorded API was `ef900b37d5c2ecbef699536010a8c9aedf6ad91c`, OCI manifest `sha256:b35111f4c92a2856d116a492ddc59e4bcf8bd56bab5364bf6fdc0026c55c7c7d`. Its recorded rollback is `e87d41006b7789a8e9d696524898c8f00758a3f3`, OCI manifest `sha256:96387dcc945fb45052536cf210440fc8ddebe0909520f85f921bcedec6e21b4d`. Re-read these from the running service and inventory live grants, role memberships, table ownership and RLS through the read-only production connection before release. The candidate inventory is available below.
- For the isolated candidate at `014302c23c13c4896d100bb65576d86894b26e50`, run migrations 001–007, load synthetic fixtures, and apply the following **Git blob** bytes in order under the fixture owner. Switch the API to a login that inherits `shopsure_runtime` and has neither superuser nor `BYPASSRLS`.

| SQL under `apps/api/tools` | SHA-256 |
| --- | --- |
| `runtime-role.sql` | `7c7cb2c16f2dc360ff632b4eda466930811344ebee36295a13f4d5fba55bbed7` |
| `pilot-checkout.sql` | `03b1674299e04b9999aa2f7bb0fb3f706727c3f4061aa78b7122c61dbec9bfc3` |
| `pilot-fulfilment.sql` | `96640c7f4fb48e34e7d8fc919c01d177df6ea40727d2432a6bb87a9c0c81febd` |
| `pilot-retailer.sql` | `4289f21d4d22e8895f75f3d0a8a2d341871414f2c89341b84ba34f3f2560435f` |
| `pilot-catalogue.sql` | `e64e45149c1ef65294da2e3cc0fd848a607f9963e014a017d057bf8857a9c932` |

- The isolated database forces RLS on `cart_items`, `pilot_orders`, `pilot_pickups`, `pilot_product_photos` and `retailer_applications`. Better Auth, legacy commerce and audit still rely on the shared API runtime grants. The service credential can set trusted transaction context and insert audit events. Treat the credential as part of the authorization and audit boundary.
- The separately staged `008_staff_sample_catalogue.sql` is in `422cf890033af1ef4b548963041a052ac314da87` and hashes to `ff6aa40079c9cc06a205250fc8288b83d83bd1ef9b4b9d2cfd0eb184c24750e0`. Rehearse it alone on a verified production restore before approval. An older migration runner rejects an unknown 008 ledger entry. For an approved application rollback after 008, keep the ledger and customer records, start only a schema-compatible rollback image, and verify readiness and authorized reads before sending traffic back.
- The 29 November production readiness probe returned HTTP 200 and exposed no revision. To obtain independent recovery evidence, identify a verified encrypted Restic snapshot that includes the database dump and upload tree. Restore both to fresh isolated resources, match the live migration ledger and upload manifest, and test a compatible API against both restored resources before exercising the proposed migration and rollback. The [Ops recovery runbook](https://github.com/blessingmedia/shopsure-ops/blob/main/docs/recovery.md) has the restore commands.
- The smallest path to the 15 December date is isolated acceptance with synthetic data and disabled Paynow and Resend. The loopback APK covers supervised handset acceptance. Real-user testing beyond the tethered handset still needs an authorized isolated API with HTTPS and a separately configured candidate. Production-backed testing requires the independent encrypted database **and upload** backup by the 15th and a verified recovery before release. The 18 December backup target leaves production release gated.
