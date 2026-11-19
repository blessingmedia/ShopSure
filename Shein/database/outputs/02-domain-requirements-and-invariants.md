# Domain requirements and invariants

**Status:** Proposed. **Owner / approver:** Product and engineering / ShopSure owner. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Shein decisions, app, API and Architecture Kit. **Dependencies:** Identity and policy gates. **Open questions:** See decision board.

| Journey | Trusted owner and invariant | Failure contract |
|---|---|---|
| Guest browses, saves and signs in | Public eligible catalogue; local guest bag merges under target cart lock using current cart version and account-bound command key | Clear account state on switch; report unavailable variants; guest checkout gated |
| Customer sets address, preferences and consent | Subject owns address and preferences; consent history is by purpose and version | Generic feed after scope withdrawal; export and delete under approved policy |
| Staff accepts invitation | Verified Better Auth identity, invitation email digest and scope checked under lock, then grant and audit | Deny expired, replayed, revoked and wrong-recipient invitations |
| Retailer applies and lists | Control reviews verification and terms. Publication binds to exact reviewed revision and checks verified retailer, taxonomy, suitable media and SKU | Failed import stays draft; suspension immediately blocks eligibility/new checkout |
| Wholesale runner imports 100+ lines | Scoped retailer grant, source digest, stable source row and normalised retailer SKU, reviewed photo match | Resume persisted rows; deny key/payload mismatch and foreign photos |
| Shopper discovers categories, collections and outfits | One eligibility predicate; saved items preserve references when unavailable; outfits have their own ownership and visibility | Suppress unavailable public cards; report stale saved selections without silent replacement |
| Shopper uses Lens | Explicit permission, private short-lived source photo, ranked product references and model provenance | Reapply catalogue eligibility; deletion revokes delivery; avoid identifying faces |
| Buyer quotes and places order | One explicit currency, exact cart/price versions, destination, immutable total and server-issued expiry | Return updated quote on stale price; replay retains original order |
| Paynow collects money | One verified receipt per attempt and at most one applied to order; suspense survives expiry | Unknown, cancelled, mismatched and late states have distinct outcomes |
| Retailer packs, courier takes, site releases | Parcel lines belong to same order; scoped assignment and serial custody; one-use proof | Cross-site and revoked staff denied; missing parcels get controlled exception |
| Customer returns/refund | ShopSure support only; enforce delivered quantity, receipt cap, disposition, separate approver | Refund confirmation does not imply stock can be sold; post reversals |
| Finance settles merchant | One order contribution in one currency, distinct preparer/approver, verified external payout | Preserve pending cash commitment through ambiguity; post later adjustments |
| Support and control | Assigned case or permitted ops scope; masked queue and durable audit | No direct customer–retailer contact; unsupported metrics show unavailable |
| Jobs and retention | Durable job with business change, fenced lease, documented evidence classes and legal holds | Retry without duplication; diagnostic expiry leaves money/custody intact |

One modular API owns business commands. Validate scope, business state, inventory and outbox writes in one transaction. Use READ COMMITTED with explicit locks and conditional writes. If a predicate cannot be anchored by a stable parent lock, prove the replacement with a serialisable retry test. External systems run outside locks. Inventory lives at retailer stock locations; pickup and transit track physical parcels. Returned units become sellable after inspection.
