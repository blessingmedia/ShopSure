# 11 — Delivery roadmap: risk-first vertical slices

**Status:** Proposed sequence. No slice is started, costed against a real vendor quote or scheduled. This is a planning instrument for a separately authorised implementation phase.
**Owner / approver:** ShopSure owner (sequence and funding); product owner (slice scope); principal backend engineer (technical dependencies); operations lead (hosting, release and on-call).
**Updated:** 2026-11-17.
**Sources:** `DECISIONS.md` ADR-10 (risk-first vertical slice + Kanban), ADR-02/03/09; `00`–`10` in this pack; `08-adrs-open.md` §6 vote queue; `10-acceptance-matrix.md` coverage summary.
**Dependencies:** The owner decisions in §3. Open: ADR-11 mapping, ADR-12 search, ADR-13 cache, ADR-14 queue — none is selected here.
**Open questions:** §10.

> **No invented numbers.** Effort is expressed as T-shirt sizes with a rationale, not as days or person-hours. Cost is expressed as *lines to price*, not amounts. Any date, velocity or budget figure would be fabricated: no team capacity, vendor quote or baseline exists. The sequence encodes risk, not a forecast.

---

## 1. Sequencing principles

| # | Principle | Consequence |
|---|---|---|
| 1 | Risk first | The riskiest facts — payment truth, credential security, identity bridge — are proved before convenient features |
| 2 | One vertical slice at a time | Each slice ends with something demonstrable end-to-end, not a layer of scaffolding |
| 3 | No slice opens a higher-priority gate | Fulfilment waits for payment truth; personalisation waits for eligibility |
| 4 | Decisions before design freeze | The seven blocking decisions in `08` §6 items 1–7 precede SL-01 |
| 5 | Demo stays honest | The existing app remains a labelled demo until a slice replaces a surface; no partial claims |
| 6 | Undecided stays undecided | Mapping, search, cache and queue are represented by required behaviour and priced as options |
| 7 | Every slice has an exit gate and a rollback | A slice that cannot be rolled back is not shippable |
| 8 | Evidence over assertion | Exit gates cite tests in `10-acceptance-matrix.md`, not "done" |

---

## 2. Slice dependency graph

```mermaid
flowchart TD
  SL00["SL-00 Decision gate<br/>(owner, no code)"] --> SL01
  SL01["SL-01 Server core<br/>DB, API, auth bridge, CI"] --> SL02
  SL01 --> SL03
  SL02["SL-02 Eligibility +<br/>non-personalised feed"] --> SL07
  SL03["SL-03 Price, cart,<br/>reservation, order"] --> SL04
  SL04["SL-04 Paynow sandbox<br/>verified payment"] --> SL05
  SL05["SL-05 No-contact DTOs +<br/>random credentials"] --> SL06
  SL06["SL-06 Fulfilment +<br/>collection + exceptions"] --> SL13
  SL02 --> SL08
  SL08["SL-08 Curated looks P1"] --> SL12
  SL07["SL-07 Interests + opt-in<br/>personalisation + telemetry"] --> SL09
  SL03 --> SL07
  SL09["SL-09 Observability,<br/>guardrails, experiments"] --> SL10
  SL09 --> SL13
  SL10["SL-10 Lens consent +<br/>on-device + media rights"] --> SL11
  SL11["SL-11 Lens server path<br/>(needs eval set)"] --> SL13
  SL12["SL-12 Complements P3<br/>(needs catalogue breadth)"] --> SL13
  SL13["SL-13 VPS migration,<br/>DR, release, production gate"]
```

Text alternative: an owner decision gate unlocks server core. Server core unlocks the eligible feed and the commerce core. Verified payment unlocks credential/contact security, which unlocks fulfilment. The feed and commerce cores unlock personalisation, which unlocks observability. Looks feed into complements. All convergence on a final VPS migration and production gate. Mapping, search, cache and queue choices sit outside this graph until approved.

---

## 3. The decision gate (SL-00) — must precede code

| # | Decision from `08` §6 | Why it blocks |
|---|---|---|
| 1 | Q-06-01 markup rule | Every customer price, receipt and feed card |
| 2 | D-ARCH-03 identity bridge B1/B2 | Every authenticated call and RLS read |
| 3 | Q-04-01 Lens retention | Any photo upload |
| 4 | Q-03-04 personalisation default | Consent UI and cohorts |
| 5 | D-06-01 order projection | Order service structure |
| 6 | D-06-03 credential model | Pickup/collection security |
| 7 | Q-06-04 refund window | Refund machine and customer copy |
| 7a | D-PAY-01 payment truth (ADR-18) | SL-04 payment verification design sign-off |

