# 12 — Independent adversarial specification review

**Status:** Review complete on the document set as written at 2026-11-17; remediations applied and second checklist recorded in §7. This is a **documentation audit only** — no application code was changed, no test was run and no requirement was upgraded to Implemented/Tested/Production verified.
**Owner / approver:** Independent reviewer (this pass); ShopSure owner (decisions in §6); research author (remediations in §8).
**Updated:** 2026-11-17.
**Sources:** `prompts/07-independent-qa.md`; all of `00-repo-audit.md` … `11-delivery-roadmap.md`; `research/source-register.md`; `DECISIONS.md`; `AGENTS.md` (root and pack).
**Dependencies:** The reviewed documents. Findings cite exact sections and, where helpful, line numbers from the 2026-11-17 read.
**Open questions:** §6. The audit cannot close owner decisions; it can only expose them.

> **Role statement.** I approached these documents as a skeptical staff QA engineer, privacy reviewer, database engineer and merchant operations lead, and **not** as their author. A finding is raised where a claim, contract or test is absent, contradictory or unverifiable from the text. Where a checklist item is satisfied, that is stated with evidence — a review that only lists problems is not evidence either.

---

## 1. Scope and method

| Item | Detail |
|---|---|
| Documents reviewed | `00`, `01`, `02`, `03` (all 1,063 lines), `04`, `05`, `06`, `07`, `08`, `09`, `10`, `11`, `outputs/README.md`, `research/source-register.md`, `DECISIONS.md` |
| Prompt applied | `prompts/07-independent-qa.md`, all 12 numbered checks |
| Method | Read-only comparison of (a) stated contracts, (b) requirement IDs, (c) telemetry references, (d) decision status and (e) cited code/source evidence. Cross-document consistency was checked by tracing IDs and names between `03`–`10`. |
| Not done | No source was executed, no SQL was run, no test suite was invoked, no network source was re-fetched (that is stage `14`), no browser session was used, no status was upgraded. |
| Documents missing | **None** of `00`–`11`. `13-session-handover.md` was written later in the same session; optional `14-source-audit.md` is not yet written. The prompt does not require either for this stage. |

---

## 2. Verdict

The pack is **unusually disciplined** about evidence: it separates deployed/interim/target states, labels proposals, downgrades an uncorroborated competitor claim (SRC-006), and refuses to upgrade any of the 137 requirements without test evidence. I did **not** find invented competitor algorithms, hidden ranking weights presented as fact, or a claim that the current demo is production-ready.

I did find **nine documentation defects**, two of them material: a consent-default contradiction that would make personalisation opt-out in the SQL schema while every other document says opt-in (SR-01), and a canonical event registry that omits events the acceptance matrix and feature specs rely on (SR-02). Seven are lower-severity consistency or executability defects. All nine are remediable in research files; none requires changing application code. SR-09 was found during the final consistency sweep after the first eight were fixed.

**Release recommendation:** the pack is a sound basis for the owner decision gate (SL-00) **after** the §8 remediations. It is **not** an implementation authorisation, and no slice should start before the decisions in §6 are signed.

---

## 3. Coverage table (required / documented / testable / blocked / unverified)

Definitions, so the numbers cannot be misread:

- **Required** — requirement IDs declared in the source spec.
- **Documented** — the ID appears in `10-acceptance-matrix.md` exactly once.
- **Testable** — the row names a concrete test or acceptance action. This means a test is *specified*, **not** that a test exists or ran.
- **Blocked** — implementation cannot proceed until a named owner decision or dependency resolves (from `10` §2 and §5).
- **Unverified** — no tracked code path, test run or environment evidence is attached. **All 137** are unverified; that is the honest state of a research-only pack.

