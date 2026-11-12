# Collect ↔ SmartHandoff contract

Collect extends the canonical `parcels`, `shipments`, `orders`, `deliveryAssignments`, `custodyEvents`, `custodyReceipts`, `exceptions` and `handoffAudit` arrays. There is no separate dashboard parcel store. Types live in `src/domain/collect.contracts.d.ts`.

## States and authority

| Record | State | Meaning |
|---|---|---|
| Courier assignment | `IN_TRANSIT` | Delivery is expected; cannot yet accept custody |
| Courier assignment | `RECEIVER_PENDING` | Courier has requested receiving acknowledgment |
| Parcel `collectStatus` | `INCOMING` | Expected sealed parcel; custody remains `COURIER` |
| `collectReceiving[staffId]` | `INSPECT` | Manifest identified; no transfer yet |
| Parcel `collectStatus` | `READY` | Inspection, physical storage and inward receipt confirmed; custody `CENTRE` |
| `collectVerifications[staffId]` | Unexpired context | Customer code verified, parcel remains ready and unreleased |
| Parcel `collectStatus` | `COLLECTED` | Physical release confirmed; custody `AUTHORIZED_COLLECTOR` |
| Parcel `collectStatus` | `EXCEPTION` | Release blocked; existing custody remains unchanged |

Receiving and storage finalize together. The intermediate inspection/storage form is a draft, never a ready parcel. Shipment states retain existing `IN_TRANSIT`, `READY_FOR_PICKUP`, `COLLECTED` semantics. All package statuses must permit progression before a shipment or order advances; one released package does not complete a multi-package order.

## Operations

`prepareCollectDemo` initializes once and preserves pre-existing identities. `syncCollectIncoming` adapts new centre deliveries from Courier without replacing their parcel IDs. `identifyIncoming` requires the expected manifest and assigned courier arrival. `receiveAndStore` rechecks that manifest, inspection, shelf capacity and physical placement. It records one `IN-*` custody receipt, completes the matching Courier assignment and updates shipment/order tracking in the same snapshot transaction.

`verifyCollection` accepts only an unexpired, unused `CUSTOMER_COLLECTION` credential for a locally ready parcel and the actual order holder. It binds a validation context to staff and parcel for up to ten minutes. `releaseParcel` rechecks latest state, active shift, connectivity, safety checks and separate holder PIN. The one `HO-*` receipt and credential redemption are persisted together. Repeated receipt/release requests return the existing result. The provider's shared snapshot revision check retries against current data; no event is published before persistence succeeds.

`reportCollectIssue` appends an `EX-*` open blocking exception and audit/custody event, preserves custody and invalidates all validations for that parcel. `clearCollectValidation` cancels a context without changing custody. `setCollectShift` blocks shift end while work is unresolved. `saveCollectPreferences` stores only allowlisted notification/camera preferences.

Receiving receipts include `assignmentId`, `collectorId`, `collectorName`, `acceptedItems`, `exceptions`, receiver, origin/destination and seal fields so existing Courier receipt/history components can consume them. Release receipts contain the parcel/order/centre, shelf, package counts, actual release timestamp, staff and authorization method. Event and receipt identities are generated within an atomic update; stale concurrent attempts revalidate before committing.

## Credentials and privacy

Incoming codes and customer collection credentials are purpose-separated. Manual parcel IDs are accepted only against the existing expected manifest, never as parcel creation requests. Demo holder PINs are visible only in customer order details and explicit staff demo policy. Collect exposes parcel/order identifiers and operational data, not the customer account profile or private contact information. Operators are scoped through the fixed accepted/active invited staff roster and assigned centre at every domain operation.

All credentials, identities and permissions remain frontend/demo simulations. Enforce the same rules on trusted production services with transactional uniqueness, expiration, independent holder authorization and centre-scoped queries. The shared demo endpoint is for demonstration and tests, not deployment as an access-controlled logistics backend.
