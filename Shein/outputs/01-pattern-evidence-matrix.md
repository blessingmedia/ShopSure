# 01 — Pattern evidence matrix

**Status:** Review needed. Comparative research + independent ShopSure proposals.
**Owner / approver:** ShopSure product owner.
**Updated:** 2026-11-17.
**Sources:** `SRC-006`, `SRC-007`, `SRC-008`, `SRC-010`–`SRC-015` in `../research/source-register.md`. Retrieval notes and confidence are recorded there.
**Dependencies:** `00-repo-audit.md` (current ShopSure navigation and capabilities).
**Open questions:** Which discovery surfaces are in scope for P0; whether sponsored placement will ever be permitted; whether photography is retailer-supplied only.

**Evidence labels:** **Observed** = I retrieved the public page/screen content in this session; **Documented** = primary provider documentation states it; **Secondary** = credible reporting, not first-party; **Inferred** = my reasoning; **Proposed** = ShopSure-original design; **Verified repo** = file/line evidence. No private ranking weights, model internals or proprietary assets are asserted anywhere.

---

## 1. What was actually retrieved (and what was not)

| Source | What I retrieved | Status | Limit |
|---|---|---|---|
| SHEIN visual-search FAQ `us.shein.com/faq/detail?id=161960` | Steps: camera icon beside search, scan/photograph, "Pick from Album"; tips on lighting/blur; "out of stock or no longer available"; app-only | **Observed** 2026-11-17 | Marketing/help copy, not architecture |
| SHEIN marketplace ranking policy `m.shein.co.uk/ranking-policy-a-1979.html` | Page exists with that title; body not returned to the fetch tool | **Documented (existence only)** | Cannot quote factors; do **not** repeat the earlier register's factor list as verified |
| SHEIN seller channel page `webinars.seller-us.shein.com/shein-channel-engine` | Not retrieved this session | **Registered only** | Do not use as evidence until read |
| Shopify Product Recommendations API | `intent=related` / `intent=complementary`; `pr_prod_strat`, `pr_rec_pid`, `pr_ref_pid` tracking parameters; 1–10 limit; 404/422 errors | **Documented** 2026-11-17 | Platform behaviour, not a fashion competitor's ranking |
| Shopify help: recommendation eligibility | Recommended product must be Active, not Unlisted, price > 0, not a gift card, published; complementary must have stock > 0; excludes items already in cart; auto strategies are purchase history → description → related collections | **Documented** 2026-11-17 | Merchant documentation |
| ASOS "Style Match" | Photo/screenshot → visually similar ASOS items; launched 2018 | **Secondary** (FashionNetwork, Marie Claire, agency blog) | Not first-hand; no official ASOS page retrieved |
| Better Auth JWT plugin | Asymmetric JWTs, `/jwks`, issuer/audience/expiry defaults (15 min), rotation + grace period | **Documented** 2026-11-17 | Version-dependent; pin on implementation |
| Supabase third-party auth | First-class providers: Clerk, Firebase, Auth0, Cognito, WorkOS, **Custom OIDC**; asymmetric JWT + `kid` required; keys refreshed up to 30 min; Supabase Auth cannot be disabled | **Documented** 2026-11-17 | Better Auth is **not** first-class — see `08` |
| PostHog analytics best practices | Naming convention, distinct-ID design, backend-preferred tracking, out-of-order mobile delivery, internal-user filtering | **Documented** 2026-11-17 | Vendor guidance |
| Expo SQLite | KV store persists across restarts; FTS and `sqlite-vec` are config-plugin options requiring a rebuild | **Documented** 2026-11-17 | Relevant to P0 offline cache and P3 on-device vectors |

**Not asserted:** SHEIN's ranking weights, candidate-generation sources, embedding model, database, cache, event schema, or the exact behaviour of its home feed. I did not inspect the SHEIN app or an authenticated session.

---

## 2. Pattern matrix

Legend for **I/E/C**: Impact (H/M/L), Effort (H/M/L), Confidence in the *pattern* (H/M/L). Priority is the ShopSure proposal. "Reject" rows are deliberately kept to show what was considered and refused.

