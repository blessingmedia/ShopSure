---
name: order-fulfillment-workflow
description: "Apply order fulfillment workflow to ShopSure's custom marketplace and qualify it with isolated evidence."
---

# order fulfillment workflow

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

Trace order readiness, packing, assignment, dispatch and release. Treat one action as complete only once persisted and visible to the next permitted actor. Test wrong assignment and repeated scans in isolated QA.

Upstream reference: `finsilabs/awesome-ecommerce-skills` at `fa38550a7fa27626246146dd856a5c4775fb3254`, `skills/fulfillment-shipping/order-fulfillment-workflow/SKILL.md` (blob `37734e414af0246645cfed22419352c9caff54a4`, MIT). The guidance here is adapted for ShopSure. See `docs/codex-production-skill-sources.md`.
