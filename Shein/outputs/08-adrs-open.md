# 08 — Architecture decision register and open votes

**Status:** Mixed — inherited decisions are recorded; new decisions are **proposed**; none of the new ones is approved.
**Owner / approver:** ShopSure owner (final vote on every row).
**Updated:** 2026-11-17.
**Sources:** `DECISIONS.md` (inherited ADR-01…14); `00`–`07` in this pack; SRC-012, SRC-013.
**Dependencies:** Every other document in `outputs/`. This register is the only place where a decision may be changed.
**Open questions:** §6 lists what must be voted before implementation can start.

> **Change control.** `DECISIONS.md` states that changing a selected decision requires an ADR proposal with motivation, measurable trade-offs, migration cost, alternatives, ownership, security consequences and an explicit owner approval. This document follows that rule. Nothing here silently replaces ADR-01…14.

---

## 1. Status vocabulary

| Status | Meaning |
|---|---|
| **Inherited — selected** | Approved direction from `DECISIONS.md`; not implemented |
| **Inherited — open** | Explicitly undecided in `DECISIONS.md` |
| **Proposed** | New decision arising from this research; needs a vote |
| **Proposed amendment** | A change to an inherited decision; needs a vote and a reason |
| **Deferred** | Deliberately not decided yet; trigger condition stated |

---

## 2. Inherited register (ADR-01 … ADR-14)

Preserved exactly as written. The right-hand column records only what this research adds, never a reinterpretation.

| ID | Decision | State | What this pack adds |
|---|---|---|---|
| ADR-01 | React Native + Expo | Selected | No change. Mobile constraints in `03` §8, `04` §14, `05` §17 |
| ADR-02 | Supabase + protected server-side functions as interim architecture; portable interfaces required | Selected | Portability constraints in `07` §5.4 and CP-02 |
| ADR-03 | PostgreSQL; target VPS hosting | Selected | Schema proposals in `03` §4; migration plan in `07` §6.3 |
| ADR-04 | Better Auth + Google and Apple sign-in | Selected | Bridge design and unverified status in `07` §4; D-ARCH-03 |
| ADR-05 | Managed native tokens + secure web cookie sessions | Selected | Token contract in `07` §4.3–4.4 |
| ADR-06 | BaaS reads, protected server-side critical writes | Selected | Tension with the feed: CP-01 |
| ADR-07 | Paynow sandbox | Selected for testing | Contract **unverified** (403); `06` §3 |
| ADR-08 | PostHog + GlitchTip | Selected | Division of truth and PII rules in `03` §7 and `09` |
| ADR-09 | Self-hosted infrastructure + Android Gradle distribution | Selected production direction | Conflicts with `eas.json`; CP-03 |
| ADR-10 | Risk-first vertical slice + Kanban | Selected | Delivery sequence in `11` |
| ADR-11 | Mapping/tracking solution | **Open** | Requirements only; no selection |
| ADR-12 | Product search engine | **Open** | Requirements only; no selection |
| ADR-13 | Dedicated caching | **Open** | Behaviour specified in `03` §8; no vendor |
| ADR-14 | Background job/queue technology | **Open** | Behaviour specified (`06` §12.3, `07` §6); no vendor |

---

## 3. Proposed new decisions

### ADR-15 — One writer per fact; `order.status` is a projection

**Status:** Proposed. **Reversibility:** low once data exists.

**Context.** Three modules write `order.status`: the legacy timeline (`orderState.js:38-79`), SmartHandoff `synchronize` (`smartHandoff.js:187-206`) and Collect `synchronize` (`collect.js:147-170`). They agree today only because tests cover the happy paths. Any divergence produces a customer seeing one status and operations another.

**Decision.** Payment, reservation, fulfilment and custody are separate aggregates, each with one writer. `order.status` is a read-only SQL projection over them. No endpoint writes it.

**Alternatives.**
- (a) Keep one mutable column and add a lock: simpler, but every new feature must remember the lock.
- (b) Event sourcing: correct but disproportionate for the team size.
- (c) Projection (chosen).

