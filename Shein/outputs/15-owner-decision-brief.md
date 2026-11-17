# 15 — Owner decision brief (decision gate, not approval)

**Status:** Recommendations only. **No decision in this document is Approved** — the user has not signed any of them in this run.
**Owner / approver:** ShopSure owner. Technical reviewers named per decision are advisors, not signatories.
**Updated:** 2026-11-17.
**Sources:** `DECISIONS.md` (ADR-01…14); `08-adrs-open.md` (ADR-15…27, §6 vote queue); `11-delivery-roadmap.md` §3; `14-source-audit.md` §3–§4; `06-commerce-journeys.md`; `04-visual-shopping-prd.md`; `03-feed-techspec.md` §9; `09-analytics-experiments.md` §6.
**Dependencies:** `14-source-audit.md` (new Paynow and identity evidence). Does not alter any selected ADR-01…14.
**Open questions:** every decision below. The owner must approve in writing; this document cannot self-approve.

---

## 1. How to use this brief

Each decision card states: the **choice** required, a **recommendation** (not adopted), **alternatives**, **impacted modules/requirements**, **dependencies**, **reversible vs irreversible cost**, **verification criteria** and **exactly what the owner must approve**. Gates are **dependency-scoped**: a decision blocks only the work that actually needs it. The blanket "items 1–7 block all code" wording in `08` §6 and `11` §3 is refined here, not silently rewritten — those documents remain historical until the owner signs a replacement ADR.

> **Evidence update affecting D-PAY-01.** Paynow's official Developer Hub was retrieved on 2026-11-17 (`14` §3). It explicitly recommends polling to confirm important status updates and documents up to ten callback retries on HTTP error. This **supports** the proposed payment-truth rule; it does not approve it.

---

## 2. Decision summary and gate scope

| # | Decision | Current state | Recommendation (not adopted) | Scope actually gated |
|---|---|---|---|---|
| 1 | Q-06-01 markup rule | Open | Versioned flat percentage on base price, integer minor units, half-up rounding; second approver for changes | Any customer-visible price, order total, receipt, feed price, real checkout. **Does not gate** catalogue import, draft/approval or feed eligibility |
| 2 | D-ARCH-03 identity bridge | Open, unproven | **B2 (protected API owns writes/sensitive reads; Supabase only narrowly scoped reads)** as the lower-risk default, with B1 kept as a measured alternative | Authenticated APIs, RLS reads, stitched analytics. **Does not gate** guest/local demo work or CSV parsing |
| 3 | Q-04-01 Lens retention | Open | 24 hours, purge job, user-initiated delete, consent copy states the value | Lens photo upload/embeddings only. Nothing else |
| 4 | Q-03-04 personalisation default | Open; docs already default `false` | Opt-in (`false`) for new accounts | Consent UI and personalised feed. **Does not gate** static eligible feed |
| 5 | D-06-01 order projection | Open | Order status derived from payment/reservation/fulfilment/custody aggregates; nobody writes it | Order service and any real checkout. **Does not gate** catalogue work |
| 6 | D-06-03 credential model | Open | Random, hashed, short-lived, single-use server-issued credential | Pickup/collection/QR only |
| 7 | Q-06-04 refund policy | Open | Written window, eligibility, approval and customer copy before any refund promise | Publishing refund UI/copy and refund state machine only |
| 8 | D-PAY-01 payment truth | Open; now evidenced | Callback = trigger; status query = truth; hash validated; replay idempotent; mismatch holds order | Paynow integration and real checkout only |

Secondary decisions can be resolved during implementation and are listed in §5.

---

## 3. The eight decision cards

### D-01 — Q-06-01 Markup rule (business + finance)

| Field | Detail |
|---|---|
| **Choice** |How ShopSure derives the customer price from a retailer base price, how rounding works, and who may change the rule. |
| **Recommendation** | A single **versioned flat percentage** applied to base price, computed server-side, integer minor units, half-up rounding to the currency minor unit; policy version snapshotted into every order line. Category bands and per-item overrides are deferred. |
| **Alternatives** | (a) Category bands — more faithful to varied margins, harder to audit; (b) per-item markup — maximum flexibility, high moderation and abuse risk; (c) retailer-set customer price with fixed platform fee — conflicts with the current server-markup invariant. |
| **Impacted modules / requirements** | `price_snapshot`, feed cards, cart, checkout, receipts, finance reports; SS-DISC-018, SS-COM-001/002/003, SS-PAY-004, SS-LOOK-007/032, SS-AN-003. Problem G3. |
| **Dependencies** | Protected pricing service (does not exist); order projection (D-06-01) for immutable receipts. No dependency on Paynow docs. |
| **Cost** | **Reversible**: low if versioned — publish a new policy version, keep old snapshots. **Irreversible**: published receipts and tax/finance records cannot be rewritten; changing history would break audit. |
| **Verification criteria** | 100-price fixture where `effective = base + floor/round(base × rate)` exactly; client-supplied `total` rejected 422; price change between cart and order → 409 `PRICE_CHANGED`; second approver recorded for policy edits. |
| **Owner must approve** | The rule (flat % / bands / per-item), the percentage or who sets it, the rounding rule, and the named second approver. Tick box: `Q-06-01 approved — rule: ____ — rounding: ____ — approver: ____`. |

