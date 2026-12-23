# Trends commerce contract

Product belongs to one retailer. Published discovery requires an active listing, three distinct stored catalogue photos, a matching cover and stock. Outfits hold ordered product references and coordinates. Only an active Studio owner edits their own look. Another shop's public product can be linked without transferring any rights.

Variant ID is the SKU. Each unique colour and size pair has independent stock. Require explicit choices for present axes before adding. Cart keys are customer and SKU. Return media with cart and review independently of catalogue pagination.

One signed quote covers the bag. Sum quantity times current server unit minor amounts, then apply the approved route tariff and existing server currency rules. Reject unavailable routes, stock or stale quotes before committing. Confirm once per idempotency key. Create one customer order and one private picking list per supplier atomically. Require every supplier ready before packing. Cancellation closes all lists. No live money.

Verify with mobile typecheck and Jest, PostgreSQL role and transaction tests, Expo Doctor, and signed Samsung cross-role checks. Production requires separate deployment and database approval.
