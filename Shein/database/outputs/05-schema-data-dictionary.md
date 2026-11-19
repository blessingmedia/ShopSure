# Target schema and data dictionary

**Status:** Proposed PostgreSQL 18 model. **Owner / approver:** Database modules / engineering and data owners. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Proposal SQL 010–050. **Dependencies:** Role and retention approvals. **Open questions:** Policy gate per module.

The DDL links below define every column, type, default, nullable flag, key, FK, check and index. The physical dictionary includes their exact definitions by relation. PK and UNIQUE indexes provide identity and enforce parent scope or idempotency. An FK prevents dangling references; composite parent keys prevent mismatches in retailer, order, SKU, site or currency. Plain foreign keys use NO ACTION by default. Use CASCADE only for subordinate data such as ephemeral children or profiles. Detach the optional Better Auth user link without deleting commerce subject history. Archive catalogue or invalidate eligibility rather than deleting referenced SKU/price rows.

**Conventions.** IDs denote stable entities; UUID defaults use core gen_random_uuid() for portability. Audit counters, sequence and revision bound one ordered stream. Time columns record a named event in timestamptz; created_at defaults to transaction time. Encrypted columns contain opaque enveloped ciphertext and key version managed by the server. Digests contain 32-byte SHA-256 or keyed digest where input is guessable or redeemable. Codes, titles and labels are bounded; names and descriptions have distinct display and internal meanings. State checks limit vocabulary; allowed transitions and aggregate predicates need the command path. Currency is uppercase ISO key USD or ZWG. The bounded minor domain guards arithmetic, and the pilot avoids zero-price lines. JSONB is restricted to typed optional display specs and compact job payloads. Product attributes, actor identity, stock, money and custody invariants remain relational.

| Table | Owner and write/query purpose | Lifecycle |
|---|---|---|
| subjects | Identity resolves verified text auth user to stable commerce ID | Detach auth; retain pseudonym while referenced |
| profiles | Identity stores optional display/contact and notification bits | Delete account-owned PII per approved workflow |
| consent_events | Privacy allocates version per subject/purpose and reads latest | Keep necessary consent proof, with bound policy |
| addresses | Customer profile CRUD scoped to subject, alias and service region | Retire and erase ciphertext when permitted; leave minimal historical reference |
| retailers | Control verifies merchant legal/trading identity and approval | Archive seller with transaction history |
| logistics_providers | Control registers courier company and activity | Deactivate while retaining assignments |
| locations | Catalogue logistics defines stock ownership and service region | Archive; never move a stocked location between tenants |
| pickup_sites | Collect scope uses validated pickup-kind location | Deactivate validated site |
| bins | Collect stores physical bin identity within site | Deactivate; keep active parcel references |
| role_grants | Trusted identity grants role/scope and revocation evidence | Revoke; retain reason and grant history |
| staff_invites | Identity creates one invitation challenge for approved scope | Purge unredeemed after expiry; keep resulting grant |
| assets | Media registers object metadata, access class, verification and TTL | Class-based expiry plus reference sweep |
| retailer_reviews | Control validates identity, evidence, terms and decision | Retain decisions and redact/purge evidence independently |
| categories | Catalogue defines explicit merchandising hierarchy and slug | Archive, validate cycle-free changes in command |
| brands | Catalogue canonical brand labels | Merge/archive with controlled referential update |
| colours | Catalogue canonical option vocabulary | Retain colour options referenced by SKUs |
| sizes | Catalogue scheme/code and presentation order | Retain options referenced by SKUs |
| products | Retailer draft and admin publish; feed cursor uses approved timestamp | Archive and retain revisions referenced by evidence |
| product_reviews | Control decision on exact product revision | Keep approval history |
| variants | Catalogue stable tenant SKU with colour/size and sellable flag | Deactivate, retain historical links |
| product_media | Catalogue orders safe public derivative associations | Detach when deprecated, collect unreferenced assets |
| import_jobs | Retailer import worker, gated by seller and request key | 30-day draft candidate; keep provenance needed for support |
| import_rows | Worker validates source line, links photo/SKU and resumes | Clear source detail after import review window |
| markup_policies | Admin/finance version flat and percentage rule | Immutable while referenced, retire effective policy |
| variant_prices | Checkout resolves explicit seller cost/rule over time | Immutable priced snapshots and provenance |
| promotions | Control scopes code, time, currency and use cap | Disable expiry; retain referred rule |
| carts | Customer current cart, aggregate version for race checks | Expire stale drafts; compact/retain IDs when bound to order |
| cart_lines | Customer quantity and save-for-later | Ephemeral child; clear processed personal contents |
| checkout_quotes | Checkout owns cart version, destination, discount and expiry | Expire unused; retain converted quote and separate sensitive address cleanup |
| quote_lines | Checkout freezes proposed currency/variant price composition | Deleted with unused quote; retained where converted |
| orders | Checkout owns customer, merchant, idempotency, deadline and price seal | Durable and pseudonymous |
| order_destinations | Fulfilment route/collection site from accepted quote | Detach route ciphertext after operational/legal need |
| order_lines | Checkout freezes immutable catalogue/price and quantities | Finance retention; shared return/custody references |
| order_events | Order state revision/audit without duplicate current timeline | Durable trail by order |
| promotion_uses | Checkout caps held/used discount by promo | Retain conversion proof and release unused holds |
| stock | Inventory per location and SKU, guarded availabilities | Reconcile/cycle-count, preserve history before archiving |
| reservations | Checkout tracks held/allocated/shipped units per order line and bin-independent location | Retain consequential transitions and history |
| stock_movements | Inventory source deltas and command idempotency | Durable append-only, reconcile balance |
| payment_accounts | Finance binds provider/merchant environment, currency and key alias | Deactivate; keep provider matching metadata |
| payment_attempts | Payment worker tracks initiation, provider ID, due status and protected link | Preserve meaning and remove obsolete locators |
| payment_observations | Payment evidence inbox, one canonical digest per source/attempt | Durable typed evidence; raw payload not stored |
| receipts | Verified external money and whether applied or suspense | Durable immutable proof |
| refunds | Finance support tracks approved outflow and provider proof | Durable refund evidence |
| ledger_accounts | Finance chart per currency and nullable retailer dimension | Retain stable reporting identity |
| ledger_events | Finance source idempotency and booking context | Append-only with corrections as new entries |
| ledger_transfers | Finance same-currency debit/credit pair | Append-only durable money evidence |
| settlements | Finance batches commitments and confirms bank reference | Retain status/evidence and review trail |
| settlement_items | Finance ties unique order contribution to retailer/currency batch | Immutable contribution ledger |
| parcels | Fulfilment aggregate of assignment/site/state and bin | Archive with custody records |
| parcel_lines | Fulfilment binds quantities to parcel/order/line | Retain packed contents |
| parcel_allocations | Fulfilment splits reservation quantities across parcel lines and records dispatch | Preserve dispatch and origin reconciliation |
| courier_assignments | Control assigns courier grant and provider with history | End rather than erase |
| custody_events | Fulfilment append-only chain with requested transition proof | Operational/dispute evidence |
| handover_challenges | Collect issues and consumes expiring site/parcel challenge | Delete expired unneeded digests; preserve event and used proof as policy requires |
| returns | Support and logistics coordinate return state | Persist resolution and linked finance |
| return_lines | Support compares original order line and inspection disposition | Persist accountable units |
| wishlists | Customer scoped saved collections | Delete when requested |
| wishlist_items | Customer product save and recency | Delete when parent is erased |
| collections | Retailer/merchandising curated product group | Archive or remove drafts |
| collection_items | Merchandising ordered product membership | Delete subordinate items on delete |
| outfits | Customer private or moderated published outfits | Privacy deletion unless retained for moderation dispute |
| outfit_items | Customer chosen SKU per named slot | Delete with parent |
| preferences | Discovery stores explicit preference per category | Delete on account closure or preference reset |
| lens_requests | Discovery consent-bound job/model and temporary private media | Purge source and request at approved expiry |
| lens_matches | Discovery ranked product references | Delete with request |
| customer_reviews | Moderation permits one verified order-line review | Publish/redact/delete according to policy |
| support_cases | Support ownership, status, subject and queue timing | Retain for case/dispute, remove unnecessary PII |
| support_events | Support case timeline, encrypted body and visibility | Retain while justified, attach evidence off DB |
| audit_events | Ops records actor/capability, subject, reason and correlation | Append-only and independent checksum export |
| jobs | Worker transactional outbox, lease fencing and retry | Bounded completed/dead; unresolved funds retained |
| legacy_links | Migration tracks source identity and digest per target type | Retain for compatibility and reconciliation |