**Exit gate:** all eight recorded as ADRs with an owner signature and a reversibility note. No code slice starts before this. Effort: **S** (decisions and documentation only). Cost: internal time; no vendor spend.

---

## 4. Slice cards

Effort key: **S** = small/well-understood, **M** = moderate, **L** = large/multi-part, **XL** = large with external dependency. These are relative judgements from the specs, not estimates.

### SL-01 — Server core: database, protected API, auth bridge, CI

| Field | Detail |
|---|---|
| **Goal** | A disposable PostgreSQL, a protected business API with token verification and correlation ids, the identity bridge proved, migrations and RLS policies in version control, CI extended with integration and RLS tests |
| **Requirements** | SS-AN-001/002/011; architecture §4–§5; D-ARCH-03 |
| **Owner** | Backend lead (auth bridge spike); ops lead (hosting); QA lead (CI) |
| **Effort** | **L** — new infrastructure plus a spike on an unproven integration |
| **Cost lines to price** | Interim DB hosting; API host; object storage; monitoring; CI minutes; protected auth infrastructure |
| **Dependencies** | SL-00 decision 2; Better Auth + Supabase docs verification (SRC-012/013); ADR-02 portability rule (CP-02) |
| **Exit gate** | A test proves a Better Auth token is accepted by the API and, for B1, that RLS sees the correct `sub`; every RLS policy has a 3-identity test; a migration applies to a clean clone; **no service-role key in any client** (`07` §4) |
| **Risks** | Custom OIDC claim mismatch (fall back to B2, D-ARCH-03); Supabase Auth cannot be disabled; lock-in through provider-specific SQL |
| **Rollback** | API flag back to local mode; no production data exists yet |
| **Undecided used** | Cache, queue, search, mapping — none introduced |

### SL-02 — Eligibility and non-personalised feed

| Field | Detail |
|---|---|
| **Goal** | A guest can open the app and see only approved, in-stock, deliverable products, with stable pagination and honest empty/offline states |
| **Requirements** | SS-DISC-001–005, 012–014, 016–020 |
| **Owner** | Backend lead (view + API); mobile lead (surface); merchandising (coverage data) |
| **Effort** | **M** — view plus API plus one client surface |
| **Cost lines to price** | Coverage-data maintenance; CDN/image transforms for feed media |
| **Dependencies** | SL-01; coverage table ownership (Q-03-07); `catalog_event` not yet required for the non-personalised feed |
| **Exit gate** | 12 rejection-reason tests pass; 1,000-response leak test zero; 10-page duplicate test zero; p50/p95 measured against the §8 budget (not asserted) |
| **Risks** | Query cost of the eligibility view; stale coverage table; popularity source empty (handled as degraded, not fake) |
| **Rollback** | `feed_config` kill switch to the static eligible list (`03` §14) |

### SL-03 — Price, cart, reservation and order core

| Field | Detail |
|---|---|
| **Goal** | The server computes every amount, holds stock atomically, creates orders idempotently and derives one order status projection |
| **Requirements** | SS-COM-001–007, 014, 018–020; ADR-15, ADR-23 |
| **Owner** | Backend lead; finance owner for the policy; QA lead for concurrency |
| **Effort** | **L** — money correctness, concurrency and projection |
| **Cost lines to price** | Disposable DB for load tests; no external vendor yet |
| **Dependencies** | SL-00 decision 1 (markup) and 5 (projection); SL-01; eligibility from SL-02 |
| **Exit gate** | Tampered price rejected 100%; concurrent last-unit test yields one winner; duplicate idempotency key yields one order; a scan proves no code writes `order.status` |
| **Risks** | Deadlocks on `FOR UPDATE` (sorted order specified); price-change conflicts; multi-retailer groups |
| **Rollback** | Flag orders as demo-only; no money moves yet |

### SL-04 — Paynow sandbox: initiation and verified payment

