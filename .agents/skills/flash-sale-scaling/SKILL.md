---
name: flash-sale-scaling
description: "Apply flash sale scaling to ShopSure's custom marketplace and qualify it with isolated evidence."
---

# flash sale scaling

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

Measure checkout and catalogue under isolated load before introducing infrastructure. Keep PostgreSQL the stock authority, exercise backpressure and failure recovery, and decline safely when a limit is reached.

Upstream reference: `finsilabs/awesome-ecommerce-skills` at `fa38550a7fa27626246146dd856a5c4775fb3254`, `skills/infrastructure-performance/flash-sale-scaling/SKILL.md` (blob `208277de6a88f3322c38af594c6b951d829b2fa5`, MIT). The guidance here is adapted for ShopSure. See `docs/codex-production-skill-sources.md`.