**Deployment conventions.** Finance, custody and access history cannot follow the 14/28-day diagnostic retention. A FK to private address identity may outlive ciphertext; detach/remove the classified payload via a reviewed erasure migration. Before stock/custody activation, cap aggregate quantities under the order lock; FK and row checks cannot validate sums across rows. Category links require cycle detection. Import/source assets, reviews and support/lens evidence require analogous class/owner checks on attachment and read. Determine case sensitivity by approved display policy before normalising legacy names.

**Index rationale.** Published-feed and category keysets preserve order and avoid scanning drafts. Scoped order history uses customer/retailer + time + UUID. Expiry/reconcile/job indexes cover bounded outstanding batches. Role/cart/assignment/receipt/challenge partial unique indexes enforce one active row at its business boundary. Location/variant and movement-history indexes support cycle counting. Retailer review/import history, customer support/outfits and wishlist keysets support scoped timelines. Parcel site/order and courier queue support operational location/assignment work. Ledger debit/credit indexes support audit and balance calculation in each direction. Receipt refunds and retailer settlement queue support held money and reconciliation. Subject addresses are already covered by their composite unique key. Defer additional nonleading FK indexes until delete/update/check and workload evidence identify a need; many reference archived, nondeleted parents.

## Physical dictionary

The [foundation](09-proposed-migrations/010-foundation.sql), [commerce](09-proposed-migrations/020-commerce.sql), [payments/fulfilment](09-proposed-migrations/030-payments-and-fulfilment.sql), [operations](09-proposed-migrations/040-discovery-and-operations.sql) and [transaction kernels](09-proposed-migrations/050-transaction-kernels.sql) are the versioned, per-column physical dictionary. See [physical FK graph](04-physical.mmd) and the [integrity specification](07-orders-payments-inventory-proofs.md) for aggregate rules.