**Consequences.** Slightly more complex queries; a rebuild function is needed; status changes cannot be "patched" in an emergency without going through the owning aggregate — which is the point. Enables consistent customer, retailer and support views and removes a whole class of bug.

**Vote:** D-06-01.

---

### ADR-16 — Eligibility is a server predicate, evaluated on every read

**Status:** Proposed. **Reversibility:** high.

**Context.** `filterCatalog` has no status gate and defaults `inStock` to false (`discovery.js:7,18-48`). Callers must remember to gate. A feed that trusts a cached list would leak unapproved or out-of-stock products.

**Decision.** A single `feed_eligible_variant` view plus a coverage predicate is the only route from catalogue to customer. It is evaluated on every page read. If it cannot be evaluated, the request fails closed.

**Alternatives.** Nightly materialised list (stale, leaks); per-feature predicates (drift); client filtering (untrustworthy).

**Consequences.** More database work per request; requires disciplined indexing; makes "why is this item hidden?" answerable with one reason code.

**Vote:** D-03-02, Q-03-08.

---

### ADR-17 — Feed pagination uses a short-lived ordered snapshot

**Status:** Proposed. **Reversibility:** high.

**Context.** Diversification caps depend on what has already been shown, so page 2 cannot be computed independently. Pure keyset pagination would either violate caps or duplicate items.

**Decision.** The first page creates a snapshot of ordered product ids (TTL 20 minutes, capacity 120). The cursor addresses a position in that snapshot and is HMAC-signed. Eligibility is re-checked for each page.

**Alternatives.** Keyset only (caps impossible); server session state (heavier, harder to scale); client dedupe (unreliable).

**Consequences.** One extra table and a cleanup job; a client idle for 20 minutes restarts. The benefit is stable, duplicate-free pagination with enforceable fairness.

**Vote:** D-03-01, Q-03-01.

---

### ADR-18 — Payment truth is a server-to-server status query

**Status:** Proposed. **Reversibility:** medium.

**Context.** The current app has no payment. Paynow's contract is unverified. The common failure in payment integrations is trusting a callback or a client success screen.

**Decision.** A callback is a trigger to verify, never proof. `PAID` is written only after a successful provider status query whose amount and currency match the stored intent. Mismatch holds the order and raises an exception.

**Alternatives.** Trust the callback (fast, exploitable); trust the client (unacceptable); reconcile only daily (customers wait).

**Consequences.** Every payment needs one outbound verification call; provider downtime delays confirmation rather than causing a false positive. Requires an idempotent callback handler and a reconciliation report.

**Vote:** **D-PAY-01** (`06` §16; contract in `06` §8.1), SS-PAY-001–015. This is a distinct decision from D-06-01 (the order-status projection vote for ADR-15).

---

### ADR-19 — Handover credentials are random, hashed and single-use

**Status:** Proposed. **Reversibility:** low after issuance.

**Context.** `collect.js:174` derives the customer code from the parcel id (`COLLECT-<parcelId>`), and the parcel id appears in staff notifications. It is single-use but guessable. The current 15 fixture PINs (`collectCredentials.js:3-19`) are also shipped in the bundle.

**Decision.** Both pickup and collection credentials are 128-bit random values, stored hashed, displayed once, consumed by a conditional update, rate-limited and expiring. Offline scans never consume them.

**Alternatives.** Keep derivable codes (rejected); HMAC-signed codes with a parcel id (better than today, still linkable); random + hash (chosen).

**Consequences.** A lost code needs a staff re-issue flow; QR display must be re-fetchable without revealing the stored hash; operations needs a lockout procedure.

**Vote:** D-06-03.

---

### ADR-20 — No direct retailer–customer contact is an architectural constraint

**Status:** Proposed. **Reversibility:** low (it is a product invariant).

**Context.** The rule exists in `DECISIONS.md` and `AGENTS.md`, but the current implementation relies on UI omission. Retailer mutators return whole state including the customer address (`native.js:217-240`).

