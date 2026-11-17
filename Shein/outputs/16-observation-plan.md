# 16 — Lawful competitor and public-pattern observation plan

**Status:** Proposed method. No new observation of a competitor app or authenticated account was performed in this run.
**Owner / approver:** ShopSure product owner (scope); legal/data protection reviewer (lawful use, image rights, account rules); research author (method).
**Updated:** 2026-11-17.
**Sources:** `01-pattern-evidence-matrix.md`; `research/source-register.md` SRC-006–SRC-011; `prompts/01-public-pattern-investigation.md`; `Shein/AGENTS.md` §Scope; `14-source-audit.md` §6.
**Dependencies:** Owner-provided recordings/screenshots if any; public web access; no special tooling.
**Open questions:** §8 — especially whether the owner can supply normal-use recordings of public pages without private data.

---

## 1. Purpose and hard boundaries

Understand **user problems and public UX patterns** so ShopSure can design independently for Zimbabwe. Do **not** copy SHEIN assets, source, trade dress, private APIs or visual identity, and do not attempt to learn a competitor's server-side ranking.

| Allowed | Not allowed |
|---|---|
| Public webpages and help/FAQ pages reachable without login | Decompiling, disassembling or reverse-engineering any third-party APK absent explicit authorisation and legal review |
| The owner's own normal-use screen recordings/screenshots of public pages, with personal data removed | Authenticated/private endpoints, account scraping, bypassing rate limits, CAPTCHAs or access controls |
| Public screenshots from press/product documentation, with source and rights noted | Capturing other users' data, private messages, order details or cookies |
| Official seller/merchant documentation and public platform docs | Copying logos, product photography, layout assets, exact copy or branding |
| Public examples from **several** commerce platforms | Treating an APK or a client binary as evidence of a server-side algorithm |

**No browser automation against accounts, no collected private APIs, no competitor credentials.** If a page requires login, it is out of scope unless the owner supplies an already-lawful recording with PII removed.

---

## 2. Source tiers and current register

| Tier | Source | Current status (2026-11-17) | Use |
|---|---|---|---|
| A — public official page | SRC-007 `https://us.shein.com/faq/detail?id=161960` | Observed earlier: camera icon, album option, failure guidance; help copy only | Supports problem statements, never architecture claims |
| A — public official page | SRC-006 `https://m.shein.co.uk/ranking-policy-a-1979.html` | Title/metadata only on re-fetch; factor list **uncorroborated** | Do not quote factors; show as an unresolved observation |
| A — official platform docs | SRC-010, SRC-011 (Shopify recommendations) | Retrieved and documented earlier | Pattern evidence for eligibility and `related`/`complementary` intents |
| A — official platform docs | Other public commerce platforms (e.g. marketplace help pages, Shopify/Magento/WooCommerce docs) | To be collected by the method in §4 | Prevent a one-platform clone |
| B — owner-supplied normal-use recording/screenshot | Public pages only, PII redacted | Not yet supplied | Optional; expands account-state coverage |
| C — secondary reporting | ASOS Style Match reporting in `01` | Secondary only | Context, never primary proof |

An observation from Tier B or C is labelled as such; it never outranks Tier A.

---

## 3. Account-state coverage matrix

Each row must have at least one lawful source or be explicitly marked **not observed**. "Not observed" is a valid result — it is not a reason to invent behaviour.

| # | State / moment | Questions to answer | Linked requirements |
|---|---|---|---|
| S1 | First launch / onboarding | What is asked before browsing? Can it be skipped? Is personalisation explained? | SS-DISC-006, SS-DISC-007, SS-AN-008 |
| S2 | Guest with no history | What is the default surface? Is there an empty-state action? | SS-DISC-001, SS-DISC-005, SS-DISC-013 |
| S3 | Signed-in, empty history | Is there a visible "tell us what you like" step? Is it mandatory? | SS-DISC-006, SS-AN-009 |
| S4 | Search (known term) | Where is search? Are suggestions scoped to catalogue attributes? | SS-DISC-014, pattern P16 |
| S5 | Search (no results) | Is the empty state honest and actionable? | SS-DISC-013 |
| S6 | Compare / similar items | Are substitutes and complements distinguished? | SS-LOOK-021–034, pattern P4 |
| S7 | Sizing / fit information | Are measurements shown? Is any body inference claimed? | Pattern P12; ADR-24 (no body inference) |
| S8 | Cart and price display | Is the displayed price explained? Are extra fees visible? | SS-DISC-018, SS-COM-001–003 |
| S9 | Checkout entry and payment choice | What is shown before money is taken? Is status pending explicit? | SS-PAY-005, SS-PAY-014 |
| S10 | Network failure / offline | What is cached, what is disabled, is staleness labelled? | SS-DISC-012, SS-VIS-014, SS-COM-013 |
| S11 | Notifications | What is notified, and can it be disabled? | SS-COM-012, SS-AN-015 |
| S12 | Returns / refunds / disputes | Is a policy visible before purchase? What states are shown? | SS-COM-009/015, SS-PAY-015, Q-06-04 |
| S13 | Direct-contact attempts | Are phone/social/off-platform links present? | SS-SEC-001–006; ShopSure must always reject them |
| S14 | Modifier keys / keyboard / accessibility | Are non-visual routes available to every action? | SS-DISC-019, SS-VIS-015, SS-LOOK-016 |

**Public-only constraint:** S9, S11 and S12 may not be observable without an account or a purchase. Record **not observed** unless the owner supplies a lawful redacted recording. Do not create test orders on a competitor.

