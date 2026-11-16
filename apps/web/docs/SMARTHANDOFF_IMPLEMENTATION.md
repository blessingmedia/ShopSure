# ShopSure SmartHandoff implementation

## Scope

SmartHandoff extends the existing React 18.3.1 / Vite 6.4.4 / Tailwind 3.4.19 / Motion 12.43.0 Customer and blue Studio interfaces. The existing qrcode 1.5 library creates a real black-on-white pickup QR with a four-module quiet margin. No operational role dashboard was added. Mock retailer application and approval restrictions, customer Home, categories, product imagery, cart, checkout, search and Shop the Look retain their design.

Existing legacy staff demo portals are retained for compatibility. They explicitly cannot collect or dispatch a new SmartHandoff order. SmartHandoff collector simulation exists only in a lazily imported development harness, gated by Vite DEV and `?demoTools=1`; its component is excluded from a production build and its entry is inaccessible there, even with the demoTools query parameter.

## Retailer and customer workflow

Retailer: Awaiting confirmation → Confirm available → Availability confirmed → Ready for collection → Show pickup code → Review handover → Confirm handover → digital handover receipt. Retailers never package, dispatch, mark delivery, or contact customers. Ready goods may be held at their store or a ShopSure-agreed collection arrangement. Assignment/window is an authorized ShopSure operation.

Customer: Order placed → Availability confirmed → Preparing for ShopSure collection → Collected by ShopSure → Processing at ShopSure → In transit → Ready for pickup / Out for delivery → Collected / Delivered. Dispatch/processing/final stages remain pending until their scoped service advances them. There are no fake automatic shipment updates.

A customer order can contain multiple retailer/origin fulfillment groups. Its consolidated progress follows the least advanced group; group cards show independent progress and exact public item variants. An item issue or partial collection is shown explicitly. Internal pickup credentials, private contact details, administrative notes and collector identities are never projected into customer tracking. Customer support remains ShopSure-mediated.

## Identities and models

TypeScript contracts: `src/domain/smartHandoff.contracts.d.ts`. JavaScript runtime operations: `src/domain/smartHandoff.js`.

| Identity | Purpose / persistence |
|---|---|
| Product `id` | Existing catalog product identity, unchanged |
| Variant `sku` | Exact color/size identity, preserved by the product editor |
| Order `id` | Purchase identity, created only at checkout |
| `orderLineId` | Stable purchased line reference, derived once from order ID and line position |
| `reservationId` | Stable order reservation reference `RS-{orderId}` |
| `groupId` | Stable order retailer/origin grouping reference |
| `batchId` | Unique pickup transaction ID; human-facing sequential `PB-0001` reference |
| `itemId` | Collection manifest line ID referencing order + orderLine + group + SKU |
| `handoffEventId` | Unique physical custody event, created only at acknowledgment |
| `receiptId` | Unique digital custody receipt; human-facing `HR-0001` reference |
| `shipmentId` | Unique group movement identity; allocated at purchase with AWAITING_COLLECTION status |
| `parcelId` | Physical package identity, allocated only by the future PACKAGED operation |

`PickupBatch` holds retailer, pickup location/origin, exact item manifest, expected/accepted/exception/outstanding quantities, assignment, authorized window, created/updated times, verification result, one-use credential and receipt reference. Only the same retailer and origin enter an open compatible batch. Assigned or verified batches are frozen against new lines. No different retailers are mixed.

## Inventory

`src/domain/inventory.js` owns normalized `onHand`, `reserved`, `available`, `lowStockThreshold` and optional `stockHold`. `available = onHand - reserved`; `stock` is the compatibility alias used by existing customer variant logic. A stock hold masks sellable stock in the public catalog without falsifying the physical balance or erasing a reservation.

The existing editor generates exact variants and defaults to Available quantity entry. Stock entry can switch to On-hand stock. Variant rows display all balances. Product thresholds initialize the per-SKU alert threshold. Non-integer, negative and above-limit entries fail validation. An on-hand count below current reserved stock cannot save; the retailer must report a stock discrepancy. That creates an OPEN exception and sales hold, preserving physical balances until ShopSure reconciliation. Corrections to a held SKU do not silently clear an unresolved exception; an authorized resolution is a future Admin contract.

Checkout validates the published product/SKU/retailer/variant against the current catalog and reserves exactly once under the order/reservation identity. Cancellation before physical verification releases its held units and invalidates affected batch credentials/assignment. Collection consumes only accepted units: onHand and reserved both fall by the accepted quantity; availability does not fall a second time. Partial handoffs leave missing/rejected quantities reserved and outstanding. Each receipt and inventory settlement is idempotent by batch/handoff identity.

