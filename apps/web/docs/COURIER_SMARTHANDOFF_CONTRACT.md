# Courier and SmartHandoff contract

## Shared record ownership

`CatalogProvider` commits all courier operations through the existing serialized IndexedDB snapshot transaction. Other open app tabs refresh via BroadcastChannel. Product names, imagery, SKUs, order groups, inventory and pickup batches come from existing commerce records.

Courier `deliverer` profiles are adapted to the existing `collector` actor only at the shared verification boundary. Both courier ID and organization scope must match the assignment; active organization and configured task capabilities are checked on each command. Local session controls are demonstration behavior, not a security boundary against a malicious browser user.

## Pickup lifecycle

`ASSIGNED → AT_PICKUP → CODE_VALIDATED → MANIFEST_INSPECTED → COURIER_ACCEPTED → retailer acknowledgment → HANDOVER_COMPLETED`

The existing batch stays `PENDING_COLLECTION` during the first four courier stages. `validateCode` reuses shared credential validation against an immutable copy and stores only the stage/payload. It neither consumes a credential nor transfers inventory. `inspectGoods` checks exact item identities, quantities and conditions with the same shared rules. `acceptGoods` invokes the existing `verifyHandoff` once; this consumes the credential and records `COURIER_VERIFIED`. Stock remains held until the retailer confirms in Studio.

The retailer's existing `acknowledgeHandoff` creates one custody receipt and event, deducts actual accepted units from on-hand, releases those reservations, keeps missing units reserved and updates customer tracking. Repeated acknowledgments and accepted-command retries cannot deduct stock twice. Replayed scans are rejected. Courier and retailer timestamps, origin and organization are retained on receipts.

## Credentials

QR payload: existing `SHOPSURE_PICKUP_DEMO`, version 1, batch ID, credential ID, value. Manual input accepts the issued eight-character code or the full demo payload/value; it resolves to the same credential and validates assignment, courier, window, expiry, batch identity and replay state. The retailer displays the short code beside the real generated QR. Old persisted credentials without a short code retain full-payload entry support.

`qr-scanner` consumes a real browser video stream, prefers a rear camera, throttles decoding to five attempts per second, supports native/fallback decoding and stops after detection. It exposes torch only when supported and destroys camera resources on navigation. A failed scan offers an explicit camera retry. Photo fallback is labeled. Demo code selection uses the issued record; no generated picture is treated as a credential.

## Discrepancies

Each line captures accepted quantity and condition. Missing/wrong/damaged goods require a reason; damaged units cannot be accepted as good. Only accepted units transfer. A separate operational problem can be reported without changing inventory or claiming collection. Notes and inspection drafts persist locally. Missing goods block the demo packaging continuation until Operations resolves them.

## Movements and receiver authority

Completed collections can create one hub drop-off. Arrival changes a movement to `RECEIVER_PENDING`; completion requires the explicitly labeled authorized-receiver fixture, representing the receiving side that future workspaces must implement. It writes shared custody events and receipts. Packaged tasks require a recorded parcel and seal check. Pickup-centre/customer task types advance shared shipment tracking only after acknowledgment. The continuation fixture records packaging explicitly before parcel IDs appear.

Production needs authenticated receiver challenges, atomic server transactions, signed/short-lived credentials, tamper-resistant audit storage, expiry/revocation, real role provisioning and authoritative inventory reconciliation. No browser demo action is a production verification claim.
