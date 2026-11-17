# 17 — Pilot vertical slice plan: Catalog Studio bulk import → approved eligible feed

**Status:** Proposed plan. **No implementation is authorised by this document.** Owner approval of this slice and its decision dependencies is required before any code is written, and code must then live in a new scoped branch — never in `Shein/` documentation.
**Owner / approver:** ShopSure owner (slice approval); product owner (scope); backend lead (architecture); QA lead (tests); data protection reviewer (imported data and image rights).
**Updated:** 2026-11-17.
**Sources:** repo inventory at baseline `6e7ca42` (Stage 0); `14-source-audit.md` §5 (reuse licences); `15-owner-decision-brief.md` §4 (dependency-scoped gates); `10-acceptance-matrix.md` (137 requirements); `06-commerce-journeys.md`; `packages/core/studio/domain.js`, `apps/web/src/studio/CatalogProvider.jsx`, `apps/web/src/studio/ProductEditor.jsx`, `apps/web/src/studio/persistence.js`.
**Dependencies:** Existing single-product Studio and feed code. New dependencies (PapaParse, Sharp) require owner approval. No selected ADR is changed.
**Open questions:** §13 — especially the "one real order" trade-off and whether a demonstration date imposes a deadline.

---

## 1. Baseline: what actually works and what is missing

This section is the honest starting point; everything below is design, not current behaviour. Evidence is from the read-only repo inventory at `6e7ca42`.

### 1.1 Works today (local demo only)

| Capability | Evidence | Boundary |
|---|---|---|
| Cart validation, integer-cent pricing, reservations, status gates, pickup credentials | `packages/core/domain/commerce.js:3-124`; `smartHandoff.js:85-803`; `collect.js:88-185,634-773` | Pure client logic + local/demo state; no authoritative server |
| Demo checkout with honest copy | `packages/core/demo/native.js:191-270` — `payment: "DEMO_NO_PAYMENT"`; `CheckoutScreen.jsx:134-137,307-310` | "No money was processed" — not a real order |
| Single-product Studio editor, drafts, local moderation | `ProductEditor.jsx:228-576`; `CatalogProvider.jsx:238-331`; `studio/domain.js:16-102`; `persistence.js:1-79` | IndexedDB/local snapshot; direct publication blocked pending ShopSure review (`domain.js:40-45`) |
| Local image type/size/pixel validation | `persistence.js:48-79` | Data URLs on one device; no durable media store |
| Product filters and an eligible-feed concept | `Products.jsx:33-52`; feed/eligibility logic across `apps/web/src` and `apps/mobile/src` | Local eligible/discoverable rules, not server-authoritative |
| Extensive demo tests | 113 web + 15 core + 54 mobile + 97 Playwright specs (static counts, not executed) | Cover the demo; no `SS-*` requirement has a test run |

### 1.2 Missing for a real end-to-end feature

No backend/API/database/migrations; no real identity (Google/Apple `configured: false`, `authMock.js:1`); no payment provider or webhook; no durable media; no authoritative stock/pricing; no CSV/XLSX **import** (all CSV references are export only); no server moderation/publication. The unauthenticated local endpoint `/_shopsure/demo-state` (`apps/web/dev/sharedDemoStore.js:10-47`) is demo transport, not an API.

**Consequence:** "one real order" is not a small slice here — it requires SL-01 through SL-04 (server core, identity bridge, order projection, payment), at least four owner decisions (Q-06-01, D-ARCH-03, D-06-01, D-PAY-01), merchant credentials and a test environment. It is the **largest** remaining slice, not the smallest.

---

## 2. Slice selection and the brief's conditional

The brief (§65) says: *"If checkout/auth/payments are already incomplete, prioritize an even smaller one real order slice to stabilize Tuesday's demonstration. Do not create a second parallel commerce engine just to build Catalog Studio."*

**Recommendation: adopt the default Catalog Studio slice, and explicitly reject "one real order" as the smaller option — with evidence.**