A retailer Report issue creates a stock hold and availability exception for ShopSure review. It does not impersonate the customer, claim custody, automatically cancel the order or send a real message. Legacy demo orders retain their existing interpretation; new orders use SmartHandoff.

## Two-party protocol

| State | Authorized operation | Inventory/custody effect |
|---|---|---|
| PENDING_COLLECTION | Retailer creates request; ShopSure assigns collector and window | Reservation remains held; QR may be displayed |
| COURIER_VERIFIED | Assigned collector validates credential and complete acceptance manifest | QR is consumed, goods checked; no physical custody transfer or on-hand deduction yet |
| RETAILER_ACKNOWLEDGED | Owning retailer confirms physical handover | Audit transition recorded inside the same persistence transaction |
| COLLECTED | Service finalizes both-party agreement | Exact accepted units settled; custody event and digital receipt persisted once |

The acknowledgment and COLLECTED transition commit atomically; RETAILER_ACKNOWLEDGED is retained as an audit event rather than a separately exposed screen that could strand a transaction.

Missing or damaged goods require an exception reason and cannot be counted as accepted goods in good condition. A partial batch closes as PARTIALLY_COLLECTED, with handoffState COLLECTED meaning the accepted transaction is closed, **not** that every expected item was received. Outstanding quantities remain separately recorded in the manifest, receipt, group and exception list. No processing/dispatch operation can advance a partial group. Later collection/reconciliation of outstanding quantities requires a new authorized transaction; no automatic retry or silent write-off occurs.

The receipt includes its identity/reference, batch, owning retailer, collector identity, exact accepted item lines/quantities, exception lines/outstanding quantities, timestamp, acknowledgment actor, handoff event and DEMO_TWO_PARTY_VERIFIED result. Completed batches reject QR replay; duplicate retailer acknowledgment returns the existing snapshot and creates no extra receipt or deduction.

## Persistence and migration

The existing IndexedDB database `shopsure-studio-v1`, `snapshots/studio`, now owns catalog, reservation ledger, orders, pickup batches, shipments, parcels, custody receipts/events, exceptions and audit in one snapshot. `updateStudioSnapshot` performs read → synchronous domain update → write in **one IndexedDB readwrite transaction**; mutation errors abort, and React state updates only after transaction completion. This serializes competing mutations against the latest stored snapshot.

CatalogProvider keeps an in-tab Promise queue, while IndexedDB serializes storage across tabs. A BroadcastChannel notifies other tabs on the same browser origin to reload the canonical snapshot after a successful commit; same-tab updates render directly. There is no cross-device synchronization or backend authority. Refresh also reloads the canonical snapshot. Legacy localStorage orders are imported once when `snapshot.orders` is absent. Existing IDs, images, variants and history remain; legacy orders are not retroactively asserted to have SmartHandoff verification. Cart, wishlist, application mock status and demo profile storage stay in their existing locations. No document images, DOB, selfies or biometric data are added to storage. The development catalog reset initializes the full shared schema and preserves fixture order records/audit. It is blocked when purchase records, reservations, collections or open issues exist, so it cannot erase custody or reserved stock. Use an isolated browser profile for a separate fresh demo.

## Local services and future API adapters

The runtime exports pure snapshot operations. CatalogProvider wraps mutations with durable transactions. Optional `{now, id(prefix)}` context makes domain simulations deterministic in tests; UI operations use UUIDs and real demo timestamps only at transaction creation, never on render.

| Service | Current runtime surface | Future dashboard consumer |
|---|---|---|
| Inventory | inventoryVariant, reserveInventory, finishReservation, updateInventoryProduct; accepted settlement inside handoff acknowledgment | All authorized commerce/operations adapters |
| OrderService | place / cancel | Customer checkout and scoped cancellation |
| RetailerFulfillmentService | confirm / ready; reportAvailabilityIssue | Studio and ShopSure exception coordination |
| PickupBatchService | markReady / assign | Admin assignment and future collector manifests |
| HandoffVerificationService | getCredential / assignPickup / verify / acknowledge | Retailer QR + acknowledgment; future Deliverer accepts exact manifests |
| CustodyEventService | receiptsForRetailer / receipt; custody events emitted atomically | Retailer history, assigned collector, scoped Admin audit |
| ShipmentService | advanceGroupShipment | Future assigned ShopSure fulfillment |
| TrackingService | customerTracking | Customer-safe split-order tracking projection |

Future HTTP service interfaces are declared separately from these local pure functions in `smartHandoff.contracts.d.ts`. Suggested authenticated resources:

