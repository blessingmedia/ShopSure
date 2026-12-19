---
name: shopsure-role-contracts
description: "Enforce ShopSure's six-role access model and test tenant ownership across mobile, Operations, and Control."
---

# shopsure role contracts

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

1. Trace the route through `apps/api/src/app.js` and `identity.js` to its PostgreSQL role and row filters. Identify the actor, resource owner, allowed action, and deliberate scope before editing.
2. Keep retailer data scoped to the approved retailer, courier data to assigned work, collection data to the centre, and Control actions to explicitly authorized staff. Widgets and route visibility do not grant access.
3. Rehearse allowed and denied actions under the restricted runtime role. Check unauthenticated, other-customer, other-retailer, wrong-centre, and expired-session paths. Verify status, persisted rows, and audit records.
