---
name: shopsure-zimbabwe-payments-fx
description: "Handle ShopSure USD and ZiG accounting, RBZ rate provenance, Paynow sandbox, and reconciliation."
---

# shopsure zimbabwe payments fx

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

1. Review `exchange-rates.js`, `rbz-source.js`, `payments.js`, and the shared exchange-rate domain. Keep money in minor units and preserve source date, effective rate, policy version and immutable quote amounts.
2. Show Zimbabwe Gold as ZiG and use ZWG in API contracts. Handle stale rates with the configured availability policy and reconfirm material quote changes. Never silently substitute an estimated rate.
3. Reconcile provider status with order, amount, currency and immutable reference in isolated tests or the authorized Paynow sandbox. Real payments and production policy changes require the release gates.