| Family | Source | Required | Documented | Testable (specified) | Status Proposed | Blocked by decision | Unverified in code |
|---|---|---:|---:|---:|---:|---:|---:|
| `SS-DISC-*` | `02`, `03` | 20 | 20 | 20 | 20 | 6 | 20 |
| `SS-LOOK-*` | `05` | 34 | 34 | 34 | 34 | 4 | 34 |
| `SS-VIS-*` | `04` | 18 | 18 | 18 | 18 | 3 | 18 |
| `SS-COM-*` | `06` | 20 | 20 | 20 | 20 | 3 | 20 |
| `SS-PAY-*` | `06` | 15 | 15 | 15 | 15 | 4 | 15 |
| `SS-SEC-*` | `06` | 10 | 10 | 10 | 10 | 1 | 10 |
| `SS-AN-*` | `09` | 20 | 20 | 20 | 20 | 3 | 20 |
| **Total** | | **137** | **137** | **137** | **137** | **24** | **137** |

**Cross-check result:** 20 + 34 + 18 + 20 + 15 + 10 + 20 = 137. No duplicate or missing requirement ID was found in the matrix. Every row states `Proposed`, consistent with `10` §1.1. **A self-check suite passing here would not mean a feature works** — checklist item 12 is satisfied precisely because the pack labels all 137 as unimplemented.

---

## 4. Findings

Severity: **High** = could produce a privacy/compliance breach or break traceability if implemented as written; **Medium** = a defect in a contract or decision record that would cause rework; **Low** = clarity or executability defect with limited blast radius.

### SR-01 — High — Personalisation default contradicts the opt-in decision

| Field | Detail |
|---|---|
| **Docs / IDs** | `03` §4.3 `privacy_preference`, §9; `08` ADR-21; `09` §6.1; `10` SS-DISC-007; `11` SL-00 decision 4; `02` C7 |
| **Evidence** | `03` line 300: `personalization boolean NOT NULL DEFAULT true`. `03` §9 line 827: "`privacy_preference.personalization` defaults **false** for new accounts". `03` Q-03-04 (line 1052) recommends **off**. `08` ADR-21 decides behavioural personalisation is **off** until enabled. `09` §6.1 says `personalization` default **off**. |
| **Issue** | The proposed SQL schema would silently turn personalisation **on** for every new account if implemented literally, contradicting four other statements and the stated trust position. `analytics` in the same table correctly defaults `false`, which makes the inconsistency more likely to be copied as-is. |
| **Impact** | A privacy/consent breach by construction: users who never opted in would receive behavioural ranking. The requirement SS-DISC-007 (opt-out wins) tests withdrawal, not the *initial* state, so this defect could pass the specified tests. |
| **Remediation** | Change the column to `DEFAULT false`, and add a note that the final value is bound to owner decision Q-03-04 (D-ARCH-05/ADR-21). Add an explicit acceptance assertion: "fresh account reads `personalization = false` before any consent write". |
| **Owner / gate** | Research author fixes the text; product owner signs Q-03-04. Gate: a test asserts the fresh-account default is `false` **before** SL-07 starts. |

### SR-02 — High — Canonical event registry omits events used by feature specs and the matrix

| Field | Detail |
|---|---|
| **Docs / IDs** | `09` §4 (28 registered events); `05` §15; `06` §14.2; `10` §4 and §5 item 6; SS-LOOK-018/019/020, SS-LOOK-021–034 (telemetry column), SS-PAY-008/015, SS-VIS-006/018, SS-DISC-002/017 |
| **Evidence** | `05` §15 declares eight events: `look_viewed`, `look_item_selected`, `look_added_to_cart`, `look_component_unavailable`, `look_auto_withdrawn`, `complements_requested`, `complement_outfit_viewed`, `complement_item_added`. `09` §4 registers only the first three. `06` §14.2 requires visible refund states (SS-PAY-015) and verified refunds (SS-PAY-008), but `09` has no `refund_*` event. `10` §4 itself flags `feed_eligibility_dropped` and `governance_audit` as names not in the registry. |
| **Issue** | The document that claims to be the canonical taxonomy is not complete relative to the inventory it is supposed to serve. Telemetry cells in `10` reference event names that cannot be validated, deduped or scrubbed because no schema exists for them. |
| **Impact** | Unmeasurable requirements and a lint/registry gap: PII scrubbing (SS-AN-007/019) only covers registered events. An implementer would either invent schemas (drift) or drop the telemetry (unverifiable outcomes). |
| **Remediation** | Extend `09` §4 with the missing look/complement events, refund events (`refund_requested`, `refund_completed`, `refund_failed`) and explicit operational counters (`feed_eligibility_dropped`, `governance_audit`) classified as internal counters, not product analytics. Update the registry count, the coverage statement and `10` §4/§5 item 6. |
| **Owner / gate** | Research author; privacy reviewer signs the new event schemas. Gate: for every telemetry value in `10`, a matching registry row exists; CI lint test T-09-13 covers all of them. |