| Option | End-to-end value | New decisions needed | New infrastructure | Assessment |
|---|---|---|---|---|
| **A. Catalog Studio bulk import → approved eligible feed** (recommended) | Retailer can load many products; moderation gate; only approved/stocked/deliverable items reach the guest feed | None of the eight for a local/demo-first slice; Q-06-01 only for customer-visible final pricing | Reuses existing Studio/feed; PapaParse + Sharp pending approval; optional local DB adapter | **Smallest genuinely end-to-end slice**; matches default candidate; reuses code |
| B. One real order | A customer pays and an order is authoritative | Q-06-01, D-ARCH-03, D-06-01, D-PAY-01 (+ TTL) plus signed gate map | Backend, PostgreSQL, auth bridge, Paynow credentials, CI integration env | **Not smaller** — it is SL-01–04; cannot stabilise a near-term demo without all of the above |

For a near-term demonstration, Option A can be shown honestly as a **local demo** (import → dry run → drafts → approval → eligible feed) without pretending money moved. Option B cannot be shown as "real" at all until its infrastructure and decisions exist; faking it would contradict the product invariants. **Do not build a second commerce engine**: this slice extends the existing Studio/feed, it does not replace the demo cart/checkout.

---

## 3. Scope

### 3.1 In scope (P0 of the slice)
1. CSV import (and `.xlsx` read via a chosen library, pending approval) of up to 100 SKU rows with variants and an image batch reference.
2. Column mapping + validation: duplicate SKUs, invalid/missing prices, missing sizes, mismatched image filenames, unsafe files, size caps.
3. **Non-destructive dry run** producing a row-level report; commit to drafts only on explicit action.
4. Resumable, idempotent import (idempotency key; repeat upload is a no-op or a stated version bump).
5. Images attach to the correct products; unmatched photos go to a manual review queue.
6. Draft → Submit → Approve enforcing retailer ownership and ShopSure policy (reuse `studio/domain.js`).
7. Approved + stocked + deliverable items appear in the generic customer feed; out-of-stock/invalid items do not.
8. Tests for tenant isolation, rejected/malicious imports, partial failure, recovery, low-data conditions and 100-SKU performance on an Android device (targets to **measure**, not claims).

### 3.2 Out of scope (explicit)

Real checkout, server-authoritative pricing, payment, real auth, notifications, fulfilment/QR, Lens, personalisation, VPS deployment and analytics SDK installation. Nothing here upgrades `SS-*` rows to Verified — see `10-acceptance-matrix.md` §6.

---

## 4. Architecture — modular monolith with portable adapters

The slice is implemented as modules behind adapter interfaces so the local/demo build can later be swapped for a PostgreSQL-backed server without rewriting business rules. This honours ADR-02 (portability) and the "no second commerce engine" rule.

```mermaid
flowchart LR
  A[Retailer Studio UI<br/>existing ProductEditor/Products] --> B[Import module<br/>parse, map, validate, dry-run]
  B --> C[Studio domain<br/>existing status/approval rules]
  C --> D[Catalog repository ADAPTER]
  D --> E1[Local adapter<br/>IndexedDB + demo store - NOW]
  D --> E2[PostgreSQL adapter<br/>server - LATER, not this slice]
  C --> F[Feed eligibility projector<br/>derived, read-only]
  F --> G[Customer feed - generic, existing UI]
  B --> H[Media adapter<br/>local validation NOW / Sharp - pending approval]
```

Text alternative: the retailer Studio UI calls a new import module; the import module feeds the existing Studio domain's status rules; all persistence goes through a catalog repository adapter with a local implementation now and a PostgreSQL implementation later; a read-only feed eligibility projector publishes approved/stocked/deliverable products to the existing customer feed; media goes through its own adapter. Business rules are never duplicated in the adapter or the UI.

**Invariant:** the feed projector is the *only* path from catalog to customer-visible feed. Direct writes to the feed are forbidden, which also protects the "no unapproved/out-of-stock products in feed" product invariant.

---

## 5. PostgreSQL table plans (design for the later adapter; not created in this slice)

These are proposed schemas for the production-oriented adapter. The local slice persists equivalent shapes in IndexedDB/demo store. All money is integer minor units. `sub` is a UUID if `auth.uid()` is used (see `14` §4.1).