| Field | Detail |
|---|---|
| **Goal** | A customer can pay in the sandbox and the server marks an order paid only after a verified status query; callbacks are idempotent and amount-checked |
| **Requirements** | SS-PAY-001–014; ADR-18 |
| **Owner** | Backend lead; finance for reconciliation; security for callback verification |
| **Effort** | **XL** — no server/order store exists yet; documented API, but unimplemented integration and merchant onboarding |
| **Cost lines to price** | Sandbox access; callback endpoint exposure; reconciliation tooling; provider support |
| **Dependencies** | SL-03; D-PAY-01 (payment truth vote); D-06-01 (order projection); D-ARCH-03 (identity); Paynow merchant credentials. **Documentation blocker RESOLVED (stage 14, `14` §3, SRC-017–023): initiation fields, hash, statuses, polling/trace and sandbox scenarios are verified vendor facts.** |
| **Exit gate** | Sandbox success, failure, timeout, duplicate-callback and amount-mismatch tests all pass; a daily reconciliation report has a variance field; no card data in schema or logs |
| **Risks** | Status-query rate limits or cost (not confirmed by docs); settlement timing and refund API not confirmed; sandbox has no dedicated duplicate-callback scenario (simulate by replaying stored callbacks); `NotFound` trace must not be read as "not paid" |
| **Rollback** | Payment flag off → orders remain `AWAITING_PAYMENT`; reservations expire and release |
| **Hard stop** | Documentation no longer blocks (contract retrieved 2026-11-17). Still **do not start** until D-PAY-01, D-06-01, D-ARCH-03, SL-03 and Paynow sandbox credentials are in place. This is now an implementation/decision gate, not a documentation blocker. |

### SL-05 — No-contact enforcement and random credentials

| Field | Detail |
|---|---|
| **Goal** | Contact isolation is enforced by per-role DTOs, publish-time scans and payload allow-lists; pickup and collection credentials are random, hashed, single-use and expiring |
| **Requirements** | SS-SEC-001–010; SS-COM-016, 019; ADR-19, ADR-20 |
| **Owner** | Security reviewer; backend lead; operations for lockout procedure |
| **Effort** | **L** — many surfaces, each needing a test |
| **Cost lines to price** | Moderation/scan tooling; staff training for credential re-issue |
| **Dependencies** | SL-04; SL-00 decision 6 (credential model) |
| **Exit gate** | All 10 surface tests in `06` §10.3 pass; schema-diff test fails on an unreviewed new field; no code path can derive a code from a parcel id |
| **Risks** | Free-text leakage in notes; a DTO regression silently adding a field; staff workarounds sharing codes |
| **Rollback** | Feature flag to the previous credential format only in staging; never in production once issued |

### SL-06 — Fulfilment, collection, delivery and exceptions

| Field | Detail |
|---|---|
| **Goal** | The retailer→courier→hub→customer custody journey runs server-side with offline-safe scans and an actionable exception queue |
| **Requirements** | SS-COM-008–013, 015–017; ADR-15 |
| **Owner** | Operations lead; backend lead; mobile lead (courier/collect surfaces) |
| **Effort** | **L** — multiple roles and reconciliation paths |
| **Cost lines to price** | SMS/email/push provider; custody evidence storage; operations staffing |
| **Dependencies** | SL-05; notification outbox behaviour (ADR-14 technology open — use the simplest compliant drain, revisit later); refund window decision 7 |
| **Exit gate** | Replay/reuse tests 100% rejected; offline scan leaves credential valid; every exception type has an owner, SLA and resolution code; killing the notification worker does not stop state changes |
| **Risks** | Real logistics variability; partial fulfilment; network loss at the hub; delivery-address PII exposure |
| **Rollback** | Manual operations queue and in-app timeline as the fallback source of truth |

### SL-07 — Interests, consent and opt-in personalisation

| Field | Detail |
|---|---|
| **Goal** | Customers can set interests, see why items are shown, hide items and opt out; the feed serves distinct anonymous, cold-start, returning and opted-out experiences |
| **Requirements** | SS-DISC-006–011, 015; SS-AN-008/009; ADR-21 |
| **Owner** | Product owner; backend lead (ranker); privacy reviewer (consent copy) |
| **Effort** | **M** — deterministic scoring plus consent UI |
| **Cost lines to price** | Consent review; no ML platform needed for the MVP |
| **Dependencies** | SL-02, SL-03; SL-00 decision 4; identity bridge from SL-01 for signed-in cohorts |
| **Exit gate** | Opt-out test (next request non-personalised and affinity deleted); reason chip contribution rule; diversity caps hold under property tests; hidden-item suppression 30 days |
| **Risks** | Popularity feedback loop (mitigated by server-owned facts, ADR-16); default personalisation bias; reason chips that overclaim |
| **Rollback** | Set weights to the contextual-only profile; no affinity use |