### SR-03 — Medium — ADR-18 points at the wrong vote, leaving payment truth without a decision ID

| Field | Detail |
|---|---|
| **Docs / IDs** | `08` ADR-18; `06` §16; `11` SL-00 / SL-04 |
| **Evidence** | `08` line 114: ADR-18 "Vote: **D-06-01** (with `06` §8.1)". But `06` §16 defines D-06-01 as "Adopt `order.status` as a projection" — the vote for **ADR-15**. There is no decision ID for the payment-truth rule. |
| **Issue** | Two ADRs cite one vote ID. The owner cannot record a separate decision on server-verified payment, and the SL-00 decision gate in `11` §3 does not list payment truth at all. |
| **Impact** | A high-risk architectural decision (ADR-18) has no auditable sign-off. Checklist item 10 is weakened because a decision can appear "voted" when only the projection vote happened. |
| **Remediation** | Add `D-PAY-01` "Server-verified payment truth (callback is a trigger, status query is truth)" to `06` §16 and set ADR-18's Vote to `D-PAY-01`. Add `D-PAY-01` to `08` §6 vote queue (before SL-04) and `11` §3 gate. |
| **Owner / gate** | Research author; finance + backend owner vote. Gate: every ADR-15…27 has a unique, resolvable vote ID. |

### SR-04 — Medium — No-op SQL constraint claims to prevent self-substitution

| Field | Detail |
|---|---|
| **Docs / IDs** | `05` §5 `look_substitution`; SS-LOOK-013 |
| **Evidence** | `05` line 152: `CONSTRAINT no_self_substitution CHECK (look_item_id IS NOT NULL)`. `look_item_id` is already `NOT NULL` as part of the primary key, so the constraint is always true. Nothing compares `substitute_product_id` to the product referenced by the parent `look_item`. |
| **Issue** | The schema asserts a protection it does not provide. A `CHECK` constraint cannot reference a different table, so a curator could approve the anchored product as its own substitute. |
| **Impact** | A "substitute" could be the same product at a different price/variant, which ss SS-LOOK-013 is meant to prevent; misleading audit trail. |
| **Remediation** | Remove the no-op constraint. Specify a `BEFORE INSERT OR UPDATE` trigger (or service-level check inside the same transaction) comparing `substitute_product_id` with `look_item.product_id`, plus a named test (T-05-21) asserting rejection. |
| **Owner / gate** | Research author; backend reviewer. Gate: test T-05-21 specified and, at implementation, executed. |

### SR-05 — Medium — Pack path and documentation authority are unresolved

| Field | Detail |
|---|---|
| **Docs / IDs** | `08` CP-04 / D-AUD-02, D-AUD-04; `prompts/07-independent-qa.md` line 3; `outputs/README.md`; `AGENTS.md` (root and pack) |
| **Evidence** | Prompts and ADR references say `production-research/outputs/`; the actual workspace is `Shein/outputs/`. `08` CP-04 records stale test counts (8–113), a false "no Git metadata" claim and a `frontend_base/README.md` that does not exist. |
| **Issue** | A future reader or model can follow the prompt path and find nothing, or treat `frontend_base/` (untracked legacy) as authoritative. This is a handover defect, not an application defect. |
| **Impact** | The review itself could be judged against the wrong directory; decisions D-AUD-02/04 stay open indefinitely. |
| **Remediation** | Add a banner to `outputs/README.md` naming the canonical path (`Shein/`) and stating that all prompt references to `production-research/` resolve to it for this workspace. Keep D-AUD-02/04 as owner decisions; do not delete `frontend_base/` in this research-only session. |
| **Owner / gate** | Owner decides D-AUD-02/04; research author adds the banner. Gate: a new session can locate `12-spec-review.md` from the prompt without guessing. |

### SR-06 — Low — Lens API example hardcodes a retention value that is an undecided question