---

## 4. Observation record schema (one row per pattern)

Every observation is stored in `research/source-register.md` (summary) and, for richer records, in a new appendix there. Required fields:

| Field | Rule |
|---|---|
| `reference/source` | Exact URL or recording file name; Tier A/B/C; access date |
| `observation_method` | `public page read`, `public screenshot`, `owner normal-use recording`, `official docs`; never "app reverse engineering" |
| `date` | YYYY-MM-DD |
| `app_version` | If known from the page/recording; otherwise `unknown`, not guessed |
| `screenshot/timestamp` | File path or timestamp in the redacted recording; rights statement |
| `account_state` | S1–S14 from §3 |
| `user_problem` | One sentence, neutral, no competitor marketing language |
| `observation` | What was actually seen, paraphrased; no copied copy or imagery |
| `evidence_type` | `Observed` / `Documented` / `Secondary` / `Inferred` / `Proposed` / `Verified repo` (from `01`) |
| `hypothesis` | Why it might help ShopSure; explicitly a hypothesis if backend behaviour is implied |
| `confidence` | High / Medium / Low + rationale |
| `shopSure_original_design` | The independent design, with requirement IDs |
| `privacy_security_concerns` | Data, consent, contact-bypass, deception or rights risk |
| `acceptance_test` | A test that would prove the ShopSure design, not the competitor's behaviour |
| `unknown` | What the source does **not** tell us |

**Backend-ranking rule:** any statement about how a competitor ranks, filters, embeds, caches or personalises is `Inferred`/hypothesis. An APK is **not** evidence of a server-side recommendation algorithm. No internal weight is ever assigned to a competitor.

---

## 5. Procedure

1. **Collect** Tier A pages for S1–S14 where public; record exact URL, access date and a short paraphrase.
2. **Diversify** sources: at least one non-SHEIN public commerce platform for each pattern family (discovery, eligibility, cart, returns). This prevents a one-platform clone.
3. **Redact** any owner-supplied recording: remove names, addresses, order numbers, phone numbers and private messages before storing it.
4. **Label** each row with evidence type and confidence. Reject a row if source, date or method is missing.
5. **Derive** a ShopSure-original design and acceptance test. If no original design follows, delete the row — observation for its own sake is not a deliverable.
6. **Cross-reference** the 137 requirements and G1–G10 problems in `10-acceptance-matrix.md` §6. An observation that maps to no requirement is either a new product question for the owner or discarded.
7. **Review** with the data protection reviewer before any observed pattern influences a shipping UI, especially for imagery, sizing and search text.

---

## 6. Pattern families to investigate (starting set)

| Family | Existing pattern IDs | New question to answer | Do not infer |
|---|---|---|---|
| Discovery surfaces | P1, P3, P6–P8, P17 | Which states are honest for a guest with no signal? | Competitor ranking weights or feed model |
| Eligibility and trust | P5, P10, P11 | How is "available" explained without fake urgency? | Whether a competitor's stock count is real |
| Recommendation intents | P4, P12 | How are complements separated from substitutes? | Any cross-retailer backend matching method |
| Visual entry points | P1, P2 | What consent and failure copy is used publicly? | Embedding model, vector store or similarity threshold |
| Commerce honesty | P13, P14, P18 | Where is payment pending explained and contact avoided? | Payment provider internals |
| Low-data operation | P15, P17 | What is cached and what is labelled stale? | Measured data savings unless measured by us |

**Rejected patterns remain rejected** (P8 opaque infinite personalisation as default, P9 sponsored placement without policy, fabricated urgency, AI body measurement). Observation must not revive them without an owner decision.

---

## 7. Acceptance tests for the method itself

| ID | Test | Pass condition |
|---|---|---|
| OBS-T01 | Source completeness | Every stored row has source, method, date, evidence type and confidence |
| OBS-T02 | Account-state coverage | All S1–S14 have at least a source or an explicit `not observed` marker |
| OBS-T03 | No proprietary internals | No row asserts a competitor algorithm, weight, model, vendor or private endpoint as fact |
| OBS-T04 | Multi-platform | Every pattern family cites at least one non-SHEIN public source |
| OBS-T05 | Rights and PII | No copied brand asset, product photo or personal data in stored evidence |
| OBS-T06 | Traceability | Every ShopSure design row maps to at least one `SS-*` requirement or an owner question |
| OBS-T07 | Honest uncertainty | Backend-ranking statements are labelled hypothesis; unknowns are explicit |

These are tests **for the research method**, not product tests, and were **not executed** in this run beyond applying the labels to the existing `01` rows as a spot check.

---

## 8. Open questions and end-of-plan report

1. Will the owner supply redacted normal-use recordings for S9/S11/S12? If not, those states remain `not observed`.
2. Which additional public commerce platforms should be in the mandatory diversity set?
3. Who is the legal reviewer for image rights and recording use?
4. Is a separate appendix in `research/source-register.md` preferred over a new observations file?

- **Files written this stage:** `Shein/outputs/16-observation-plan.md`.
- **Evidence used:** existing public sources in the register; no new app observation in this run.
- **Findings:** SRC-006 remains title-only; public-only method prevents private-backend claims by construction.
- **Blocked items:** authenticated states without owner-supplied redacted recordings.
- **Next recommended investigation:** execute OBS-T01–T07 against real public pages in a separate, lawful session; then proceed to `17-vertical-slice-plan.md`.