### SL-08 — Curated ShopSure Looks (P1)

| Field | Detail |
|---|---|
| **Goal** | A merchandiser can curate, moderate and publish lookboards of real SKUs; customers can select variants, see live totals and add one or all items with partial-availability clarity |
| **Requirements** | SS-LOOK-001–020; ADR-22, ADR-25 |
| **Owner** | Merchandising lead (curation); backend lead; content/legal (rights) |
| **Effort** | **M** — content model, workflow and one client surface |
| **Cost lines to price** | Photography commissioning/licensing; moderation capacity |
| **Dependencies** | SL-02 (eligibility), SL-03 (pricing), media rights model from SL-10's earlier part; decision D-05-01 |
| **Exit gate** | Anchor-removal test withdraws the look in one request; partial-availability tests pass; cover rights present on every published look; no bundle copy |
| **Risks** | Stale anchors; hotspot drift (fixed by normalised coordinates); unlicensed imagery; curation workload |
| **Rollback** | Unpublish all looks; deep links show an ended state |

### SL-09 — Observability, guardrails and experiments

| Field | Detail |
|---|---|
| **Goal** | PostHog and GlitchTip receive scrubbed events; the division of truth is enforced; guardrail dashboards and alerts exist; experiments are stratified and auto-pause on breach |
| **Requirements** | SS-AN-001–020; ADR-26; `09` §7–§9 |
| **Owner** | Product owner (dashboards); backend lead (authoritative emitters); ops lead (GlitchTip); privacy reviewer |
| **Effort** | **L** — two pipelines, schema registry, scrubbers, dashboards |
| **Cost lines to price** | PostHog plan; GlitchTip plan; data residency; ingest proxy hosting |
| **Dependencies** | SL-01, SL-03, SL-04, SL-07; analytics consent and stitching decisions (Q-09-01/02) |
| **Exit gate** | All 22 tests in `09` §10 pass; no prohibited property in any event; six dashboards with named owners; every alert has a first action; thresholds still labelled *proposed* until a 14-day baseline |
| **Risks** | Alert fatigue; false revenue from client events; vendor region; consent drift |
| **Rollback** | Disable non-essential events; essential server facts continue |

### SL-10 — Lens: consent, on-device path and media rights

| Field | Detail |
|---|---|
| **Goal** | Photo search is opt-in, honest and deletion-capable; every matched image has a rights basis and approval; the existing on-device matcher is kept as the default and offline path |
| **Requirements** | SS-VIS-001–003, 009–010, 013–015, 017–018; ADR-24, ADR-22 |
| **Owner** | Product owner; privacy reviewer; mobile lead; content/legal (rights) |
| **Effort** | **M** — consent UI, deletion, rights enforcement; no new matching model |
| **Cost lines to price** | Media pipeline; rights administration; privacy review |
| **Dependencies** | SL-02 eligibility; SL-00 decision 3 (retention); media rights from SL-08's model |
| **Exit gate** | Network capture shows zero upload bytes on the default path; consent/deletion tests pass; 100% of matched products have approved, rights-cleared media; no exact-match copy |
| **Risks** | Face imagery; overclaiming similarity; bundled stock imagery without rights |
| **Rollback** | Disable the Lens entry point; on-device search is independent |

### SL-11 — Lens server path (conditional)

| Field | Detail |
|---|---|
| **Goal** | A consented server embedding path returns calibrated similarity with TTL deletion, evaluated against a labelled set — never as a claim of exact identification |
| **Requirements** | SS-VIS-004–008, 011–012, 016; ADR-24 |
| **Owner** | Backend lead; privacy reviewer; data scientist (evaluation) |
| **Effort** | **XL** — external infrastructure plus a labelled evaluation set |
| **Cost lines to price** | Embedding inference; vector index (pgvector proposed, **not approved**); private object storage; moderation; evaluation labelling |
| **Dependencies** | SL-10; ≥ 200 labelled query/product pairs by two reviewers with agreement recorded; privacy approval for face-gate behaviour; cost measurement |
| **Exit gate** | Calibration report reviewed; TTL deletion proven; eligibility leak test zero; no numeric confidence until calibrated; manual fallback on 503 |
| **Risks** | Upload cost on metered data; privacy exposure; poor calibration; vendor lock-in if managed vision is chosen |
| **Rollback** | Flag back to the on-device path; no customer-visible behaviour change beyond quality |
| **Hard stop** | Do not start without the evaluation set and privacy sign-off. Managed vision API remains deferred (Q-04-04). |