### D-02 — D-ARCH-03 Identity bridge (technical spike)

| Field | Detail |
|---|---|
| **Choice** | How a Better Auth identity becomes an authorised caller of the data path. |
| **Recommendation** | **B2 — protected server API verifies the Better Auth JWT against JWKS and owns all writes and sensitive reads; Supabase is used only for narrowly scoped public reads** if at all. B1 (Custom OIDC trusted directly by Supabase) remains a measured alternative, not a default. |
| **Alternatives** | B1 Custom OIDC: requires HTTPS issuer + discovery + `jwks_uri`, `kid`, literal `role: "authenticated"`, UUID `sub` (or text path), valid `iss`/`exp`, restrictive RLS by `iss`, and up to 30 minutes for key changes; Supabase Auth cannot be disabled. Imported signing key: rotate keys and mint Supabase-compatible JWTs; higher key-management burden. |
| **Impacted modules / requirements** | API gateway, RLS policies, mobile token storage, web session cookies, support tooling; SS-SEC-007, SS-COM-018, SS-AN-002/009, every authenticated endpoint. Problem G10. |
| **Dependencies** | `14` §4.1: Better Auth is **not** a Supabase first-class provider; no official turnkey integration exists. A spike must prove the bridge in this environment. |
| **Cost** | **Reversible**: medium — adapter boundary allows B1↔B2 swap. **Irreversible**: a wrong `sub`/`role`/`iss` design that reaches production data would require data migration and policy audit. |
| **Verification criteria** | A test proves a Better Auth token is verified by the API; if B1 is chosen, a real Data API request succeeds with the correct `auth.uid()` and three-identity pgTAP allow/deny tests; no service-role key anywhere in a client bundle; rotation/grace behaviour tested (Better Auth rotation is off by default). |
| **Owner must approve** | B1 or B2, who owns the JWKS/issuer configuration, and the rule that no privileged mutation is authorised by token claims alone. Tick box: `D-ARCH-03 approved — path: B1/B2 — owner: ____`. |

### D-03 — Q-04-01 Lens retention (privacy)

| Field | Detail |
|---|---|
| **Choice** | How long an uploaded query image and derived data are kept, and how deletion is proved. |
| **Recommendation** | 24 hours TTL, explicit user delete, capability endpoint as the single source of the value, consent copy states it, purge test. |
| **Alternatives** | On-device-only (no upload) — strongest privacy, weakest recall; 7 days — better debugging, higher exposure; no fixed TTL with manual moderation — unacceptable uncertainty. |
| **Impacted modules / requirements** | Object storage lifecycle, Lens API, consent UI, moderation; SS-VIS-001/003/004/006/007/018. Problem G7. |
| **Dependencies** | Rights-cleared catalogue imagery and object storage (neither exists). Independent of checkout and markup. |
| **Cost** | **Reversible**: low before launch; changing a published consent promise requires re-consent. **Irreversible**: images already processed cannot be un-shared. |
| **Verification criteria** | Zero objects older than the configured TTL; `DELETE` then `GET` → 404; withdrawal removes entry point and queued deletions; no numeric TTL in API examples until signed (`14` cross-ref). |
| **Owner must approve** | The TTL, whether server-side embeddings are permitted at all, and who moderates uploads. Tick box: `Q-04-01 approved — TTL: ____ — embeddings: yes/no — moderator: ____`. |

### D-04 — Q-03-04 Personalisation default (privacy/product)

| Field | Detail |
|---|---|
| **Choice** | Whether a fresh account starts with behavioural personalisation on or off. |
| **Recommendation** | **Off (opt-in)**. `03` already uses `DEFAULT false` after review finding SR-01; this decision confirms it rather than changing code. |
| **Alternatives** | On with opt-out — higher immediate relevance, conflicts with the stated trust position and ADR-21; on only after onboarding — similar outcome but more ambiguous consent. |
| **Impacted modules / requirements** | `privacy_preference`, consent UI, feed cohorts, affinity jobs; SS-DISC-006/007, SS-AN-008, ADR-21. Problem G4. |
| **Dependencies** | None for a static feed. Consent copy must be approved with it. |
| **Cost** | **Reversible**: low (toggle plus purge of affinity). **Irreversible**: none before profiles exist. |
| **Verification criteria** | A fresh account reads `personalization = false` before any consent write; toggle off removes personalised features in the next feed read; interests never override opt-out. |
| **Owner must approve** | The default and the consent copy. Tick box: `Q-03-04 approved — default: off — copy approved: ____`. |

