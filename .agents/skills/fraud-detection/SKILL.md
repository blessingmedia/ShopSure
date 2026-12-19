---
name: fraud-detection
description: "Apply fraud detection to ShopSure's custom marketplace and qualify it with isolated evidence."
---

# fraud detection

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

Use privacy-aware server signals, existing rate limits, and an explicit manual-review path where authorized. Track false positives and missing inputs. Never include contact, payment or identity records in debugging output.

Upstream reference: `finsilabs/awesome-ecommerce-skills` at `fa38550a7fa27626246146dd856a5c4775fb3254`, `skills/security-compliance/fraud-detection/SKILL.md` (blob `ce46546e2e7eb082e14568c809b446f3657f84b3`, MIT). The guidance here is adapted for ShopSure. See `docs/codex-production-skill-sources.md`.