### SL-12 — Complementary outfits (P3, conditional)

| Field | Detail |
|---|---|
| **Goal** | A customer with an anchor product sees coherent, deterministic, size-aware outfit candidates from eligible stock, with honest empty states |
| **Requirements** | SS-LOOK-021–034; `05` §11–§14 |
| **Owner** | Merchandising lead (tag taxonomy); backend lead |
| **Effort** | **M** — rules engine, no ML |
| **Cost lines to price** | Catalogue tagging effort (tags do not exist today) |
| **Dependencies** | SL-08; **≥ 200 eligible products with consistent occasion/formality/season/colour tags** — today there are 18 products and no such tags |
| **Exit gate** | Determinism, slot, eligibility and diversity tests pass; sparse catalogue returns the honest empty state, not a partial outfit |
| **Risks** | Repetitive outfits on a small catalogue; inconsistent tags; false fit/size certainty (explicitly prohibited) |
| **Rollback** | Hide the complements surface |

### SL-13 — VPS migration, disaster recovery and production release

| Field | Detail |
|---|---|
| **Goal** | Interim hosting → VPS PostgreSQL under ShopSure control; backups and restore drills; monitoring, on-call, signed Android release and a production gate |
| **Requirements** | Architecture §6–§11; D-ARCH-04; backup and restore evidence |
| **Owner** | Ops lead; backend lead; release manager |
| **Effort** | **XL** — infrastructure ownership, not a code feature |
| **Cost lines to price** | VPS compute; block/snapshot storage; offsite backup; TLS/DNS; monitoring; DDoS protection; on-call; signed build distribution |
| **Dependencies** | SL-06, SL-09, SL-10/11 as applicable; a rehearsed migration plan (`07` §6.3) |
| **Exit gate** | Restore drill completed and timed with verified order reconciliation; shadow-read comparison 48 h with zero unexplained mismatches; on-call rota named; release rollback tested; dev state endpoint provably absent from the deployed build |
| **Risks** | Replication divergence; no named owners; expired TLS; unrehearsed rollback; EAS vs Gradle path conflict (CP-03) |
| **Rollback** | Switch the connection string back to the interim host; use maintenance-window fallback if dual-write is rejected |

---

## 5. Kanban working agreement (ADR-10)

| Column | Entry criterion | Exit criterion |
|---|---|---|
| **Decision needed** | A question with options and an owner | Recorded ADR with a signature |
| **Ready** | Spec, requirements, gates and dependencies written | All dependencies satisfied |
| **In progress** | Slice pulled by a named owner | Exit-gate tests drafted |
| **Gate review** | Evidence attached (test output, date, environment) | Reviewer signs or rejects |
| **Done** | Exit gate passed and rollback documented | Requirement rows in `10` updated with evidence — **status changes only here** |
| **Blocked** | Blocker named with owner and unblock condition | Unblock condition met |

Work-in-progress limit: **one slice in progress per owner**. A slice may not move to Done on assertion alone; the matrix status rules in `10` §1.1 apply.

---

## 6. Risk register

| # | Risk | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|---|
| R1 | Paynow merchant credentials / sandbox onboarding unavailable (contract itself now verified) | Medium | High — blocks SL-04/05/06 | Owner to arrange sandbox account; keep adapter contract abstract until credentials exist | Product + backend |
| R2 | Identity bridge B1 fails claim mapping | Medium | High — blocks auth | B2 fallback (API-only reads), D-ARCH-03 | Backend |
| R3 | Markup rule never decided | Medium | High — blocks all pricing | SL-00 gate; no price-bearing slice starts | Owner |
| R4 | No named operational owners | High | High — production gate fails | Name seven owners from `07` §13 before SL-13 | Owner |
| R5 | Demo endpoints leak to production | Medium | Critical | Release assertion: `/_shopsure/demo-state` absent; config test | Release manager |
| R6 | Perfect becomes the enemy | Medium | Medium — long slices | Vertical slices with a kill switch; ship the honest on-device and static-list fallbacks | Product |
| R7 | Data-residency or consent violation | Medium | High | Privacy review at SL-07/09/10; in-region or self-hosted vendors | Privacy reviewer |
| R8 | Threat model gaps in credentials | Medium | Critical | SL-05 adversarial tests; independent QA in `12` | Security reviewer |
| R9 | Catalogue too small for Looks/complements | High | Medium | SL-08 with 6 looks; SL-12 explicitly deferred until 200 products | Merchandising |
| R10 | No baseline for thresholds | Certain | Medium | All thresholds labelled proposed until a 14-day window | Product |