### D-05 — D-06-01 Order projection (architecture)

| Field | Detail |
|---|---|
| **Choice** | Whether `order.status` is written by multiple modules or derived from owning aggregates. |
| **Recommendation** | Derived projection from `payment_intent`, `reservation`, `fulfilment_group` and `custody_event`; no code path writes it. |
| **Alternatives** | Single writer service with events — workable but still permits divergence; keep three writers — rejected, it is the current defect. |
| **Impacted modules / requirements** | `orderState.js`, `smartHandoff.js`, `collect.js`, order API, support views; SS-COM-007/011, ADR-15. Problems G1/G9. |
| **Dependencies** | Server core and order aggregates. Does not gate catalogue import or guest feed. |
| **Cost** | **Reversible**: medium (migration of three writers to projections). **Irreversible**: once customer-facing statuses are relied on, changing semantics needs communication and audit. |
| **Verification criteria** | A source scan proves no write path to `order.status`; state-transition tests for all derived states; three legacy writers removed or made projections. |
| **Owner must approve** | The projection model and deprecation of the three legacy writers. Tick box: `D-06-01 approved — projection model — legacy writers retired: yes/no`. |

### D-06 — D-06-03 Credential model (security)

| Field | Detail |
|---|---|
| **Choice** | How pickup/collection credentials are generated, stored and verified. |
| **Recommendation** | Server-generated random credential, hashed at rest, short TTL, single-use on verified scan, rate-limited attempts, re-issue audited. |
| **Alternatives** | Signed QR containing order id — replay risk; derive from parcel id — **current critical defect** (`collect.js:174`), rejected; static fixture PINs — demo only. |
| **Impacted modules / requirements** | Collect/courier screens, credential service, custody audit; SS-SEC-004/009/010, SS-COM-016, ADR-19. Problem G1. |
| **Dependencies** | Protected server API and identity bridge. Independent of payment truth and markup. |
| **Cost** | **Reversible**: low before issuance; high after live credentials exist. **Irreversible**: a derivable code that leaks cannot be un-leaked; rotation procedure required. |
| **Verification criteria** | 100% replay rejection; no derivation from parcel id; five failed attempts lock and alert; credential absent from logs and analytics. |
| **Owner must approve** | The credential model and the staff re-issue/lockout procedure. Tick box: `D-06-03 approved — model: random hashed single-use — procedure owner: ____`. |

### D-07 — Q-06-04 Refund policy (business policy)

| Field | Detail |
|---|---|
| **Choice** | Refund window, eligibility, evidence, approval authority and customer-facing copy. |
| **Recommendation** | Decide a written window and conditions before any refund promise is published; refund state machine limited to `requested → approved → provider-confirmed / failed`. |
| **Alternatives** | No refunds — simpler but poor trust for prepaid commerce; discretionary refunds with no window — operationally risky and hard to communicate. |
| **Impacted modules / requirements** | Refund state machine, receipts/credit notes, support scripts, Paynow refund capability; SS-COM-009/015, SS-PAY-008/015. Problem G9. |
| **Dependencies** | Paynow refund API capability is **not confirmed by the pages retrieved** (status vocabulary includes `Refunded`, but no refund endpoint was read). Do not assume an automatic refund API. |
| **Cost** | **Reversible**: low for policy wording before publication. **Irreversible**: published promises and completed refunds. |
| **Verification criteria** | Refund ≤ capture enforced; status changes only on provider confirmation; customer sees pending/completed/failed; no promise shown before approval. |
| **Owner must approve** | Window, conditions, approver and copy. Tick box: `Q-06-04 approved — window: ____ — approver: ____`. |

### D-08 — D-PAY-01 Payment truth (architecture + finance)

