---
name: shopsure-delivery-collection
description: "Maintain ShopSure courier assignment, centre receipt, one-time collection, and customer status consistency."
---

# shopsure delivery collection

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

1. Trace Studio ready → Operations pack and assign → courier dispatch or delivery → Collect receive and release in the existing pilot fulfilment routes. Check the actor, current state, assignment, and centre before writes.
2. Keep addresses, phone numbers, pickup codes and proof private and out of logs. Use generic errors when access is denied. Preserve historical events even if a shipment is reassigned.
3. In isolated QA, test wrong-centre and wrong-courier access, invalid code, duplicate release, cancellation, and customer confirmation. Use a real installed app for native acceptance.
