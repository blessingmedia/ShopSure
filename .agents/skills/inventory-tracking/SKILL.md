---
name: inventory-tracking
description: "Apply inventory tracking to ShopSure's custom marketplace and qualify it with isolated evidence."
---

# inventory tracking

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

Trace stock authority and transaction locks in `pilot-checkout.js` and commerce tests. Rehearse two buyers competing for the last unit and a replay after a lost response. For paid operations, only introduce reservations after defining reclaim and reconciliation.

Upstream reference: `finsilabs/awesome-ecommerce-skills` at `fa38550a7fa27626246146dd856a5c4775fb3254`, `skills/catalog-inventory/inventory-tracking/SKILL.md` (blob `253824f22d96be0d47979f206d7906a68b68b239`, MIT). The guidance here is adapted for ShopSure. See `docs/codex-production-skill-sources.md`.
