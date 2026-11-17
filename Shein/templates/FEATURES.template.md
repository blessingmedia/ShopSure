# ShopSure FEATURES — Living production feature inventory

**Status:** Template; NOT a claim features are implemented.  
**Owner:** Product / Tech lead approval pending.  
**Updated:** On agent execution.  
**Evidence:** `research/source-register.md`, `outputs/00-repo-audit.md`.

The film's feature-list exercise is adapted here to **customer jobs and independent ShopSure behaviour**, not copying another product's spec.

| Requirement | Proposed capability | Priority | ShopSure-specific rule | Current repo status | Evidence | PRD/Test |
|---|---|---|---|---|---|---|
| SS-DISC-001 | Approved inventory eligibility for all discovery cards | P0 | Unapproved, non-deliverable, suspended or out-of-stock SKUs excluded | Unknown | Proposed | TBD |
| SS-DISC-002 | Guest home feed | P0 | No personalized identity required | Unknown | Proposed | TBD |
| SS-DISC-003 | First-time sign-in with no events | P0 | Non-personalized or explicitly chosen interests; skip choice | Unknown | Proposed | TBD |
| SS-DISC-004 | Returning user feed | P1 | Consent-respecting, explainable preference-aware ranking | Unknown | Proposed | TBD |
| SS-DISC-005 | Diversity and fair merchant exposure | P1 | Prevent one seller/category dominating page | Unknown | Proposed | TBD |
| SS-DISC-006 | Feedback and personalization controls | P1 | Disable personalization/reset history, protect privacy | Unknown | Proposed | TBD |
| SS-DISC-007 | Robust stable cursor pagination | P0 | No repeated variants and stale price acceptance | Unknown | Proposed | TBD |
| SS-LOOK-001 | Curated editorial outfit collections | P1 | All items are approved real ShopSure SKUs | Unknown | Proposed | TBD |
| SS-LOOK-002 | Add available outfit or individual slots | P1 | Variant choice and order/price validation required | Unknown | Proposed | TBD |
| SS-LOOK-003 | Outfit item substitution | P2 | Only matching approved stocked substitutes | Unknown | Proposed | TBD |
| SS-VIS-001 | Upload photo for similar catalog matches | P2 | Consent, privacy, deletion and no made-up products | Unknown | Proposed | TBD |
| SS-VIS-002 | Color/shape/style approximate match ranking | P2 | Labels indicate similarity, not identical product | Unknown | Proposed | TBD |
| SS-VIS-003 | Complementary fashion recommendations | P3 | Occasion/formality/category compatibility and stock-aware | Unknown | Proposed | TBD |
| SS-COM-001 | Server-trusted price with admin markup | P0 | No client-set final price | Unknown | Proposed | TBD |
| SS-COM-002 | Sandbox payment reconciliation | P0 | Verified webhook/status and idempotent order creation | Unknown | Proposed | TBD |
| SS-OPS-001 | Product approval workflow | P0 | Only published after approval | Unknown | Proposed | TBD |
| SS-OPS-002 | Courier & collection handover | P0/P1 | Single-use verifiable handover, ShopSure controls fulfilment | Unknown | Proposed | TBD |
| SS-SEC-001 | No direct retailer↔customer contact | P0 | No bypass links/contacts in any client or message | Unknown | Owner policy | TBD |
| SS-OBS-001 | Product events and crash monitoring | P0 | PostHog + GlitchTip; sensitive data minimized | Unknown | Owner selected | TBD |

**Instructions:** Agent expands this to every important workflow; preserve unique IDs. Every feature needs a linked test, success measure and status corroborated from repo. Never mark a feature 'Verified' without file/test evidence.