---

## 7. Ownership map

| Area | Owner role | Named person required before |
|---|---|---|
| Owner decisions / funding | ShopSure owner | SL-00 |
| Product scope & consent copy | Product owner | SL-07 |
| Backend, API, auth, payments | Principal backend engineer | SL-01 |
| Mobile (feed, Lens, courier/collect) | Mobile lead | SL-02 |
| Web admin / moderation | Web lead | SL-08 |
| Merchandising, curation, coverage | Merchandising lead | SL-02 |
| Finance policy, markup, refunds, reconciliation | Finance owner | SL-00 / SL-04 |
| Hosting, backups, on-call, release | Operations lead | SL-01 / SL-13 |
| Privacy & data protection | Data protection reviewer | SL-07 / SL-10 |
| Security review & red team | Security reviewer | SL-05 |
| QA & evidence | QA lead | SL-01 |

All are **roles, not named individuals** today. Naming them is part of SL-00.

---

## 8. What is deliberately not scheduled

| Item | Reason | Trigger to schedule |
|---|---|---|
| ADR-11 mapping/tracking | No delivery corridors defined | Operations confirms routes |
| ADR-12 search engine | PostgreSQL text search may suffice | Measured latency/relevance gap |
| ADR-13 dedicated cache | No measured need | Two weeks over latency budget after tuning |
| ADR-14 queue technology | Outbox can start on the simplest compliant drain | Volume or reliability need |
| Learned ranking | No data | ≥ 8 weeks consented logs + evaluation set |
| Managed vision API | Privacy/cost unproven | Separate approval (Q-04-04) |
| User-generated looks | Moderation burden | Owner decision |
| Multi-currency / other markets | Out of scope | Owner decision |

---

## 9. Traceability

| Slice | Requirement coverage (from `10`) |
|---|---|
| SL-00 | Decisions D-06-01/03, D-PAY-01, D-ARCH-03, Q-03-04, Q-04-01, Q-06-01/04 |
| SL-01 | SS-AN-001/002/011; architecture §4–§5 |
| SL-02 | SS-DISC-001–005, 012–014, 016–020 |
| SL-03 | SS-COM-001–007, 014, 018–020 |
| SL-04 | SS-PAY-001–014 |
| SL-05 | SS-SEC-001–010; SS-COM-016/019 |
| SL-06 | SS-COM-008–013, 015–017 |
| SL-07 | SS-DISC-006–011, 015; SS-AN-008/009 |
| SL-08 | SS-LOOK-001–020 |
| SL-09 | SS-AN-001–020 |
| SL-10 | SS-VIS-001–003, 009–010, 013–015, 017–018 |
| SL-11 | SS-VIS-004–008, 011–012, 016 |
| SL-12 | SS-LOOK-021–034 |
| SL-13 | Architecture §6–§11; operational gates |

Every requirement in `10` is covered by at least one slice. No date or capacity is asserted.

---

## 10. Open questions and decisions

| ID | Question | Options | Recommendation |
|---|---|---|---|
| Q-11-01 | Start with SL-02 (feed) or SL-03 (commerce core)? | feed first / commerce first | build server core, then **SL-03 first** — money truth is the highest risk; feed can be a static eligible list meanwhile |
| Q-11-02 | Single team or parallel tracks? | one slice per owner / parallel | one per owner, WIP limit 1 |
| Q-11-03 | Are slices time-boxed? | yes / no | no fixed dates until capacity is known; use exit gates |
| Q-11-04 | Who signs exit gates? | QA lead / product owner / both | QA lead for evidence, product owner for scope |
| Q-11-05 | Maintenance-window or zero-downtime migration? | maintenance / zero-downtime | maintenance window acceptable for pilot; zero-downtime is aspirational until rehearsed |
| Q-11-06 | Where does the outbox run in SL-06? | simplest cron drain / managed queue | simplest compliant drain; ADR-14 still open |
| D-11-01 | Approve risk-first order over feature-first | approve / reject | approve |

---

**Files written in this stage:** `Shein/outputs/11-delivery-roadmap.md`.
**Next:** `12-spec-review.md` — adversarial independent QA pass against all outputs, with findings, fixes and the coverage table.
