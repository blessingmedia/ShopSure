---
name: shopsure-order-lifecycle
description: "Implement and verify ShopSure checkout, stock reservation, idempotency, order state transitions, and recovery."
---

# shopsure order lifecycle

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

1. Trace Bag → fulfilment group → quote → confirmation in `live-screens.tsx`, `live-pilot-checkout.tsx`, and `pilot-checkout.js`. Keep a failed group independent of other groups.
2. The server owns money, stock, route, recipient snapshot, reason codes, and allowed transitions. Retry the same confirmation after an unknown result. Do not create a second order to resolve uncertainty.
3. Preserve transaction locks and idempotency. Distinguish the existing no-money pilot decrement from a future paid reservation with expiry and reconciliation. Test simultaneous last-unit confirmation, stale quote, duplicate delivery, cancelled order, and grouped bag preservation.