| # | Competitor / pattern | Source + date | Observation | Evidence type | Customer job | ShopSure-original direction | Privacy / security risk | I/E/C | Pri | Rejection reason |
|---|---|---|---|---|---|---|---|---|---|---|
| P1 | SHEIN: camera entry beside search | SRC-007, 2026-11-17 | Visual search is a first-class entry point next to text search, with camera *and* album | Observed | "I saw it; find it" | **ShopSure Lens** entry in the Discover header; camera + album + "describe instead" fallback | Photo may contain faces, addresses, metadata | H/M/M | P2 | — |
| P2 | ASOS Style Match: photo → visually similar catalogue items | Secondary, 2026-11-17 | Upload/screenshot returns similar items sold by the same retailer | Secondary | Same as P1 | Same as P1, but promise **only** "similar items in ShopSure's approved catalogue", never "the exact item" | False expectation, body/face inference | H/M/M | P2 | — |
| P3 | SHEIN: "out of stock/no longer available" guidance when recognition fails | SRC-007 | Help text tells users an unrecognised item may be unavailable | Observed | Understand failure | Explicit "no close match" state with manual category/colour/price filters; never fabricate a match | None | M/L/H | P2 | — |
| P4 | Shopify: `related` vs `complementary` recommendation intents | SRC-010, 2026-11-17 | Two distinct jobs: substitutes vs add-ons; both exposed as one API with an `intent` switch | Documented | Complete an outfit / find alternatives | **ShopSure Looks** models "complete the look" separately from "more like this"; different ranking, different slots | Cross-retailer stock, rights | H/M/H | P1 | — |
| P5 | Shopify: eligibility precedes recommendation | SRC-011 | Active, published, priced, in-stock (complementary strictly > 0), not already in cart | Documented | Trust | Hard eligibility view runs **before** ranking; adds ShopSure-specific retailer suspension, deliverability, approval expiry | Unapproved/OOS leakage | H/L/H | P0 | — |
| P6 | SHEIN: discovery-first merchandising | SRC-008 (registered, not retrieved) | Seller material frames discovery/visual merchandising as central | Registered only | Browse without intent | Editorial rails *plus* ranked grid, but every rail is generated from eligible inventory | Promotion bias | M/M/L | P1 | — |
| P7 | Marketplace "trending" rails | Shopify/industry pattern, **Inferred** | "Trending" usually means recent aggregate engagement, not catalog order | Inferred | Social proof | Trending requires a documented, time-decayed, bot-resistant signal; until then label it **"New this week"**, not "Trending" | Fake engagement, seller gaming | H/M/M | P1 | Current ShopSure "Trending" label is unsupported by its data (repo audit G4) |
| P8 | Endless personalised feed with no controls | Common pattern, **Inferred** | Infinite feeds maximise time-in-app but obscure why items appear | Inferred | Control | Explainable rails ("Because you chose Women"), personalisation pause, reset interests, hide item | Manipulation, over-collection | H/M/H | P1 | Reject opaque infinite personalisation as default |
| P9 | Sponsored placement inside organic feed | Common marketplace pattern, **Inferred** | Paid slots can be mistaken for relevance | Inferred | Discover better products | If ever introduced: max 1 per 10 cards, explicit "Sponsored", excluded from best-seller claims, separate reporting | Deceptive ranking | M/H/L | P3 | Reject until owner approves an ads policy |
| P10 | Urgency/scarcity cues ("Only 2 left", countdowns) | Common pattern, **Inferred** | Can pressure users; often unverified | Inferred | Decide quickly | Show stock only when server-authoritative and ≤ threshold; no countdown timers; no fake "X viewing" | Deception | M/L/H | P1 | Reject fabricated urgency |
| P11 | Reviews and ratings on PDP | Common pattern, **Inferred** | Social proof reduces risk for unknown sellers | Inferred | Reduce purchase risk | Verified-purchase reviews only; moderation; no review gating; separate retailer-quality score not shown as a star rating | Fake reviews, defamation | H/H/M | P2 | — |
| P12 | Size guidance with model measurements | Retail standard, **Inferred** | Reduces returns when honest | Inferred | Fit confidence | Per-garment measurements + cm/in + "fits small/large" only from returned-item data; never predict fit from a photo | Body inference | H/M/M | P2 | Reject AI body measurement in P2 |
| P13 | Collection-centre pickup with code | ShopSure existing (Verified repo) | Distinct credential + PIN + single-use release | Verified repo | Safe handover | Keep and harden server-side; do not redesign | QR replay, insider fraud | H/M/H | P0 | — |
| P14 | Pay-now-then-fulfil with server verification | Industry norm, **Inferred** | Client success screens are not proof of payment | Inferred | Trust | **SurePay**: server-only payment truth, idempotent order creation, explicit pending state | Forged success, double charge | H/H/H | P0 | — |
| P15 | Low-bandwidth image-heavy feeds | Zimbabwe context, **Inferred** | Large imagery is the dominant data cost | Inferred | Affordable browsing | Responsive image variants, explicit data-saver mode, text-first skeleton, "load images" toggle | None | H/M/H | P0 | — |
| P16 | Predictive search suggestions | Common pattern, **Inferred** | Helps users who do not know vocabulary | Inferred | Find faster | Suggestions from approved catalogue attributes only; no PII, no other users' queries | Query privacy | M/M/M | P1 | — |
| P17 | Infinite scroll with no pagination guarantees | Common pattern, **Inferred** | Duplicates and reordering frustrate users | Inferred | Continuity | Keyset cursor + snapshot id; no duplicates within a session; "You're all caught up" terminal state | None | M/M/H | P0 | — |
| P18 | Retailer storefront pages | Marketplace norm, **Inferred** | Useful for repeat buying, but can leak contact details | Inferred | Buy from a trusted seller | ShopSure storefront shows approved identity, location area and catalogue; **no phone, address, socials, external links, or "visit us"** | Direct-contact bypass | H/L/H | P1 | — |

