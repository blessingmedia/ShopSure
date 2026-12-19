---
name: ecommerce-caching
description: "Apply ecommerce caching to ShopSure's custom marketplace and qualify it with isolated evidence."
---

# ecommerce caching

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

Cache eligible public reads within existing lane and invalidation rules. Keep session, cart, quotes and private staff responses out of shared caches. Revalidate stock and currency authoritatively at checkout.

Upstream reference: `finsilabs/awesome-ecommerce-skills` at `fa38550a7fa27626246146dd856a5c4775fb3254`, `skills/infrastructure-performance/ecommerce-caching/SKILL.md` (blob `ecaee1c3244ac77053b21f3390dc9b63227debc2`, MIT). The guidance here is adapted for ShopSure. See `docs/codex-production-skill-sources.md`.