- `GET /api/pickup-batches?assignedTo=me` and `GET /api/pickup-batches/:id`: collector-to-batch scope and complete manifest.
- `POST /api/pickup-batches/:id/assignment`: admin assigns collector/window; rotates credentials.
- `POST /api/pickup-batches/:id/verification`: batch-bound credential, exact acceptance manifest and idempotency key; authenticated assigned collector.
- `POST /api/pickup-batches/:id/acknowledgment`: authenticated owning retailer; atomic stock/custody settlement.
- `GET /api/custody-receipts/:id`: scoped immutable receipt.
- `GET /api/shipments/:id/manifest`, `POST /api/shipments/:id/events`: assigned fulfillment/transport events and package identities.
- `POST /api/shipments/:id/centre-receipt`: incoming parcel manifest verification and storage location.
- `POST /api/shipments/:id/customer-verification` and `/customer-handover`: centre-scoped, expiring, one-use customer credentials; final custody verification must precede completion.
- `GET /api/handoff-exceptions`, `POST /api/handoff-exceptions/:id/resolution`: admin reconciliation, outstanding collection or approved release.
- `GET/PATCH /api/handoff-policy` and cursor-paginated `/api/handoff-audit`: explicitly authorized Superadmin policy and audit oversight.

These routes are **contracts, not implemented live endpoints**. The future server must derive actors from authenticated sessions, not request-body roles. It must enforce ownership/assignment, accepted quantity bounds, condition, expiry/window, credential validity, replay protection, atomic reservation/custody updates and audit history. Use a consistent structured error `{error:{code,message}}`: 401 unauthenticated, 403 wrong scope, 404 unknown entity, 409 replay/state conflict, 422 invalid quantities or manifest. Retry-safe writes need idempotency keys and version/conflict handling. Never return internal credentials, notes or private contact fields in customer projections.

Future Deliverer connects to assigned batches, credential verification, accepted quantities, discrepancies and receipt lookup. Future Pickup Centre connects to shipment/parcel manifests, storage, one-use customer credentials and final handover. Future Admin connects to assignment, exceptions, custody and audit. Future Superadmin connects to explicit policy and audit permissions. None needs to rewrite Customer or Retailer state rules.

## Exact demo walkthrough

Use the **development** server URL with `?demoTools=1` (e.g. `http://localhost:5175/?demoTools=1`). No production URL exposes the collector harness.

1. Me → Partner & staff demo → Boutique Operations. In Studio Products, open Emerald Tailored Blazer → Edit stock. Choose Stock entry: On-hand stock and set Emerald / M to 8 (Emerald is the existing green variant; its SKU and image are preserved). Continue and Save published changes.
2. Retailer profile menu → Switch to Shopping. Add Emerald Tailored Blazer, explicitly choose M, go to Cart and place a demo order through the existing checkout.
3. Me → My Studio → Orders → the new order. Confirm available, then Ready for collection. A ShopSure Collections batch appears. Show pickup code opens its manifest; no QR is available before assignment.
4. Switch to Shopping → Me → Partner & staff demo → SmartHandoff development test harness. Select PB-0001 and Assign demo collector. This is an explicit local assignment fixture with a one-hour window.
5. Return to Boutique Operations → Orders → Collection PB-0001. The assigned real QR is visible. For manual testing its payload is available under Manual demo credential. It identifies the batch and pickup transaction, never a product ID.
6. Return to the development harness. Simulate QR scan, review exact variant/quantity/condition and check the single verification acknowledgment. Verify accepted goods. For a partial collection, enter the accepted count and a missing/damaged reason. No stock is consumed yet.
7. Return to Studio → Orders → the collection. Review checked quantities and Confirm handover only when the physical handover is agreed. A digital custody receipt appears once.
8. Refresh: receipt and balances persist. With a complete one-unit pickup, M has 7 on hand, 0 reserved, 7 available. Customer My orders shows Collected by ShopSure. Packaging and shipping stay pending. No physical parcel exists yet.
9. For a partial demonstration, order two units, have the collector accept one and report the other missing. After retailer acknowledgment, onHand decreases by one, reserved remains one, the receipt lists one accepted/one outstanding, and customer tracking says Partially collected by ShopSure.

## Security and remaining engineering

The harness is development-only; local profile buttons simulate actors and do not provide real authentication. Demo QR payloads are transparent browser fixtures, not cryptographic secrets, and the harness simulates reading a real generated QR payload rather than claiming a camera/identity verification. There are no real courier calls, live tracking, biometric processing, payment settlement or customer messages. Sensitive production credentials must never be put in this frontend snapshot. Browser tampering is possible; production enforcement belongs on the server.