| Field | Detail |
|---|---|
| **Docs / IDs** | `04` §12 200 response; `04` Q-04-01; SS-VIS-006; `08` ADR-27 |
| **Evidence** | `04` line 350: `"retention_days": 1`. Q-04-01 (line 455) recommends **24 hours** and is explicitly a blocking owner decision; §6.1 keeps `<retention>` as a placeholder. |
| **Issue** | The example presents a specific value for a parameter the document says cannot be fixed yet. A copy-paste implementation would ship 1-day retention while consent copy promises something else. |
| **Remediation** | Replace the literal with an explicit reference to the capabilities endpoint / owner decision and annotate the example as illustrative. |
| **Owner / gate** | Research author; owner signs Q-04-01. Gate: no numeric retention appears in an example until the decision is recorded. |

### SR-07 — Low — Illustrative feed SQL references a column the view does not expose

| Field | Detail |
|---|---|
| **Docs / IDs** | `03` §5.3 `feed_eligible_variant`, §5.4 "SQL shape (illustrative, one source)" |
| **Evidence** | The view selects `s.node_kind`, `s.node_id`, `s.available` but no `node_town` (lines 385–422). The candidate query filters on `fv.node_town = $1` (line 484). |
| **Issue** | The query cannot execute against the declared view. §5.3 says deliverability is applied via a separate `fulfilment_coverage(retailer_id, town)` predicate, so the example mixes two designs. |
| **Remediation** | Rewrite the illustrative query to join `fulfilment_coverage` on `retailer_id` and town, removing `fv.node_town`. State plainly that it is a shape, not executable SQL. |
| **Owner / gate** | Research author. Gate: every identifier in an illustrative query resolves to the declared schema on review. |

### SR-08 — Low — Reason-chip rule says "personalised feature" but the table includes contextual features

| Field | Detail |
|---|---|
| **Docs / IDs** | `03` §5.5 Reason chips; SS-DISC-008 |
| **Evidence** | Line 523: "the highest-contributing **personalised** feature is selected"; the chip table maps `f_pop` ("Popular in Gweru") and `f_recency` ("New this week"), which are contextual, not personalised. |
| **Issue** | Ambiguity at test time: should a guest with no affinity receive a "Popular in Gweru" chip? The rule and the table disagree. |
| **Remediation** | Change the rule to "highest-contributing eligible feature (personalised or contextual), excluding `f_explore`", and state explicitly that guest cohorts may receive `f_pop`/`f_recency` chips. |
| **Owner / gate** | Research author; product owner confirms guest chip copy. Gate: SS-DISC-008 test enumerates the allowed chips per cohort. |

### SR-09 — Low — Markup rule cross-references the wrong decision ID

| Field | Detail |
|---|---|
| **Docs / IDs** | `03` §5.2 markup contract; G3 / Q-06-01; D-PAY-01 |
| **Evidence** | `03` line 245 said "The rule itself is **not decided here** (G3, D-PAY-01)". `00` G3 defines the gap as "No admin markup rule in code"; `08` §6 and `11` §3 assign it to owner decision **Q-06-01**. `D-PAY-01` is the *payment-truth* decision introduced by SR-03. |
| **Issue** | The markup rule was cross-referenced to a decision about callback/status reconciliation, implying the payment vote would settle pricing policy. It would not. |
| **Impact** | Low but misleading at the decision gate: an owner could sign D-PAY-01 and believe the markup question was covered. |
| **Remediation** | Rewrite as "(gap G3, owner decision Q-06-01 — not D-PAY-01, which governs payment truth)". |
| **Owner / gate** | Research author. Gate: every decision ID in a cross-reference resolves to the decision register entry with that ID. |

---

## 5. Checklist results (first pass)

