---
name: webhook-architecture
description: "Apply webhook architecture to ShopSure's custom marketplace and qualify it with isolated evidence."
---

# webhook architecture

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

Use the existing provider contract. Verify incoming requests using the documented integration and acknowledge after durable acceptance. Deduplicate domain effects and reconcile unknown outcomes before claiming payment or delivery.

Upstream reference: `finsilabs/awesome-ecommerce-skills` at `fa38550a7fa27626246146dd856a5c4775fb3254`, `skills/integrations-apis/webhook-architecture/SKILL.md` (blob `b6f8e331e59a4023725a00a19bef4a31531a2182`, MIT). The guidance here is adapted for ShopSure. See `docs/codex-production-skill-sources.md`.