**Decision.** Contact isolation is enforced by response shaping (explicit DTOs per role), publish-time pattern scanning, payload allow-lists for QR and push, and a ShopSure-mediated ticket flow. It is not merely a UI rule.

**Alternatives.** One shared order DTO with hidden fields (fragile); database column grants only (insufficient for free text).

**Consequences.** More DTOs; a schema-diff test is required; support staff become the communication channel, which is an operational cost that must be staffed.

**Vote:** SS-SEC-001–010.

---

### ADR-21 — Personalisation is opt-in, not opt-out

**Status:** Proposed. **Reversibility:** high (can relax later).

**Context.** `02` defines cohorts including an opted-out user. The default determines how much behavioural data is collected from people who never asked for personalisation.

**Decision.** Behavioural personalisation is **off** until the customer enables it. Explicit interests (chosen categories, sizes, budget) may be used without behavioural consent because the customer supplied them. Anonymous sessions receive a contextual feed.

**Alternatives.** Opt-out (better short-term metrics, weaker trust); no personalisation at all (worse discovery).

**Consequences.** Lower initial personalisation coverage; the feed must be good without history; consent UI becomes a first-class surface. Aligns with the product's trust positioning.

**Vote:** Q-03-04.

---

### ADR-22 — Every customer-visible image has a rights basis and a moderation state

**Status:** Proposed. **Reversibility:** low (legal exposure).

**Context.** Images are bundled assets with no per-asset rights record (`apps/mobile/src/assets.ts`; `packages/core/data/catalog.js`). Looks and Lens both depend on knowing which images may be shown and matched.

**Decision.** `media` rows carry `rights_basis`, `rights_ref` and `state`. Feed, look and Lens only use `state='Approved'` assets with a rights basis. Editing an approved product resets it to review via `content_hash`.

**Alternatives.** Accept retailer uploads on trust (legal risk); manual review without metadata (unauditable).

**Consequences.** Catalogue ingestion becomes slower; moderation capacity is a launch dependency.

**Vote:** Q-05-01, D-05-01.

---

### ADR-23 — Prices are versioned snapshots, never recomputed retrospectively

**Status:** Proposed. **Reversibility:** low.

**Context.** No markup exists. `totalCents` is caller-supplied (`native.js:241-243`). The business model requires admin markup (G3).

**Decision.** `effective_price = base + markup(policy_version)`. Every order line stores base, markup, policy version and total. Markup policies are effective-dated and dual-approved. The client sends items, not money.

**Alternatives.** Compute at read time only (orders become unreproducible); store only the total (disputes become unanswerable).

**Consequences.** Storage overhead per order; a dual-approval workflow; historical reporting must join the policy version.

**Vote:** Q-06-01, Q-06-02.

---

### ADR-24 — Lens ships on-device first; server embeddings are a separate approval

**Status:** Proposed. **Reversibility:** high for the on-device path; medium for uploads.

**Context.** The app already has an honest 99-line descriptor (`visualFeatures.js`). A server embedding path requires uploads, TTL, moderation and an evaluation set that do not exist.

**Decision.** Keep the on-device path as the default and the offline fallback. Server embeddings (PostgreSQL `pgvector` proposed) require a separate approval covering retention, cost and the evaluation set. No managed vision API by default.

**Alternatives.** Skip visual search entirely (loses a differentiator); go straight to a vendor (privacy and cost unproven).

**Consequences.** Lower quality at first but zero upload risk; a later migration must preserve the honest "no close match" behaviour.

**Vote:** D-04-01, Q-04-02, Q-04-03.

---

### ADR-25 — A look is not a bundle

**Status:** Proposed. **Reversibility:** high.

**Context.** "Add all" invites the assumption that the set is reserved together or discounted. No bundle stock model exists, and building one would add a second reservation system.

**Decision.** Look items are independent cart lines with independent stock and price. No bundle price, no set reservation. Partial availability is shown explicitly.

**Alternatives.** True bundle with atomic reservation (complex, fragile across retailers); "add all" that fails silently (deceptive).