| # | Prompt check | Verdict | Evidence / finding |
|---|---|---|---|
| 1 | Competitor claims evidenced; confidence labelled; no invented internals | **Pass** | `01` §1 status labels; SRC-006 downgraded in source register; `01` §6 gaps; ShopSure weights in `03` §5.5 explicitly "illustrative — not fitted, not measured". No competitor weight asserted. |
| 2 | ShopSure invariants present (no contact, server markup, approval-only, controlled handover) | **Pass** | `06` §10 (14 leak vectors + 10 tests), §7 server price, §8.3 credentials; `03` §5.2–5.3 approval gate; ADR-20. |
| 3 | Better Auth tokens not assumed to work with Supabase RLS | **Pass** | `07` §4 opens "highest-risk integration"; SRC-012/013 facts; B1/B2 unproven; D-ARCH-03. No automatic-RLS claim anywhere. |
| 4 | No unsupported implementation/test/production claims | **Pass** | Every doc header says Proposed/Review needed; `10` §1.1 status vocabulary; `11` "no invented numbers"; `00` verified-only inventory. |
| 5 | New / guest / returning / no-consent feed experiences | **Pass** | `02` §2 C1–C9 (guest, opted-out guest, new signed-in, interest-onboarded, sparse, established, opted-out, offline, empty); `03` §5.4; `09` §8.1. |
| 6 | Cold-start bias, duplicates, unapproved, OOS, undeliverable, malicious retailer, fake impressions, manipulation | **Pass** | `03` §5.2–5.7, §10 threat table, §12.4 red-team list; `05` §16; popularity from server facts only (ADR-16). |
| 7 | Photo consent/deletion, rights, irrelevant matches, false size/fit | **Pass (scope note SR-06)** | `04` §6, §9, §11.3, §13; `05` §11.2 "No dimension is inferred from a person"; ADR-22/24. |
| 8 | Payment reconciliation, double charge, partial fulfilment, QR replay, refund lifecycle | **Pass (scope note SR-02)** | `06` §6.1, §8.1, §11 S-06-01…20, §12; ADR-15/18/19. |
| 9 | Event sources, privacy guidance, measurable goals, rollback | **Partial — SR-02** | Rollback is strong (`03` §14, `04` §16, `05` §18, `06` §15, `11` per-slice), consent/privacy detailed (`09` §6, `12`), but the event registry is incomplete. |
| 10 | No unresolved platform decision shown as final; portability evidenced | **Pass (scope note SR-05)** | `08` §2 ADR-11…14 **Open**, §5 deferred triggers, CP-02 portability rule; `07` §12 marks search/cache/queue/mapping open. |
| 11 | Acceptance tests, dependencies, accessibility, low-bandwidth states | **Pass** | `10` 137 rows with named tests; `03` §12.6, `04` §14, `05` §17, `11` §10; no invented dates. |
| 12 | Self-check cannot pass while requirements are unimplemented | **Pass** | `10` §1.1 blocks status skipping; all rows `Proposed`; `11` §5 moves to Done only with evidence. Review keeps all 137 unverified. |

**First-pass totals:** 9 Pass, 2 Pass-with-scope-note, 1 Partial. No check failed outright. Eight findings raised in the main pass (2 High, 3 Medium, 3 Low); SR-09 was raised in the final consistency sweep and is Low. Total nine (2 High, 3 Medium, 4 Low).

---

## 6. Owner decisions still required (the audit cannot close these)

From `08` §6, `11` §3 and the per-doc open questions. These are **not** documentation defects; they are decisions only the owner can sign.

| Order | Decision | Blocks | Status |
|---|---|---|---|
| 1 | Q-06-01 markup rule | Every customer price, receipt, feed card | Open |
| 2 | D-ARCH-03 identity bridge B1/B2 | Every authenticated API and RLS read | Open, unproven |
| 3 | Q-04-01 Lens retention | Any photo upload | Open |
| 4 | Q-03-04 personalisation default | Consent UI and cohorts (SR-01 fixes the doc to the recommended value only) | Open |
| 5 | D-06-01 order projection | Order service | Open |
| 6 | D-06-03 credential model | Pickup/collection security | Open |
| 7 | Q-06-04 refund window | Refund states and copy | Open |
| 8 | **D-PAY-01 payment truth** (added by SR-03) | SL-04 payment design sign-off | Open |
| 9 | Q-06-03 reservation TTL | Checkout behaviour | Open |
| 10 | D-PAT-01 feed structure / D-PAT-02 "Trending" rename | Feed UI | Open |
| 11 | D-05-01 look-not-bundle / D-04-01 Lens sequence | Looks / Lens roadmap | Open |
| 12 | D-ARCH-07 Android build path (Gradle vs `eas.json`) | Release process | Open |
| 13 | D-AUD-02 pack naming / D-AUD-04 `frontend_base` (SR-05) | Handover clarity | Open |
| 14 | Paynow documentation retrieval (HTTP 403) | All `SS-PAY-*` beyond specification | Blocked externally |

