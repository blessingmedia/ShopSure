# 02 — ShopSure Discover: pre-search feed PRD

**Status:** Proposed — no implementation exists. Review needed.
**Owner / approver:** ShopSure product owner (scope, policy); merchandising lead (content rules).
**Updated:** 2026-11-17.
**Sources:** `00-repo-audit.md`; `01-pattern-evidence-matrix.md`; SRC-006 (existence only), SRC-010, SRC-011, SRC-014.
**Dependencies:** Backend service and PostgreSQL (not built); approved listing data (exists locally); inventory rules (exists locally); markup decision (unresolved); analytics vendor project (not configured).
**Open questions:** Section 15. The blocking one is whether the first production release may ship a rules-only ranker without user accounts.

---

## 1. Problem and scope

A customer opens ShopSure with **no query**. Today the home screen shows an editorial hero, the first six catalog rows labelled "Trending right now", and four static picks per gender (`apps/mobile/src/catalog.tsx:753-782`). "Featured" sorting is a no-op (`packages/core/domain/discovery.js:49-59`). There is no personalisation, no impression logging and no eligibility predicate beyond `status === "Published"`.

This PRD defines **what the customer sees before searching**, for every identity and consent state, and the product rules that make it trustworthy. The technical implementation is in `03-feed-techspec.md`.

**In scope:** home feed, category landing ordering, new-arrivals ordering, the "trending" replacement, interest onboarding, feed controls, feed feedback, feed states.

**Out of scope:** text-search relevance (`03` note only), product detail, checkout, visual search (`04`), outfits (`05`), retail media/sponsored placement.

---

## 2. Cohorts that must each have a defined experience

| Cohort | What ShopSure knows | Default feed | Personalisation | Data written |
|---|---|---|---|---|
| **C1 Guest, no consent** | Nothing; device locale and chosen delivery town only if volunteered | Editorial hero + broad "Popular near you" (town-level aggregate) + New this week | None | Anonymous session id, impressions, no cross-session identity |
| **C2 Guest, opted out of analytics** | Nothing | Same as C1 but no impression persistence beyond the request | None | No client analytics events |
| **C3 New signed-in, zero events** | Account id, signup country, optional delivery town | C1 feed + a single "Tell us what you like" card | None until interests chosen | Account-linked impressions only if consent |
| **C4 Interest-onboarded** | Explicit categories, sizes, budget band, occasions | Interest-fit grid + exploration rail | Explicit interests only | Interest profile + impressions |
| **C5 Sparse returning** (< 5 meaningful events) | A few views/saves | Blend: 60% explicit interest, 30% popular, 10% exploration | Light behavioural affinity, decayed | Affinity vectors with short retention |
| **C6 Established returning** | Dense history, repeat purchases | Personalised grid with diversity caps | Behavioural + explicit | Full consented history |
| **C7 Opted out** | Account, prior history retained but not used | Non-personalised contextual feed | Disabled; "why" explains it | No new behavioural events |
| **C8 Offline / flaky** | Cached last successful page | Explicit "Showing saved results — prices and stock may have changed" | Whatever was cached | Queue feedback events, cap queue |
| **C9 No eligible catalogue** | — | Honest empty state: "Nothing available to deliver to your area yet" + change town / browse categories | — | `feed_empty_reason` |

**Rule:** no cohort may ever see an item that is not eligible under section 8, regardless of ranking score.

---

## 3. Jobs to be done

1. "Show me something I can actually buy and receive where I live, without typing."
2. "Help me decide without making me feel profiled."
3. "If I came back, remember what I was looking at."
4. "If I am new, give me a useful starting point, not a wall of random items."
5. "If my network is poor, don't burn my data on images I did not ask for."
6. "Tell me why this item is here."

---

## 4. Product principles

- **Eligibility before relevance.** Ranking can never promote an ineligible item.
- **Explain one thing per card at most.** Reason chips are short and true.
- **Explicit beats inferred.** Interests are chosen, not guessed from sensitive attributes.
- **No dark patterns.** No fabricated countdowns, no fake "X people viewing", no unlabelled ads.
- **Offline is a state, not an error.** Show cached content with an honest staleness label.
- **Fair exposure.** New retailers get a bounded, measurable share of impressions.
- **Data thrift.** Text and layout render before images; images are optional.

---

## 5. Surfaces and placement taxonomy

| Surface | Placement types | Ordering rule |
|---|---|---|
| **Discover (home tab)** | One editorial slot; "Popular near you"; "New this week"; personalised grid; exploration rail | Pipeline in `03`; editorial slot is manually scheduled but must reference eligible items |
| **Category landing** | Ranked grid within category | Same pipeline, category hard-filtered |
| **New arrivals** | Reverse-chronological by approval/publication time | **Not** ranked by popularity; deterministic |
| **Trending replacement** | "Popular this week" with a documented signal | Time-decayed, bot-resistant, minimum sample; hidden when sample is insufficient |
| **Search idle** | Recent searches (local only) + category chips | No personalised product rail until search exists |
| **Storefront** | Retailer's eligible catalogue | Recency, then in-stock; no cross-retailer upsell |