**Consequences.** Slightly less convenient; far fewer support failures. Complements the existing per-line reservation model.

**Vote:** D-05-01.

---

### ADR-26 — Telemetry has a division of truth

**Status:** Proposed. **Reversibility:** high.

**Context.** No analytics exists. The risk is a client event being treated as proof of a purchase.

**Decision.** Client events describe intent (impressions, taps, page loads). Server events describe facts (cart add, payment, order, consent, custody). No funnel may count a client "success" as revenue.

**Alternatives.** Client-only analytics (cheap, wrong); server-only (loses visibility).

**Consequences.** Two event pipelines and a join on `session_key`; event schemas must be versioned; PII linting is mandatory.

**Vote:** `09` §4, D-OBS-01.

---

### ADR-27 — Retention is a property of the data, not a policy document

**Status:** Proposed. **Reversibility:** high.

**Context.** No retention exists. Lens photos, impressions, affinity and custody evidence have different lifetimes and different risk.

**Decision.** Every table that holds personal or derived data declares a retention period and a purge mechanism; the purge is monitored. Deletion is verified by a test, not asserted in a policy.

**Alternatives.** Indefinite retention (risk); manual deletion (unreliable).

**Consequences.** A purge job is a launch dependency; reporting must work on aggregates after raw data expires.

**Vote:** Q-02-06, Q-04-01, Q-06-08.

---

## 4. Change proposals against inherited decisions

These are **proposals**, not changes. Each follows the change-control rule in `DECISIONS.md`.

### CP-01 — ADR-06 and the personalised feed

**Observation.** ADR-06 says "BaaS reads, protected server-side critical writes". The feed is a read, but personalisation, eligibility joins and consent checks cannot be expressed safely as RLS policies, and a client-side ranker would be both exploitable and slow.

**Proposal.** Clarify ADR-06: "BaaS reads are permitted for **public, non-personalised catalogue data**. Personalised or eligibility-joined reads go through the business API." This is a clarification, not a reversal.

**Impact if rejected.** The feed must be built on the Data API with complex policies, or moved after launch — both more expensive.

**Vote:** D-ARCH-05.

### CP-02 — ADR-02 and Supabase portability

**Observation.** Supabase third-party auth requires asymmetric JWTs and cannot have its own Auth disabled (SRC-012). Portability therefore depends on keeping Data API usage narrow and RLS policies in plain SQL.

**Proposal.** Add a portability rule to ADR-02: no Supabase-only feature may be used outside `supabase/`; RLS policies must be expressed in standard SQL where possible; storage access must go through a thin interface.

**Impact if rejected.** Migration cost to VPS rises substantially and may become a rewrite.

**Vote:** D-ARCH-06.

### CP-03 — ADR-09 and the Android build path

**Observation.** ADR-09 selects self-hosted infrastructure and Android Gradle distribution. The repository contains `apps/mobile/eas.json` with development, preview and production profiles, and the README documents Expo Go. These are not the same path.

**Proposal.** Amend ADR-09: "Production signing and distribution use a local Gradle build; EAS may be used for preview builds only, and must not become the production release path without a new ADR." This reconciles the documents rather than deleting a useful tool.

**Impact if rejected.** Either the EAS config is dead weight or the stated distribution decision is not what is actually done.

**Vote:** D-ARCH-07.

### CP-04 — Documentation authority

**Observation.** Existing docs quote test counts from 8 to 113, claim "no Git metadata" in a Git repository, and point to `frontend_base/README.md`, which does not exist. `frontend_base/` is untracked.

**Proposal.** Declare this pack the current research authority, mark the older verification logs as historical with a banner, and delete or archive `frontend_base/` outside the repository. Do not rewrite history; add a status header.

**Impact if rejected.** Every future reader must independently disbelieve the numbers, which is how the current drift happened.

**Vote:** D-AUD-02, D-AUD-04.

---

## 5. Deferred decisions and their triggers

