# Managed marketplace demo correction

The demo now tells one story: a customer applies, ShopSure reviews the application, an approved retailer publishes a reviewed listing with SKU quantities, a customer orders, and ShopSure collects and fulfills it.

## Retailer responsibilities

- Create listings, set prices, and edit available quantities for each color/size combination.
- Confirm availability, or report an unavailable item to ShopSure.
- Make confirmed goods ready at the store or an agreed ShopSure collection point.
- Follow collection and shipment updates and view the existing sales/payment information.

ShopSure handles every customer conversation, collection arrangements, physical pickup, packaging, labels, dispatch, tracking and authorized handover. Retailers never get customer contact controls or delivery/custody actions. Collection-point drop-off is an arrangement ShopSure must confirm, not an automatic obligation to transport every order.

## Demonstration sequence

1. My Account ? Apply as a retailer. Sign in as a customer or choose Tariro Demo from Partner & staff demo.
2. Enter fictional store information; select a sample document or the fictional document fixture, a fictional adult DOB, and the simulated identity/liveness check. Submit.
3. The application remains Under review. The 48-hour target never triggers automatic approval.
4. Partner & staff demo ? Platform Operations ? Retailers ? approve the named application (or request changes).
5. Return to Tariro Demo ? Apply as a retailer ? Open my Studio. The application can prepare store information while pending; no publishing or Studio permissions are granted until approval.
6. Add a product through the existing editor. The Variants & stock step provides Available quantity inputs for every combination and an optional low-stock threshold. Submit for review.
7. Products ? Edit stock opens the same editor at the stock step. Save quantities; zero disables that combination for customers.
8. Platform Operations ? Listings ? approve the product. It appears in the shared customer catalog.
9. Customer chooses an available SKU and places a demo order. The stock reservation is recorded once.
10. Studio ? Orders ? Confirm available ? Ready for collection. Report unavailable item instead (select the affected SKU for a multi-item order) to cancel the demo order, release its reservation, and set that SKU's available quantity to zero until corrected; ShopSure handles the customer follow-up. No real refund is processed.
11. Corridor Courier ? Tasks ? choose store collection or agreed collection point ? Schedule collection (demo). The retailer can see the collection arrangement.
12. Assigned courier records physical pickup, packaging and labeling, then dispatch. Customer and retailer see shared shipment updates. Home delivery and pickup-centre handover retain their respective completion procedures.

## State and persistence

`src/domain/inventory.js` is the shared inventory service. Catalog variants hold `onHand`, `reserved`, and `available`; `stock` remains a compatibility alias for available, so existing customer components keep their styling and variant checks. Available = onHand - reserved. An order-keyed reservation ledger is saved with the catalog in IndexedDB. Repeat reservations, releases and collection deductions are idempotent. Editing available quantity preserves outstanding reservations; reserved variants cannot be removed. Legacy stock overrides are read once during snapshot normalization rather than maintained as a second stock source.

Order status, each seller's availability/collection status, and shipment custody/events are separate fields. Confirming stock never means packaged or dispatched. Physical collection consumes the reserved on-hand units without reducing availability a second time. Cancellations release held units and cancel a scheduled collection. An unavailable-item report removes that SKU from sale while retaining reservations for other orders. Final courier/centre handover updates both the order and shipment custody. Legacy fulfillment status labels are interpreted for existing order records; order IDs, lines and historical events are retained.

## Backend limitations

This remains a local browser demo. Staff profile buttons simulate authorized sessions and are explicitly labeled fixtures. Client-side roles are not security. Documents, filenames, DOB, selfies and biometric templates are not persisted or sent to a service. Only fictional business details and mock check results are saved. No biometric processing, live verification, payment settlement, courier API, GPS/truck tracking or real messages are implemented. Swift is an example of a possible future provider, not a connected service.

Production needs server-enforced permissions and review decisions, protected identity/document processing, authoritative stock and order transactions, reliable cancellation/refund handling, assigned custody events, carrier integrations and secure customer handover verification. Catalog/reservations use IndexedDB while order/operations fixtures use localStorage; this is not an atomic cross-device or multi-tab commerce backend. Use a single demo tab and fictional data. Storage failures in inventory saving surface errors rather than silently confirming the mutation.

No prototype video was included in the supplied attachment. Existing reference screenshots and the local browser UI were used. The workspace has no Git repository, so no branch or commit was created.

## Verification (22 October 2026)

- `npm test`: 38 passing domain tests. These include approval/role boundaries, mock-data minimization, DOB checks, reservation idempotency, overselling, reservation-safe stock edits, cancellation/release, legacy stock migration, unavailable-SKU removal, multi-retailer confirmation and final custody handover.
- `npm run build`: successful; existing customer and Studio styles remain intact.
- Full development browser suite: 48 of 49 passed. The 412px connected-story check timed out at Studio's loading shell while development-module requests were delayed, with no application exception. The full suite covered the existing customer experience, navigation, accessibility, Studio workflows and mobile layouts at 360/375/390/412px.
- Final built-preview verification: all three managed-marketplace browser tests pass. These cover the entire application-to-dispatch sequence at 360px and 412px, stock editing and persistence, a double-click checkout, unavailable variants, assigned pickup/packaging/dispatch, matching customer/retailer tracking and no second deduction at physical collection. The third test covers unavailable-SKU reporting, cancellation history and taking the SKU off sale.
- Screenshots in `docs/verification/retailer-application-*`, `retailer-stock-*`, `retailer-ready-*`, `retailer-tracking-*` and `managed-story-*` document the connected flow. The application, stock, readiness and customer tracking screenshots were visually inspected.

The built local demo is served by `npm run preview -- --port 4173`. Start it after building; the normal development command remains `npm run dev`.

Final development retry: after restarting the development server to clear stalled module requests, the complete 412px application-to-dispatch-and-retailer-tracking test passed (53.7 seconds). The final development run also passed the 360px story and unavailable-SKU test. There are no outstanding functional test failures; the earlier development-loader timeouts are retained above for an accurate verification record.