The processing/shipping service is reusable but has no operational UI in this task. Final customer credential/centre receiving/storage, outstanding-item reconciliation, provider integrations, actual labels, server authentication and secure cross-device event delivery remain backend/next-dashboard milestones. The client-only demo must not be advertised as secure or live.


## Changed application surfaces

| Files | Change |
|---|---|
| `src/App.jsx`, `src/studio/CatalogProvider.jsx`, `src/studio/persistence.js` | Shared durable orders, transactional commands, one-time migration, same-origin tab refresh, development harness routing |
| `src/domain/inventory.js`, `src/domain/smartHandoff.js`, `src/domain/smartHandoff.contracts.d.ts` | SKU balances, reservations, groups, collections, credentials, two-party custody, receipts, shipment contracts and privacy-safe tracking |
| `src/studio/pages/ProductEditor.jsx`, `src/studio/components/StudioProductCard.jsx` | Existing inventory step extended with on-hand/available balances, thresholds, discrepancy reporting and sales holds |
| `src/studio/pages/Orders.jsx`, `src/studio/pages/Overview.jsx`, `src/studio/pages/StoreSettings.jsx`, `src/studio/components/StudioOrderRow.jsx`, `src/studio/components/StudioUI.jsx` | Correct retailer responsibilities, one next action, confirmation/collection metrics, exact group tracking and status wording |
| `src/studio/components/SmartCollections.jsx`, `src/studio/studio.css` | Collection manifest, real QR, acknowledgment and persistent digital receipt |
| `src/components/SmartOrderTracking.jsx`, `src/screens/OrdersScreen.jsx` | Event-driven customer timeline, independent delivery groups, partial collection and truthful pending shipment stages |
| `src/dev/SmartHandoffHarness.jsx`, `src/screens/PortalScreen.jsx` | Explicit development collector fixture; normal retailer/customer screens contain no collector controls |
| `src/domain/commerce.js`, `src/domain/orderState.js`, `src/studio/domain.js` | Sales-hold validation and prevention of legacy workflow bypass for SmartHandoff orders |
| `tests/smart-handoff.test.js`, `tests/browser/smart-handoff*.spec.js`, existing journey/regression tests, `scripts/verify-studio-production.mjs` | Domain invariants, complete ordinary UI journeys, partial receipt, discrepancy, durable transaction rollback and production/tab verification |

## Verification commands and evidence

Run the app on the same origin used by browser tests. This verification used development port 5175 and built preview port 4175:

```powershell
npm test
npm run build
$env:SHOPSURE_TEST_URL='http://127.0.0.1:5175'
$env:PLAYWRIGHT_JSON_OUTPUT_FILE='docs/verification/smarthandoff-browser-results.json'
npx playwright test --reporter=list,json --output=test-results-smarthandoff-settled
$env:SHOPSURE_VERIFICATION_OUTPUT='docs/verification/smarthandoff-production'
node scripts/verify-studio-production.mjs
```

- Domain suite: 52 passed, zero failures or skips.
- Production build: passed; Vite reports a non-blocking main JavaScript chunk warning above 500 kB.
- Production verification: all existing Studio tabs pass automated WCAG checks; workspace switching succeeds; development harness is inaccessible even with demoTools=1; inventory changes reach another tab without reload; no uncaught browser errors. Machine-readable evidence: `docs/verification/smarthandoff-production/production-checks.json`.
- Complete SmartHandoff ordinary UI journeys cover 360x800, 375x667, 390x844 and 412x915. Partial two-unit/one-accepted receipt is also exercised at 360x800. Screenshots: `docs/verification/smarthandoff-{qr,receipt,customer}-{width}.png` and corresponding `-partial` images.
- Full browser regression: 58 passed, zero failures, skips or flaky results. The additional reset regression passes separately, for 59 distinct verified browser scenarios. Results are recorded in SMARTHANDOFF_PROGRESS.md, docs/verification/smarthandoff-browser-results.json and smarthandoff-reset-results.json. Vite ignores generated test-results* and verification folders so saved HTML traces cannot trigger development page reloads. Browser assertions allow 15 seconds for cold development module loads; ordinary tests allow 90 seconds, with longer end-to-end journeys explicitly scoped to 120/180 seconds.

Manual screenshot review confirms the preserved blue Studio/green Customer styling, legible QR with quiet margin, exact item manifest, receipt/outstanding quantities, scrolling past fixed navigation and customer collection-versus-shipping distinction. The UI journeys check for horizontal overflow and uncaught page errors. The tests use real UI interactions rather than prerecorded animation or success fixtures.
