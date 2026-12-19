---
name: email-service-integration
description: "Apply email service integration to ShopSure's custom marketplace and qualify it with isolated evidence."
---

# email service integration

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

Use ShopSure's existing Resend sender and outbox contracts. Track committed messages, provider acceptance and inbox evidence separately. Cover retry, duplicate delivery and unauthorized recipient policy without exposing codes or keys.

Upstream reference: `finsilabs/awesome-ecommerce-skills` at `fa38550a7fa27626246146dd856a5c4775fb3254`, `skills/integrations-apis/email-service-integration/SKILL.md` (blob `f6330f4761f860e76b6abc1665641d60104d69b9`, MIT). The guidance here is adapted for ShopSure. See `docs/codex-production-skill-sources.md`.
