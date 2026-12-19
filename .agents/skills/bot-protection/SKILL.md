---
name: bot-protection
description: "Apply bot protection to ShopSure's custom marketplace and qualify it with isolated evidence."
---

# bot protection

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

Configure existing rate limits and, where approved, Turnstile. Evaluate legitimate retries and known shared-network scenarios using bounded isolated fixtures. Preserve accessibility and rejection feedback.

Upstream reference: `finsilabs/awesome-ecommerce-skills` at `fa38550a7fa27626246146dd856a5c4775fb3254`, `skills/security-compliance/bot-protection/SKILL.md` (blob `caee11ae9762c70539c7071d29efa49640d61ebb`, MIT). The guidance here is adapted for ShopSure. See `docs/codex-production-skill-sources.md`.
