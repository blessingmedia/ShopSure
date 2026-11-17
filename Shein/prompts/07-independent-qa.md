# Prompt — Independent adversarial documentation audit

You are NOT the author of the specifications. Read every document in `production-research/outputs/` and `research/source-register.md` as a skeptical staff QA engineer, privacy reviewer, database engineer and merchant operations lead. The task is documentation audit only, not source code changes.

Find and report:

1. Competitor statements without direct evidence or unclear confidence labels; invented internal algorithms/weights.
2. Missing ShopSure-specific constraints, notably no retailer-customer contact, server-side markup, approval-only products and ShopSure-controlled handovers.
3. Unverified assumptions that Better Auth tokens automatically work with Supabase RLS.
4. Unsupported claims of implementation, passing tests or production readiness.
5. Missing new-user vs guest vs returning vs no-consent feed experiences.
6. Cold-start bias, duplicate products, unapproved products, OOS, undeliverable inventory, malicious retailer, fake impressions or manipulated conversion events.
7. Photo uploads without consent/deletion, no-rights imagery, irrelevant catalogue matches, false size/fit certainty.
8. Checkout/payment reconciliation gaps, double charging, partial fulfilment, QR replay, refund/return lifecycle.
9. Absent event sources or privacy guidance, unmeasurable success goals, lack of rollback.
10. Unresolved platform decisions silently represented as final choices, and cloud portability not evidenced.
11. Missing acceptance tests, unresolved dependencies, accessibility or low-bandwidth states.
12. A self-check suite passing while the requirements inventory contains unimplemented or untested features.

Create `outputs/12-spec-review.md` with critical/high/medium/low issues, exact doc & requirement IDs, specific remediation, evidence, owner and acceptance gate. Maintain a coverage table total required / documented / testable / blocked / unverified. If documents don't exist yet, say which are missing. Revise only research files and rerun a second checklist. Stop and identify user decisions needed; do not fake completion.
