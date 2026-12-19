---
name: payment-reconciliation-automation
description: "Apply payment reconciliation automation to ShopSure's custom marketplace and qualify it with isolated evidence."
---

# payment reconciliation automation

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

Compare Paynow sandbox transaction reference, status, amount and currency with immutable internal records. Keep a review queue for differences. Replays must never settle twice or post a refund without the approved workflow.

Upstream reference: `finsilabs/awesome-ecommerce-skills` at `fa38550a7fa27626246146dd856a5c4775fb3254`, `skills/payments-checkout/payment-reconciliation-automation/SKILL.md` (blob `ad095af15e4b1787910b5ab7c41788504025959f`, MIT). The guidance here is adapted for ShopSure. See `docs/codex-production-skill-sources.md`.