The word "Trending" is **not permitted** until the popularity signal exists. Until then the label is **"New this week"** or **"Popular near you"** with the caveat that "popular" is aggregate and consent-based.

---

## 6. Interest onboarding (optional, skippable)

Shown once after first sign-in, and reachable later from Profile → Style preferences.

| Field | Values | Required | Notes |
|---|---|---|---|
| Categories | Women, Men, Jewelry, Bags, Shoes, Accessories | No | Multi-select |
| Sizes | Per category (e.g. S/M/L/XL, One Size) | No | Used only to filter availability |
| Budget band | Under US$20, $20–50, $50–100, $100+ | No | Banded, not exact |
| Occasions | Work, Church, Wedding, Casual, School, Evening | No | Drives occasion chips, not profiling |
| "Skip for now" | Always visible | — | Skipping must not degrade the feed to empty |

**Prohibited fields:** age, gender identity, income, religion, ethnicity, disability, body measurements, photos.

**Copy:** "These choices only shape what you see first. You can change or clear them at any time."

---

## 7. Requirements

Every requirement is measurable and testable. "Proposed target" means a budget to validate, **not a measured benchmark**.

| ID | Requirement | Acceptance (measurable) |
|---|---|---|
| SS-DISC-001 | Guest launch returns a non-empty, eligible feed | Fresh install, no account, default town: ≥ 12 cards; 100% pass eligibility predicate |
| SS-DISC-002 | Eligible means approved, active retailer, published, in stock, deliverable, moderated | Automated test injects one violation per rule; each is excluded within one request |
| SS-DISC-003 | No duplicate product within a session | Scroll 5 pages; product id appears at most once |
| SS-DISC-004 | Stable pagination | Two identical cursor requests return identical page; no gaps or overlaps |
| SS-DISC-005 | Cold start never empty when eligible inventory exists | 0-event account in a stocked town: ≥ 8 cards with at least 3 categories |
| SS-DISC-006 | Interests are optional and reversible | Skip onboarding → feed still ≥ 12; clearing interests → feed reverts to contextual within one refresh |
| SS-DISC-007 | Personalisation can be paused | Toggle off → response `personalized:false`; next 3 loads contain no affinity-based ordering |
| SS-DISC-008 | Every personalised card can explain itself | Each card has ≤ 1 reason code from the approved enum, or none |
| SS-DISC-009 | Retailer diversity | In any 20-card window, no retailer exceeds 30% (proposed; validate) |
| SS-DISC-010 | Category diversity | In any 20-card window, at least 3 categories represented when available |
| SS-DISC-011 | New-retailer exposure | Retailers approved in the last 30 days receive ≥ 5% of impressions per session cohort (proposed) |
| SS-DISC-012 | Offline honesty | Cached page shows staleness banner; prices display "as of <time>"; checkout still revalidates |
| SS-DISC-013 | Empty state is actionable | No eligible inventory → message + "Change town" + "Browse categories" |
| SS-DISC-014 | Data-saver mode | Images disabled → layout, title, price, availability still render; page payload target ≤ 60 KB JSON (proposed) |
| SS-DISC-015 | Hide feedback | "Hide this" removes the item immediately and for 30 days; undo available for 5 seconds |
| SS-DISC-016 | Impression honesty | An impression is recorded only when ≥ 50% of the card is visible for ≥ 1 s (proposed threshold; test) |
| SS-DISC-017 | No unapproved or suspended retailer leakage | Security test asserts zero items from suspended/unapproved sellers in 1,000 sampled responses |
| SS-DISC-018 | Price shown equals price charged | Feed price and checkout price differ by 0 for 100 sampled eligible items; mismatch shows an explicit update |
| SS-DISC-019 | Accessibility | All cards have accessible names; reason chips are readable by TalkBack; focus order is logical |
| SS-DISC-020 | Degraded dependency behaviour | If popularity data is unavailable, feed still serves recency + interest; banner not shown unless results are materially degraded |

---

## 8. Eligibility policy (product view)

An item may appear only if **all** are true:

1. Product `status = Published` and approval not expired or revoked.
2. Retailer application `Approved`, retailer account `Active`, not suspended.
3. At least one variant has `available = onHand − reserved ≥ 1`, not `stockHold`.
4. Selling price is a positive integer in minor units, server-computed.
5. The item can be fulfilled to the customer's chosen town (collection hub enabled or home-delivery zone covered).
6. Media has rights confirmation and passed moderation.
7. Category is permitted for the retailer and not prohibited.
8. Item is not hidden by the customer and not blocked by a policy the customer opted into.
9. Item is not already in the customer's cart (recommendation only; cart may still show it).

