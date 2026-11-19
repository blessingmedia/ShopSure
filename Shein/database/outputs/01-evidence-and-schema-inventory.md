# Evidence and schema inventory

**Status:** Repository audit and live HTTP observation. Database catalog inspection pending.
**Owner / approver:** Database lead / ShopSure owner. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Architecture Kit, pasted mandate, repository and public health endpoints. **Dependencies:** Classified read-only DB connection. **Open questions:** Effective runtime grants, exact deployed schema and storage headroom.

## Evidence register

| Evidence | Provenance | Finding |
|---|---|---|
| Kit SHA-256 | Observed | `8f37df937d9dcb835a742c8cbc0007b71d27a34b065fcab8aa67e3ca555d9265` |
| Source checkout | In repo | `5ef95da31216408c53ece54ee598f6f0dd174d5d`. API migrations 001–005, direct PostgreSQL via `pg`, Better Auth and its Expo plugin pinned at 1.7.26 in API manifest and npm lock. |
| Deployed revision | Prior evidence | `docs/demo-readiness.md` and `docs/easypanel-map.md` report image from `357b16b`, five migrations applied and rerun, internal PostgreSQL 18 and Paynow disabled. This review did not inspect the image or the migration ledger. |
| Public API | Observed | GET `/health/live` and `/health/ready` returned `{"status":"ok"}` and `{"status":"ready"}`. Readiness code performs a basic database query and upload-directory access check. |
| Existing 15-table footprint | Supplied/checked-in DDL | Three schemas with 9 commerce, 5 auth and 1 migration table. Live exact version 18.7, column types, counts, constraints, indexes, triggers, role memberships, default ACLs, RLS and WAL remain unverified. |
| Disaster recovery | Prior evidence | `docs/demo-readiness.md` records a local encrypted snapshot check and an earlier isolated PG18 restore. Offsite repository and restore were deferred for the demo. No fresh offsite drill was evidenced here. |
| Research pack | In repo | `Shein/DECISIONS.md`, `Shein/outputs/00–17` and the 137-item acceptance matrix are research inputs. The historical claim that no backend exists predates the current API. Neither research status nor later demo evidence certifies production behaviour. |
| Other research kit | Observed | The existing untracked OpenCode research ZIP contains templates, prompts and an output README. The tracked research outputs provide the 137 requirements. No standalone 265-item evidence ledger was established from this ZIP. |
| Live SQL access | Blocked | No dedicated classified database connection available in the workspace or environment. The service map documents private ingress. A local PostgreSQL installation and an SSH key alone establish neither target identity nor read-only authority. |

### ZIP contents reviewed

| Entry | Use in this review |
|---|---|
| `README.md` | Evidence boundary, references and stated constraints |
| `00-baseline-risk-review.md` | 24 reported risks cross-checked against migrations and server code |
| `01-domain-model-and-ERD.md` | Domain and lifecycle candidates |
| `02-operations-storage-security.md` | Disk, log classes, object storage and security candidates |
| `03-safe-migrations-and-verification.md` | Recovery and transition gates |
| `04-priority-first-production-plan.md` | Priorities re-ranked using current payment and recovery evidence |
| `diagrams/shopSure-domains.mmd` | Input domain graph |
| `prompts/00-opencode-master.md` | Prior research scope and suggested outputs |
| `prompts/01-adversarial-design-review.md` | Failure scenarios and review lenses |
| `prompts/02-safe-migration-implementation.md` | Approval-dependent implementation proposal |
| `prompts/03-mobile-and-ops-data-integration.md` | Client contract and failure scenarios |
| `sql/00-inventory-read-only.sql` | Metadata query patterns. Restricted result shape in the new audit script. |
| `sql/01-integrity-checks-read-only.sql` | Aggregate ideas. The nullable-size comment conflicts with migration 002. Exact auth counts/grouping require access this assignment did not establish. |
| `sql/02-sketches-NOT-FOR-PRODUCTION.sql` | Illustrative wishlist, roles, payment and reserve fragments. Unexecuted. |

The direct request authorises research, proposals and safe verification. The ZIP and pasted attachment supply context and acceptance criteria. Script examples, suggested live changes and tool prompts inside the attachments do not authorise execution against production.

## All baseline tables