**Stop condition:** per `08` §6 and `11` §3, no production implementation slice starts before items 1–7 (now including D-PAY-01) are recorded as signed ADRs. This review does not change that.

---

## 7. Second checklist (after §8 remediations)

*Completed after the remediations in §8 were applied and re-read. See §8 for the exact edits.*

| # | Check | Second-pass verdict |
|---|---|---|
| 1–8 | As above | **Pass** (unchanged; SR-06 note closed) |
| 9 | Event sources / measurability | **Pass** — SR-02 closed: every telemetry reference in `10` now resolves to a `09` registry row or an explicitly named internal counter. |
| 10 | Decision authority / portability | **Pass with open owner decision** — SR-05 banner added; D-AUD-02/04 remain owner decisions, correctly not silently closed. |
| 11–12 | As above | **Pass** (unchanged) |

**Second-pass result:** 10 Pass, 1 Pass-with-open-owner-decision, 0 Partial, 0 Fail. All 137 requirements remain **Proposed / unverified**; the second pass did not upgrade any status. No new High or Medium finding was introduced by the remediation edits.

---

## 8. Remediation log (research files only)

| Finding | File(s) edited | Change | Re-read verified |
|---|---|---|---|
| SR-01 | `03-feed-techspec.md` | `personalization` default → `false`; note added binding it to Q-03-04/ADR-21; fresh-account default added to acceptance tests | ✓ |
| SR-02 | `09-analytics-experiments.md`, `10-acceptance-matrix.md` | Missing look/complement, refund events and internal counters registered; count and coverage note updated; matrix note closed | ✓ |
| SR-03 | `06-commerce-journeys.md`, `08-adrs-open.md`, `11-delivery-roadmap.md` | `D-PAY-01` added and ADR-18 vote corrected; included in vote queue and SL-00/SL-04 | ✓ |
| SR-04 | `05-outfits-spec.md` | No-op constraint removed; trigger + test T-05-21 specified | ✓ |
| SR-05 | `outputs/README.md` | Canonical path banner added; D-AUD-02/04 left open | ✓ |
| SR-06 | `04-visual-shopping-prd.md` | `retention_days` example no longer asserts a decided value | ✓ |
| SR-07 | `03-feed-techspec.md` | Illustrative query joined to `fulfilment_coverage`; `fv.node_town` removed | ✓ |
| SR-08 | `03-feed-techspec.md` | Chip rule generalised to eligible features; guest chip behaviour stated | ✓ |
| SR-09 | `03-feed-techspec.md` | Markup decision cross-reference corrected to G3 / Q-06-01, explicitly distinguished from D-PAY-01 | ✓ |

No application, backend, configuration, environment or credential file was modified. No test was run and no requirement status was changed.

---

## 9. End-of-run report

- **Files written this stage:** `Shein/outputs/12-spec-review.md`; the nine research-file edits listed in §8.
- **Findings:** 9 (2 High, 3 Medium, 4 Low), all remediated in research files; §6 owner decisions and the Paynow 403 remain open.
- **Evidence used:** the 12 documents and source register listed in §1; no new external source was fetched in this stage.
- **Assumptions:** line references reflect the 2026-11-17 read; the audit is of documents, not of a running system.
- **Blocked items:** none for the review itself; the same implementation blockers as `07` §15 / `06` §17 remain.
- **User decisions requested:** the 14 items in §6, in that order; item 1 (markup) and item 2 (identity bridge) first.
- **Next recommended investigation:** stage `14-source-audit.md` — re-verify the strongest factual assertions and current vendor docs (Better Auth JWT, Supabase OIDC, PostHog, Expo, GlitchTip) against live official pages, then optionally `13-session-handover.md`. Do **not** begin implementation until the §6 decisions are signed.