| Decision | Deferred until | Trigger |
|---|---|---|
| ADR-11 mapping/tracking | Pilot route is defined | Operations confirms delivery corridors |
| ADR-12 search engine | Catalogue exceeds what PostgreSQL full-text handles acceptably | Measured search latency or relevance complaint rate |
| ADR-13 dedicated cache | Measured p95 exceeds budget after query tuning | Two consecutive weeks over budget |
| ADR-14 queue/job runner | Outbox volume or sweep volume needs a worker | Notifications or expiry sweeps become unreliable on cron |
| Learned ranking | Enough consented impressions for offline evaluation | ≥ 8 weeks of logs and a labelled evaluation set |
| Server-side Lens embeddings | Privacy, cost and evaluation set approved | Labelled set ≥ 200 pairs |
| Sponsored placement | An ads policy exists | Owner decision, never a default |

---

## 6. Vote queue (ordered by blocking severity)

| Order | Decision | Blocks | Effort to decide |
|---|---|---|---|
| 1 | **Q-06-01 markup rule** | Any customer-visible price; checkout; receipts; feed price | Business decision |
| 2 | **D-ARCH-03 identity bridge (B1/B2)** | Every authenticated API and RLS read | Technical spike |
| 3 | **Q-04-01 Lens retention** | Any photo upload | Policy |
| 4 | **Q-03-04 personalisation default** | Consent UI and feed cohorts | Policy |
| 5 | **D-06-01 order projection** | Order service design | Architecture |
| 6 | **D-06-03 credential model** | Pickup/collection security | Architecture |
| 7 | **Q-06-04 refund window** | Refund state machine and copy | Policy |
| 7a | **D-PAY-01 payment truth** | SL-04 payment design sign-off (ADR-18) | Architecture + finance |
| 8 | **Q-06-03 reservation TTL** | Checkout concurrency behaviour | Operations |
| 9 | **D-PAT-01 feed structure** | Feed UI and ranking | Product |
| 10 | **D-05-01 look is not a bundle** | Look UI and cart semantics | Product |
| 11 | **D-04-01 Lens A→B sequence** | Lens roadmap | Product |
| 12 | **D-ARCH-07 Android build path** | Release process | Operations |
| 13 | **D-AUD-02 pack naming** | Handover clarity | Trivial |
| 14 | **D-AUD-04 `frontend_base` disposition** | Repo hygiene | Trivial |

Items 1–7 and 7a must be decided before any production implementation begins. Items 8–14 can be decided during P0 build.

---

## 7. Decision hygiene rules

1. One decision per ADR. Do not bundle.
2. Every ADR names a **reversibility** level and the cost of reversing.
3. Every ADR names what it does **not** decide.
4. An ADR that changes a selected decision must include the owner approval checkbox.
5. A decision without a measurable consequence is a slogan.
6. Superseded ADRs are marked, never deleted.
7. If reality diverges from an ADR, either the ADR is amended or the code is fixed — never both ignored.

---

## 8. Summary of what this register changes if approved

| If approved | Consequence |
|---|---|
| ADR-15 | The order service has one status authority; three writers removed |
| ADR-16 | No unapproved or out-of-stock product can reach a customer |
| ADR-17 | Pagination is stable and fairness caps are enforceable |
| ADR-18 | Payment cannot be faked by a callback or a client |
| ADR-19 | Handover credentials become unguessable |
| ADR-20 | Contact isolation is enforced in code, not in UI |
| ADR-21 | Personalisation is opt-in |
| ADR-22 | Every visible image has a rights trail |
| ADR-23 | Every order amount is reproducible |
| ADR-24 | Visual search ships without upload risk |
| ADR-25 | "Add all" cannot be mistaken for a bundle |
| ADR-26 | Revenue is only ever counted from server facts |
| ADR-27 | Retention is testable, not aspirational |

None of these is implemented. Approval authorises design and, separately, implementation planning.

---

**Files written in this stage:** `Shein/outputs/08-adrs-open.md`.
**Next:** `09-analytics-experiments.md`.