| Field | Detail |
|---|---|
| **Choice** | What constitutes proof of payment and how callbacks are treated. |
| **Recommendation** | A Paynow callback is an untrusted **trigger**: validate the SHA-512 hash using the documented inbound procedure, deduplicate by reference/`merchanttrace`, then poll `pollurl` (or trace) and mark the order paid only when the verified status and amount match. Mismatch holds the order for review. |
| **Alternatives** | Trust callback alone — rejected; poll only on a timer — slower and still needs hash validation on status responses; client success screen — never proof. |
| **Impacted modules / requirements** | Payment adapter, `payment_intent`, order projection, reconciliation, support; SS-PAY-001–014, SS-AN-006, ADR-18. Problem G2. |
| **Dependencies** | `14` §3 confirms initiation fields, hash algorithm, status vocabulary, polling/trace and sandbox scenarios. Still requires Paynow merchant credentials, D-06-01 and SL-03. |
| **Cost** | **Reversible**: low within the adapter boundary. **Irreversible**: incorrect live payment state affects money and audit; never "fix" by editing historical records. |
| **Verification criteria** | Forged hash → 401; 50 replayed callbacks produce one state change; amount mismatch → held order; delayed-success scenario stays pending until verified; trace `NotFound` does not auto-cancel; no PAN/CVV or integration key in logs or client. |
| **Owner must approve** | The rule, the hold procedure for mismatches and who owns daily reconciliation. Tick box: `D-PAY-01 approved — trigger+poll model — mismatch owner: ____`. |

---

## 4. Dependency-scoped gate map

| Work item | Decisions genuinely required | Decisions **not** required |
|---|---|---|
| CSV/XLSX parse, validation, dry run, row-level errors | None of the eight (local tooling only) | Markup, identity, payment, Lens, refund |
| Draft/Submit/Approve catalogue workflow with tenant scoping | D-ARCH-03 for *authenticated production* writes; none for local/demo-only | Markup, payment, Lens, refund, order projection |
| Approved items visible in a guest feed | Feed structure D-PAT-01 (product decision) | Markup (only if a price is displayed), payment, identity |
| One real order with server price and stock | Q-06-01, D-ARCH-03, D-06-01, Q-06-03 (TTL) | Lens, refund policy, credential model (until handover), payment truth (until money moves) |
| Paynow sandbox payment | D-PAY-01, D-06-01, D-ARCH-03, Paynow credentials | Lens, catalog import, credential model |
| Pickup/collection with QR | D-06-03, D-06-01 | Markup, Lens, refund |
| Lens photo features | Q-04-01 only | All commerce decisions |

**Recommendation:** use this map instead of a blanket stop. It preserves the hard stops that matter while allowing bounded, reversible work (parser, validation, consent copy, docs) to proceed once the owner explicitly approves a slice.

---

## 5. Secondary decisions (can be resolved during P0, not gating this brief)

| Decision | Recommendation | Gate |
|---|---|---|
| Q-06-03 reservation TTL | Short, documented, sweep-enforced | Before checkout concurrency work |
| D-PAT-01 / D-PAT-02 feed structure and "New this week" | Use the proposed Option B + A hero + C chips; keep the rename until a real popularity signal exists | Before feed UI work |
| D-05-01 look is not a bundle | Independent cart lines | Before Looks cart work |
| D-04-01 Lens A→B sequence | On-device first, upload opt-in | Before Lens execution |
| D-ARCH-07 Android build path | Keep local Gradle for distribution; verify `eas.json` conflict separately | Before release engineering |
| D-AUD-02 / D-AUD-04 pack naming and `frontend_base` | Owner decision, trivial | Handover only |
| ADR-11…14 (mapping/search/cache/queue) | Remain **Open**; PostgreSQL FTS is the first thing to measure, not an approved selection | Deferred triggers in `08` §5 |

---

## 6. What the owner must approve next (exact ask)

1. Tick D-01 (markup rule, rounding, approver).
2. Tick D-02 (identity path B1 or B2 and configuration owner).
3. Tick D-05 (order projection) and D-08 (payment truth) before any checkout money work.
4. Tick D-03, D-04, D-06, D-07 only when the corresponding slice is scheduled.
5. Confirm the dependency-scoped gate map in §4 as the replacement for the blanket gate.
6. Approve or reject the slice proposed in `17-vertical-slice-plan.md`.

**Nothing in this brief authorises code changes.** An approval must be recorded in `08-adrs-open.md` and `DECISIONS.md` with a date and reversibility note before it is treated as selected.

---

## 7. End-of-brief report

- **Files written this stage:** `Shein/outputs/15-owner-decision-brief.md`.
- **Evidence used:** official Paynow and identity documentation (`14` §3–§4), existing decision and roadmap documents.
- **Findings:** eight decisions remain open; Paynow evidence strengthens but does not approve D-PAY-01; `role` (not `aud`) is the Supabase role claim, requiring a correction to earlier wording.
- **Assumptions:** no owner approval was given in this run; gate map is a recommendation.
- **Blocked items:** none for writing the brief; implementation gated per §4.
- **User decisions requested:** the six items in §6.
- **Next recommended investigation:** `16-observation-plan.md` and `17-vertical-slice-plan.md`; then owner sign-off.
