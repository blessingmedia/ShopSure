# Research and production delivery roadmap

**This is a proposed planning baseline, not an implementation status report.**

| Stage | Focus | Required deliverable | Gate to advance |
|---|---|---|---|
| R0 | Inventory actual ShopSure repository | `outputs/00-repo-audit.md` | Paths, running features, mocks, tests, gaps and actual status substantiated |
| R1 | Public patterns and original differentiation | `outputs/01-pattern-evidence-matrix.md` | Each example cited, observed vs inferred, originality rules followed |
| R2 | Feed/cold-start ranking | `outputs/02-feed-prd.md`, `outputs/03-feed-techspec.md` | Candidate filters, ranking, state machine, events and test matrix specified |
| R3 | Photo discovery / outfits | `outputs/04-visual-shopping-prd.md`, `outputs/05-outfits-spec.md` | Metadata, upload safety, catalogue matching, variant/stock lifecycle covered |
| R4 | Commerce, fulfilment, trust | `outputs/06-commerce-journeys.md` | Payment, no direct contact, inventory, QR handover and reconciliation covered |
| R5 | Platform architecture | `outputs/07-architecture-map.md`, `outputs/08-adrs-open.md` | Clear interim->VPS boundaries; selected vs open decisions preserved |
| R6 | Telemetry + test coverage | `outputs/09-analytics-experiments.md`, `outputs/10-acceptance-matrix.md` | Every feature maps to observable event, quality bar and test |
| R7 | Implementation planning | `outputs/11-delivery-roadmap.md` | Prioritized vertical slices, dependencies, staffing assumptions, cost ranges, rollout/rollback |
| R8 | Independent spec audit | `outputs/12-spec-review.md` | No unsupported claims, no missing risks, all acceptance gaps acknowledged |

## Suggested release increments

- **P0:** Product approval + in-stock discovery, fast home feed, reliable product detail/cart, authenticated checkout, payment verification, order status, role-based access, basic telemetry/crash tracking.
- **P1:** Intent-aware rule-based recommendations and interest onboarding, wishlists, style collections, curated outfit bundles, transparent relevance controls.
- **P2:** Image-to-catalogue similarity (consented uploads), complementary-item ranking, diversity and controlled experiments, search relevancy and automation.
- **P3:** Learned ranking/embeddings at scale, advanced outfit assembly and only if justified, personalization enhancements. Not prerequisites for functional commerce.

Freeze and prioritize based on evidence, not calendar promises. Never imply these stages are complete before verification.
