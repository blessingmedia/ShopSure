# ShopSure Discover — Independently proposed feed design starter

**Status: PROPOSED DESIGN, NOT A VERIFIED CODE IMPLEMENTATION.** Challenge with ShopSure's actual schema, inventory, delivery limits and analytics before approving.

## Product goal

Show useful, purchasable products when a customer opens the app **without searching**, even with no activity history. Any recommendation engine first answers **which products are eligible**, only then **what to rank**. Never allow ranking score to override commerce correctness.

## User cohorts

1. **Guest, no storage consent:** show editorial and locale-safe broadly relevant items; no behavioral identity assumptions.
2. **New signed-in, zero events:** show similar fallback + optional skippable style/category/price preferences. Respect opt-out.
3. **Sparse returning:** blend explicit interests with safe popular/new arrivals and exploratory categories; avoid overfitting one tap.
4. **Established consenting user:** use recent category/style preferences, legitimate interaction history, repeat intent and varied exploration. Don't infer protected characteristics.
5. **No match or all candidates removed:** fallback to available curated products. Avoid empty/error disguised as a loaded feed.
6. **Offline or flaky network:** show explicitly stale last-safe results if permitted, never imply stock/price are current; revalidate on order.

## Candidate generator → hard filters → rank → diversify → deliver

```mermaid
flowchart TD
 A[Product catalog and inventory] --> B[Eligibility filter]
 C[Editorial and aggregate popularity] --> D[Candidate retrieval]
 E[Consented recent preferences] --> D
 B --> D
 D --> F[Rule-based ranker v1]
 F --> G[Diversity and fairness controls]
 G --> H[Stable cursor pagination]
 H --> I[ShopSure Android feed]
 I --> J[Privacy-safe analytics]
 J --> K[Offline evaluation and experiment review]
```

Eligibility is a **mandatory predicate** independent of personal ranking: retailer active & verified, product approved and visible, variant available at valid server price, deliverability/service area valid, inventory positive or documented stock policy, no prohibited/unlicensed listing, correct image rights and moderation. Cache invalidation/update triggers require research. Products and prices **must** be rechecked at checkout.

## Example rank equation (illustrative only)

`score = w1 * category_affinity + w2 * healthy_popularity + w3 * recency + w4 * operational_quality + w5 * exploration_bonus`

- weights are **not final**, **not SHEIN parameters** and **not learned**;
- all features normalized, bounded, debiased and server-maintained;
- `healthy_popularity` should emphasize verified quality outcomes, not untrusted retailer-generated page views;
- avoid letting paid promotion or markup dominate relevance; clearly label sponsored placements if introduced;
- default sort uses deterministic tie-breakers and ranking `version`, with per-session or per-page stable seed;
- de-duplicate all variants to a product card unless a variant has meaningful separately approved content; diversify adjacent products and merchants;
- limits on repetitive items/category/seller should be evaluated for usefulness and fairness, not chosen blindly.

## Hypothetical API contract (do not implement without reconciliation)

`GET /v1/discovery/feed?cursor=...&limit=20&feed_context=home`

```json
{
  "items": [
    {
      "product_id": "prod_example",
      "variant_preview_id": "variant_example",
      "title": "Example item",
      "display_price": {"currency": "USD", "amount_minor": 1999},
      "availability": "available_as_checked",
      "image": {"url": "https://example.invalid/asset", "width": 900, "height": 1200},
      "label": "New arrival"
    }
  ],
  "next_cursor": "opaque_example",
  "ranking_version": "rules_v1",
  "personalized": false
}
```

Never expose raw score, privileged promotion settings or another person's preference attributes. Product IDs, URL and schema above are illustrative, not production values. Validate stock/prices again in the protected checkout function.

## Data entities to evaluate

Catalog product, product variant, retailer approval and status, media asset, catalog attribute taxonomy, stock/fulfilment availability, profile explicitly chosen interests, personalization setting, short-lived ranking event, campaign placement (if approved), feed experimentation record and aggregated quality signals. Every foreign key and row-ownership model requires RLS/server-authority review. Plan for data deletion and audit requirements.

## Privacy-conscious event collection

- Emit `product_impression` only once per session/slot/version when on-screen for a meaningful threshold; make viewport threshold a hypothesis to test.
- `product_tapped`, `wishlist_added`, `cart_item_added`, `checkout_started` originate from UI with correlation IDs; authoritative payment/order events originate server-side.
- Avoid raw email/phone/IP/payment details, client-controlled revenue metrics and unlimited click logs.
- Provide user controls to pause personalization and reset preferences; fallback to non-personalized feed should work.

## Failure and threat matrix

| Risk | Expected behaviour | Verification |
|---|---|---|
| Product unapproved after ranking | Not surfaced once invalidated; server rejects purchase | API policy test |
| Price changed after cache | Show updated price or clear update notice; checkout server price authoritative | Contract + race test |
| Retailer suspended | Exclude immediately or within documented consistency budget | Security integration test |
| Ranking no results | Safe editorial popular fallback, not arbitrary products | Empty-candidate test |
| Fraudulent click farm | Bounded signals and detection to limit manipulation | Simulation/abuse test |
| One retailer monopolizes page | Diversification safeguard without hardcoded unfair outcomes | Offline ranking test |
| User opts out | Disable behavioral personalization and provide preference reset | Privacy regression |
| Client manipulates feed context | Backend enforces catalog eligibility and privileges | Tamper test |
| Cursor replay/duplication | Stable page boundaries and dedupe strategy | Pagination test |
| No connectivity | Accessible offline or retry state with honest stale badge | Physical Android test |

## Measurements (do not invent numbers)

Define proposed operational performance budgets and test them in Android build: home first meaningful content, image bytes/page, feed API p50/p95, error rate, percentage of visible products actually purchasable, feed item coverage, diversity, cold-start CTR, validated cart additions, paid order conversion, return/complaint rate and new-retailer exposure. Instrument with chosen PostHog and GlitchTip. Use guardrails to avoid addictive tricks, misleading urgency and predatory personalization.

## Future evolution

- v1: no ML required; catalog attributes + business rules + aggregate popularity + explicit preferences.
- v2: improve metadata, text/visual embeddings where justified; experiment only after evaluation datasets exist.
- v3: ranker trained with actual privacy-reviewed conversion/quality signals and counterfactual evaluation, if benefit outweighs complexity.

**Open owner decisions:** importance of location/stock constraints, behavioral data consent semantics, sponsored placement policy, ranking transparency, experiment guardrails, deployment/cache/search stack. Leave unresolved until approved.