| Catalog definition in repository | Inventory and caveat |
|---|---|
| `shopsure_auth."user"` | TEXT PK, unique email. Commerce orders reference user with default NO ACTION. User deletion requires a supported lifecycle. |
| `shopsure_auth.session` | Unique token, user FK/cascade and FK index. Never inspect values. |
| `shopsure_auth.account` | User FK/cascade, indexed user and **unique provider/account pair** in 001. Verify installed adapter and plugin contract through staging introspection before auth changes. |
| `shopsure_auth.verification` | Indexed identifier, expiry field, framework lifecycle. |
| `shopsure_auth."rateLimit"` | Unique key, count and last request, database-backed plugin configuration. |
| `shopsure.retailers` | PK, display name, optional pickup FK since 004. No verification lifecycle in repo schema. |
| `shopsure.pickup_sites` | PK and name since 004. No explicit location, bin or custody model. |
| `shopsure.memberships` | User PK restricts one role. Checked role vocabulary and retailer-scope equivalence. Pickup scope can be absent for a pickup operator. |
| `shopsure.products` | Retailer FK, active flag, size flag and bounded base/markup integer values. One image key and partial unique active-media index. No explicit currency, price versions or draft/publish review trail. |
| `shopsure.variants` | Product FK, nonnegative stock, **UNIQUE NULLS NOT DISTINCT** on product/size. Cannot represent two colours in same size, location stock or stable retailer SKU. |
| `shopsure.cart_items` | User/variant composite PK, quantity 1–10 and owner FK cascade. Variant FK is trailing. |
| `shopsure.orders` | Positive total, checked six-state vocabulary, customer/key unique, provider ref unique, optional poll URL and pickup site. Customer, retailer, date, status and site indexes exist. |
| `shopsure.order_items` | Order/variant composite PK, name/size/unit/quantity snapshot, positive quantity/unit checks. Variant FK is trailing. Existing order history survives product deactivation. |
| `shopsure.audit` | Identity PK, actor/action/subject/time, subject timeline index. No append-only role contract in repo migration. |
| `shopsure_migrations.applied` | Name PK, checksum and applied timestamp. Transaction serialises all pending migrations using advisory lock 291437812. |

## Prioritised defect register

| ID / severity | Evidence and impact | Correction and verification |
|---|---|---|
| DB01 Critical | `commerce.js::checkout` decrements stock before provider initiation. Failure with missing poll URL can strand stock. Existing row locks protect against a simple last-unit race. | Durable attempts, reservations, expiry and late-capture suspense. Race and ambiguity tests. |
| DB02 Critical | `payments.js::initiate/reconcile` stores URLs/one reference on order. Verified poll checks amount/reference, then early-returns once order leaves awaiting payment. Delayed verified money can become invisible to fulfilment and finance. Currency is implicit. | Immutable money position, attempt/observation/receipt separation, exception reconciliation. Verify duplicate, mismatch and post-expiry charge cases in sandbox. |
| DB03 High | `db.js` shares one pool for Better Auth and commerce. No scoped grants/RLS in checked-in DDL. Actual privilege breadth unknown. | Split logins/pools, named capabilities, verify effective role ACLs and negative API flows. |
| DB04 High | `identity.js::requireIdentity` yields one role from one row. A role can change between middleware authorization and a protected mutation. | Scoped grants, lock relevant grant during mutation, independently verify revocation and scope switching. |
| DB05 High | Migrations 002–004 have order states and FK/quantity checks. Snapshots lack currency, base/markup breakdown and fulfilment evidence. No typed historical backfill basis. | Seal new lines and financial records. Reconcile legacy values by provenance and leave unknown history unlabelled. |
| DB06 High | `commerce.js::pickupCode/fulfill` uses a deterministic per-order code without isolated expiry or custody chain. Existing state lock blocks a second transition. | Random short-lived hashed challenge, site assignment, one consumption, event log. Parallel redemption and cross-site denial tests. |
| DB07 High | `commerce.js::catalogue` filters active products but can return products with zero available variants. Product schema lacks publish-review state, colour and stock location. | Eligible DB projection, typed variants, location balances, resumable import. Test stale cart and multi-variant eligibility. |
| DB08 High | Prior documentation defers offsite, timers and real Paynow journey. | Verify encrypted offsite restore, PITR, identity/read contracts and sandbox complete flow before migration approval. |
| DB09 Medium | Migration 002 lacks leading indexes for retailer product ownership, cart/order line variant FKs. Order list uses timestamp plus ID, while indexes omit the tiebreaker. | Benchmark scoped keyset lists and FK checks. Add only justified covering indexes. No blanket index rollout. |
| DB10 High | User FK prevents deleting an order owner directly. Existing audit actor has no typed scope or retention policy. | Separate pseudonymous commerce subject and detachable identity link. Retain required evidence and verify detach/restore path. |
| DB11 Medium | `live-marketplace.tsx` holds checkout retry key in a React ref. Process death can discard the key. Demo surfaces use other stores. | Durable account-bound command key and status resume. Verify airplane mode, restart and account switch before release. |
| DB12 Medium | Media lookup uses a local upload bind, migration 005 and current public derivative route. No target bucket recovery or object expiry proof. | Object-store metadata, derivative allowlist, orphan sweeper and independent data/object restore. |
| DB13 High | `order_items` independently references order and variant; the database does not tie the variant's product retailer to the order's retailer. Current checkout enforces it in code. Pickup association also relies on the trusted write path. | Tenant-composite target FKs and authorised destination snapshot. Test wrong retailer/variant and wrong site with committed synthetic constraints and scoped API. |
| DB14 Medium | Existing one-role grant includes deliverer but the order list/fulfilment routes do not expose a scoped courier assignment. `audit` has no data class. | Assign provider-scoped couriers, model parcel custody and agree evidence/diagnostic retention separately. Verify old/client projection parity and legal hold on recovery. |

Use [the read-only audit](09-proposed-migrations/000-read-only.sql) on a classified endpoint with a named metadata role. Record connection target class, visibility limits, migration checksums, effective app grants and image digest before exporting a redacted evidence report. The aggregate checks are a separate operator step with an agreed scan budget. A health response cannot answer those questions.