| Table | Key columns | Purpose / constraint |
|---|---|---|
| `catalog_import` | `id uuid pk`, `retailer_id uuid not null`, `idempotency_key text unique`, `source_format enum('csv','xlsx')`, `file_sha256 text`, `dry_run boolean`, `status enum`, `created_by uuid`, `created_at`, `started_at`, `completed_at`, `summary jsonb` | One row per upload; `UNIQUE(retailer_id, idempotency_key)` makes repeat upload idempotent; `file_sha256` detects identical files |
| `catalog_import_row` | `id uuid pk`, `import_id fk`, `row_no int`, `raw jsonb`, `mapped jsonb`, `status enum`, `error_codes text[]`, `product_id uuid null`, `updated_at` | Row-level errors and retry; `UNIQUE(import_id, row_no)`; partial failure is per-row, not per-file |
| `product_draft` | `id uuid pk`, `retailer_id uuid`, `sku text`, `status enum`, `price_cents int`, `currency char(3)`, `stock_qty int`, `attributes jsonb`, `media_refs text[]`, `version int`, `approved_by uuid`, `approved_at`, `moderation_note text` | Extends the existing product shape; `UNIQUE(retailer_id, sku)`; status enum aligned to `studio/domain.js:2-9` |
| `import_media` | `id uuid pk`, `import_id fk`, `filename text`, `sha256 text`, `storage_key text`, `matched_product_id uuid null`, `review_state enum` | Unmatched images enter manual review; never auto-published |
| `feed_eligibility` (VIEW) | derived from `product_draft` | `WHERE status='published' AND stock_qty>0 AND deliverable=true AND policy_ok=true`; the only feed read source |

**RLS / tenant isolation:** every table carries `retailer_id`; policies scope to the authenticated retailer and restrict `iss` if multiple issuers are trusted (`14` §4.1). Moderators get read across tenants with an audited reason, never silent cross-tenant writes. The current client-grants anti-pattern (`platformAccess.js:2-20`) must not be carried into the server adapter.

**Migration & rollback:** additive migrations; the local slice writes equivalent JSON so no live migration is required in the demo. Rollback = feature flag off; nothing is published to the feed.

---

## 6. State machines

### 6.1 Import job

```mermaid
stateDiagram-v2
  [*] --> Received
  Received --> Validating
  Validating --> DryRunReady
  DryRunReady --> Importing: operator commits
  DryRunReady --> Discarded: operator cancels
  Importing --> Completed
  Importing --> PartiallyFailed: some rows invalid
  Validating --> Failed: file-level error
  PartiallyFailed --> Importing: retry failed rows
  Failed --> Received: upload corrected file
  Completed --> [*]
```

Text alternative: `received → validating → dry_run_ready`; from `dry_run_ready` the operator either commits (`importing`) or discards. `importing` ends in `completed` or `partially_failed`; partially failed jobs may retry only failed rows. A file-level error yields `failed`, which restarts with a corrected file. Dry run never mutates drafts.

### 6.2 Import row
`pending → mapped → valid | invalid | warning`. `invalid` → `quarantined` → (manual fix via existing `ProductEditor`) → `pending` on re-run. `warning` rows require an explicit operator decision before publish.

### 6.3 Product (reuse existing enum in `studio/domain.js:2-9`)
`draft → submitted → approved | changes_required | rejected`; `approved → published` only when stocked, deliverable and policy-ok. `published → changes_required` on validator failure. Direct `draft → published` is blocked today (`domain.js:40-45`) and must stay blocked.

---

## 7. API contracts (production adapter; local adapter mirrors shapes)

| Method & path | Purpose | Success | Error semantics |
|---|---|---|---|
| `POST /studio/imports` | Upload file + `dry_run` flag + idempotency key | `202 {id, status, summary_url}` | `400` bad columns; `413` file too large; `415` unsupported type; `409` idempotency conflict (return existing); `401/403` auth |
| `GET /studio/imports/:id` | Job status + paginated row errors | `200 {status, rows[], summary}` | `404` not owned/nonexistent (never leak cross-tenant existence) |
| `POST /studio/imports/:id/commit` | Promote valid dry-run rows to drafts | `200 {created, row_ids[]}` | `409` if status ≠ `dry_run_ready`; `422` if policy changed since dry run |
| `POST /studio/imports/:id/retry` | Re-run failed/quarantined rows | `202` | `409` if job not retryable |
| `GET /studio/imports/:id/media` | Unmatched image review queue | `200 {items[]}` | `404` not owned |
| `saveProduct` / `moderateProduct` | **Reuse existing** Studio functions (`CatalogProvider.jsx:238-331`) | Existing behaviour | Existing moderation gate preserved |
| `GET /feed?eligible=1` | **Reuse existing** feed, filtered by the eligibility projector | Existing feed shape | Never returns unapproved/out-of-stock items |