If any check cannot be evaluated (dependency down), the item is **excluded**, not assumed valid.

---

## 9. Controls and explanations

- **Style preferences:** view, edit, clear.
- **Personalisation toggle:** on/off, with immediate effect.
- **"Why am I seeing this?"** sheet: one sentence + link to preferences.
- **Hide item:** 30 days, undoable.
- **Hide retailer:** optional P2; must not hide a retailer the customer has an open order with without explanation.
- **Reset recommendations:** clears affinity, keeps orders and wishlist.

Copy examples:
- "Because you chose Bags."
- "New from a retailer near Harare."
- "Popular with shoppers in Gweru this week."
- "We're not using your activity because personalisation is off."

---

## 10. UI states

| State | Behaviour |
|---|---|
| First load | Skeleton cards (no spinner-only screen); text placeholders sized to final layout |
| Partial load | First page renders; later pages append with a footer loader |
| Empty (no inventory) | Explanation, town switcher, category shortcuts |
| Empty (filters too narrow) | "No styles match" + clear filters |
| Offline | Cached page + staleness banner + retry; no infinite spinner |
| Error | Inline error with Retry and a non-personalised fallback request |
| Rate-limited | "Slow down for a moment" + Retry-After; do not silently drop |
| End of feed | "You're all caught up" + link to categories |
| Item becomes ineligible while scrolling | Card is replaced or marked "No longer available"; never opens a dead PDP |

---

## 11. Low-bandwidth and device constraints

- JSON first, images second; image URLs carry width/quality variants.
- Data-saver: 1 image per row at ≤ 40 KB, or none.
- No autoplay video. No parallax. No layout shift after image load.
- Feed pages ≤ 20 items; prefetch next page only on Wi-Fi or when data-saver is off.
- Cache the last successful page and the customer's preferences locally.
- Respect Android reduced-motion and large-font settings.

---

## 12. Trust, safety and policy

- **No direct contact:** feed cards and reason text must not contain retailer phone, address, social handle or external URL. Storefront link goes to the ShopSure storefront only.
- **No sensitive inference:** no demographic, body, health or religious inference. Occasion is chosen, not inferred.
- **No fabricated popularity:** "popular" requires the documented aggregate and a minimum sample.
- **No paid ranking** without an approved ads policy and a visible "Sponsored" label.
- **Moderation:** a reported card can be withheld pending review without deleting the listing.
- **Retailer fairness:** diversity caps apply before pagination, not after.

---

## 13. Success measurement (plan, not results)

Primary: **validated add-to-cart rate per impression**, **paid-order conversion**, **share of sessions with ≥ 1 product view**.

Guardrails: return/complaint rate, hide rate, report rate, p95 latency, error rate, data bytes per session, retailer concentration, new-retailer impression share, opt-out rate.

Segments: C1–C9, Android device class, connection type, town.

**Do not** optimise time-in-app or infinite scroll depth. Success is a purchased, delivered, non-returned item.

---

## 14. Rollout

1. **P0 (needs backend):** eligibility service + rules feed + stable pagination + states + impressions.
2. **P1:** interest onboarding, affinity blending, reason chips, controls, "Popular this week".
3. **P2:** experiments, hide retailer, occasion lanes.
4. **P3:** learned ranking only with sufficient consented data and offline evaluation.

Each phase ships behind a server-controlled flag with a kill switch to a **static eligible list**.

---

## 15. Open questions and decisions

| ID | Question | Why it blocks | Options |
|---|---|---|---|
| Q-02-01 | Is a rules-only ranker acceptable for P0? | Avoids pretending to have ML | yes / wait for data |
| Q-02-02 | May guests see town-level popularity? | Aggregate vs personal data boundary | yes with k-anonymity / no |
| Q-02-03 | What is the minimum popularity sample? | Prevents "popular" being one click | propose 30 distinct sessions / 7 days |
| Q-02-04 | Is a delivery town required at first launch? | Eligibility depends on it | ask once / default Harare / show all with badges |
| Q-02-05 | Sponsored placements ever? | Affects ranking and label design | never / P3 with policy |
| Q-02-06 | Retention for affinity events | Privacy and storage | 90 days proposed / 30 / 180 |
| Q-02-07 | Who owns merchandising of the editorial slot? | Operational staffing | ShopSure staff / retailer-paid (rejected for now) |

**Decisions required before build:** Q-02-01, Q-02-03, Q-02-04, Q-02-06.

---

**Files written in this stage:** `Shein/outputs/02-feed-prd.md`.
**Next:** `03-feed-techspec.md`.
