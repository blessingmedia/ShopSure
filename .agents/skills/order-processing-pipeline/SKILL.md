---
name: order-processing-pipeline
description: "Apply order processing pipeline to ShopSure's custom marketplace and qualify it with isolated evidence."
---

# order processing pipeline

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

Define accepted transitions using the ShopSure order and fulfilment state machine. Verify the persisted write and audit before side effects are shown. Test duplicates, reordering, unknown results and recovery.

Upstream reference: `finsilabs/awesome-ecommerce-skills` at `fa38550a7fa27626246146dd856a5c4775fb3254`, `skills/payments-checkout/order-processing-pipeline/SKILL.md` (blob `367e399e749eccb7182b001810f273cb1d260b53`, MIT). The guidance here is adapted for ShopSure. See `docs/codex-production-skill-sources.md`.