**Rules:** every mutation requires a verified retailer identity and ownership check; client-supplied price/stock are validated server-side; vendor-free error codes are stable strings (e.g. `DUPLICATE_SKU`, `INVALID_PRICE`, `MISSING_SIZE`, `IMAGE_MISMATCH`, `UNSAFE_FILE`); no raw filesystem paths in responses.

---

## 8. Authorization matrix

| Action | Guest | Customer | Retailer | Retailer admin | Moderator | Admin / superadmin |
|---|---|---|---|---|---|---|
| Upload import / view own import | — | — | ✅ own | ✅ own tenant | read | ✅ |
| Commit drafts / retry rows | — | — | ✅ own | ✅ own tenant | — | ✅ |
| Submit draft for review | — | — | ✅ own | ✅ own tenant | — | ✅ |
| Approve / reject / request changes | — | — | — | — | ✅ (audited) | ✅ |
| Publish to feed | — | — | — | — | ✅ | ✅ |
| View other tenants' imports | — | — | ❌ | ❌ | ✅ audited reason | ✅ audited reason |
| View customer feed | ✅ eligible only | ✅ eligible only | ✅ | ✅ | ✅ | ✅ |

Cross-tenant reads return `404`, never `403` with existence leakage. No retailer→customer contact fields are ever present in import DTOs (SS-SEC-001–006).

---

## 9. Observability events (proposed; SDK not installed)

| Event | Emitter | Key properties (no PII) | Requirement |
|---|---|---|---|
| `catalog_import_started` | server | `import_id`, `retailer_key` (pseudonym), `row_count`, `source_format` | SS-AN-001/002 |
| `catalog_import_row_validated` | server | `import_id`, `row_no`, `error_codes[]`, `valid` | SS-AN-001 |
| `catalog_import_completed` | server (authoritative) | `import_id`, `created`, `failed`, `duration_ms` | SS-AN-002/003 |
| `product_draft_created` / `_submitted` / `_approved` | server | `product_key`, `from_status`, `to_status`, `actor_role` | SS-AN-002 |
| `feed_eligibility_dropped` | server (existing internal counter, `10` §4) | `product_key`, `reason` | SS-AN-011 |
| `catalog_import_failed` | server | `import_id`, `error_code`, `stage` | SS-AN-015 |

**Privacy:** no file names, emails, phone numbers, image bytes or raw SKUs in events; retailer identity is pseudonymised; client events cannot emit money or approval facts (`14` OBS-01 `before_send` / allow-list; SS-AN-003/007). Correlation uses ShopSure's own `correlation_id` envelope field, not a claimed PostHog field (`14` OBS-07).

---

## 10. Error UX and states

| State | UI behaviour |
|---|---|
| Loading | Skeleton table of rows; no layout shift; cancel available |
| Empty (no imports) | Empty state with a "Import products" action and a CSV template download |
| Dry-run result | Row-level table: line number, mapped values, error codes; filter to invalid only; "Commit N valid rows" primary action; nothing mutated yet |
| Partial failure | Invalid rows quarantined with a per-row "Fix" that opens the existing `ProductEditor`; retry only failed rows |
| Unmatched images | Manual review queue with thumbnail, target SKU guess and confirm/reject |
| Offline / low data | Upload paused with a clear "waiting for connection" state; no silent retry storms; progress persisted |
| File-level error | Inline error with reason and Retry; safe file rejected with a specific `UNSAFE_FILE` message |
| Cross-tenant / not found | Neutral "not found" state — never reveal existence |