---

## 3. Three ShopSure-original feed organisation options

The feed must work before search and with zero history. These are alternatives, not a decision.

### Option A — "Editorial first, ranked second"
- Hero editorial + 3 curated rails, then a ranked "For you" grid.
- **Pro:** strong brand, predictable data cost, easy to moderate.
- **Con:** editorial capacity becomes the bottleneck; personalisation is shallow; rail fatigue.
- **Best when:** catalogue is small (<500 live SKUs) and a merchandiser exists.

### Option B — "One ranked stream with labelled reasons"
- Single grid; each card carries at most one reason chip ("New", "Popular in Gweru", "Because you chose Bags").
- **Pro:** highest inventory coverage, simplest to measure, fairer to new retailers.
- **Con:** less editorial control; needs strong eligibility + diversity or it looks repetitive.
- **Best when:** catalogue grows and merchandising staff are limited.

### Option C — "Intent lanes"
- Three explicit lanes at the top: **Shop by occasion**, **New & local**, **Continue where you left off**; ranked grid below.
- **Pro:** gives cold-start users a job to do without profiling; strong for gifting/occasion shopping.
- **Con:** more navigation complexity; occasion taxonomy must be curated.
- **Best when:** occasion-based demand dominates (weddings, church, school, work).

**Recommendation (proposal):** B as the structural default, with A's hero as a single editorial slot and C's occasion chips as filters. Rationale: one ranked stream is the only option that remains fair as inventory scales, and it degrades gracefully offline. Owner approval required.

---

## 4. What should *not* be copied

| Area | Why rejected |
|---|---|
| SHEIN layout, trade dress, iconography, copy | Protected brand expression; not needed to solve the user job |
| Unverified "X thousand 5-star reviews" style social proof | Deceptive if not from real verified purchases |
| Gamified points/spin-to-win mechanics | Encourages compulsive use; conflicts with trust-first positioning |
| Hidden sponsored ranking | Violates explainability and fairness commitments |
| Body-shape or skin-tone inference from photos | Sensitive inference; out of scope by policy |
| Countdown timers and "only 2 left" without server truth | Fabricated urgency |

---

## 5. Ten-feature shortlist

| Rank | Feature | Why it matters for ShopSure | Priority | Depends on |
|---|---|---|---|---|
| 1 | Eligibility-first feed service | Nothing else is trustworthy until unapproved/OOS/undeliverable items cannot appear | P0 | Backend, approval data |
| 2 | Stable cursor feed with honest states | Prevents duplicates, supports low bandwidth | P0 | 1 |
| 3 | Server-authoritative cart/price/stock | Core commerce integrity | P0 | Backend, markup decision |
| 4 | SurePay payment verification + idempotent orders | Money truth | P0 | Paynow contract |
| 5 | Data-saver image pipeline | Real cost barrier for customers | P0 | CDN/transform decision |
| 6 | Explicit interest onboarding (skippable) | Cold-start without profiling | P1 | Consent copy |
| 7 | Curated **ShopSure Looks** lookboards | Differentiated, editorially credible | P1 | Look schema, rights |
| 8 | Explainable reason chips + personalisation pause | Trust and control | P1 | Ranking v1 |
| 9 | **ShopSure Lens** photo search | High-intent discovery | P2 | Upload, retention, vectors |
| 10 | Verified-purchase reviews | Reduces risk for unknown retailers | P2 | Order completion data |

---

## 6. Evidence gaps

1. No first-hand observation of any competitor's live home feed in this session. Statements about feed composition are **Inferred** from common patterns, not observed.
2. SHEIN's official ranking-policy body was not retrievable; the earlier factor list in `research/source-register.md` (SRC-006) is now downgraded to **uncorroborated** and must be re-read manually before use.
3. ASOS Style Match is secondary reporting only; no official ASOS help page was retrieved (request timed out).
4. No Zimbabwe-specific connectivity or basket-size data was collected. Performance budgets in `03` are **targets to measure**, not benchmarks.
5. Shopify's auto-generated recommendation strategies are merchant documentation; they do not describe ShopSure's future algorithm and must not be presented as one.

---

## 7. Decisions requested

| ID | Decision | Options | Recommendation |
|---|---|---|---|
| D-PAT-01 | Feed structure | A / B / C | B + A hero + C chips |
| D-PAT-02 | Is "Trending" allowed before real engagement data? | rename to "New this week" / keep label with proxy signal / remove | rename until signal is trustworthy |
| D-PAT-03 | Sponsored placements | never / P3 with labelling / P1 | defer; default never |
| D-PAT-04 | Reviews in scope | P2 / later | P2, verified purchase only |
| D-PAT-05 | Retailer storefront | allow catalogue-only / allow "about" only / remove | catalogue + approved description, no contact fields |

---

**Files written in this stage:** `Shein/outputs/01-pattern-evidence-matrix.md`; `Shein/research/source-register.md` updated with SRC-010–SRC-015 and a correction to SRC-006.
**Next stage:** `02-feed-prd.md` and `03-feed-techspec.md`.