Accessibility: every row action is keyboard and screen-reader reachable; status uses text plus colour, not colour alone (SS-DISC-019, SS-VIS-015). No copied competitor assets or trade dress.

---

## 11. Zimbabwe / low-data considerations

- Cap file and image sizes; stream CSV parsing; show estimated upload cost/size before sending.
- Resume from last committed row after a dropped connection; idempotency prevents duplicate drafts.
- Compress images server-side (Sharp, pending approval) to reduce re-upload and feed bandwidth; never upscale or ship original large files to the feed.
- Mixed Android hardware: keep the row table virtualised (FlashList, pending approval, later slice); test on a low-memory device.
- These are **measurement targets** (e.g. "import 100 SKUs on a named low-end device; record duration and peak memory"), not claimed benchmarks.

---

## 12. Tests (to be written and actually run when the slice is implemented)

| Level | Tests | Pass condition |
|---|---|---|
| Unit | CSV/XLSX parser; column mapping; each validator; idempotency key; state transitions; eligibility projector | Duplicate SKU/invalid price/missing size/unsafe file all flagged; dry run mutates nothing; repeat upload no-op; out-of-stock never eligible |
| Integration | Import API + auth + tenant isolation; commit/retry; media matching; moderation gate | Cross-tenant read → 404; direct publish blocked; partial failure per-row; rejected malicious file never reaches storage |
| E2E (browser + device) | The pilot acceptance scenario in brief §55–63 | 100 rows import; dry run → drafts → approval → feed; unmatched image in review; offline resume; low-end Android run recorded |
| Security | Path traversal, oversized file, script-in-cell, PII scan of events and logs | No traversal, no execution, no PII, no client-supplied price authority |
| Observability | Event schema validation | Only allow-listed properties emitted; money/approval facts server-only |

**Status now:** none of these tests exist or were run. A passing demo suite does not verify any `SS-*` row (`10` §6).

---

## 13. Decision dependencies and open questions

### 13.1 Decision dependencies (dependency-scoped, per `15` §4)
- **None of the eight owner decisions** blocks the local/demo-first slice, provided it does not show a customer-visible final price or authenticated production writes.
- **Q-06-01 (markup)** gates only the customer-visible final price; the demo feed must label any displayed figure as "retailer price — final price at checkout" until the rule is signed.
- **D-ARCH-03 (identity bridge)** gates authenticated production writes and the server adapter, not local parsing/validation.
- PapaParse and Sharp are **new dependencies** requiring owner approval (`14` §5; SRC-035, SRC-038). No `npm install xlsx` (SRC-037).

### 13.2 Open questions for the owner
1. **Confirm the trade-off in §2** — accept Option A (Catalog Studio) as the smallest end-to-end slice, given that Option B ("one real order") is demonstrably larger?
2. Is there a fixed demonstration date, and must the result be "real" or may it be an honestly-labelled local demo?
3. Approve PapaParse (CSV) and Sharp (server image resize) as dependencies, or defer image handling to a later slice?
4. Which moderation role owns approval in the demo, and who is the named second approver for policy changes (Q-06-01)?
5. Does the owner accept the dependency-scoped gate map in `15` §4 as the replacement for the blanket gate?

---

## 14. End-of-plan report

- **Files written this stage:** `Shein/outputs/17-vertical-slice-plan.md`.
- **Evidence used:** read-only repo inventory at `6e7ca42`; `14` §5 licence findings; `15` §4 gates; `10` requirements; existing Studio/feed source.
- **Findings:** "one real order" is not the smaller slice; the Catalog Studio import → eligible-feed slice reuses the most existing code and needs the fewest decisions. All schemas/APIs/tests here are proposed, not implemented.
- **Assumptions:** slice stays local/demo-first; no final customer price shown until Q-06-01 is signed; no new dependency installed without approval.
- **Blocked items:** owner slice approval; PapaParse/Sharp approval; no server/test environment for integration tests.
- **User decisions requested:** §13.2 questions 1–5.
- **Next recommended investigation:** owner sign-off, then (only after approval) a new scoped branch for P0 of the slice; complete `10` §6 with implementation evidence as work lands. **No application code was changed in this run.**
