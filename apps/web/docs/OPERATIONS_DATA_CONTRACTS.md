# Operations data contracts

## Existing shared truth

`CatalogProvider.smartState` is authoritative for `catalog`, `stores`, `orders`, `pickupBatches`, `shipments`, `parcels`, `deliveryAssignments`, `exceptions`, `handoffAudit`, `collectionCentres`, `storageZones`, `storageLocations` and `parcelStorageAssignments`. Writes use the existing serialized snapshot updater and broadcast refresh. Operations does not maintain another order, parcel, shelf or catalog array.

`App.operations` retains existing browser-persisted retailer applications and active Admin registry. Storage/focus listeners synchronize same-origin tabs. Existing `support-requests` are adapted into the case queue. This legacy boundary is documented because approval across the browser metadata and shared catalog is not a production transaction.

## Additive snapshot fields

`state.operations` contains:

- `invitations`: `{id, name, email, role, scope, status, createdAt, expiresAt, createdBy, delivery, resentAt?}`. Status derives Expired when a pending record exceeds its deadline. Allowed staff roles are retailer, deliverer and pickup; scope is one approved retailer/organization/centre. New acceptance is deliberately not an Admin-side privilege grant.
- `cases`: `{id, title, description, category, priority, relatedId, status, assignedTo, createdAt, updatedAt?, notes, sourceId?}`. External exception/customer-request adapters are deduplicated by ID; case state overlays do not mutate source custody state.
- `preferences`: `{name, density, notifications}`. Category preferences affect the Operations notification list.
- `read`: stable notification record IDs, separate from another workspace's read state.
- `notifications`: retailer review event references, with links back to the reviewed application.

Existing application records gain `reviewChecks`, `reviewNotes`, `reviewedBy`, `reviewedAt` and `history[]`. History contains actor/action/time/reason/prior status. Internal drafts are session scoped; raw documents and DOB are not stored. Catalog moderation adds `moderationReason` and permits a Rejected status alongside existing listing states.

## State integrity

An Operations pickup assignment writes `assignedCourierId`, `organizationId` and a valid four-hour authorization window through SmartHandoff. It does not acknowledge collection. Retailer readiness, courier inspection/acceptance, retailer acknowledgment, processing, dispatch, centre receipt/storage, customer verification and physical release retain their existing distinct transitions. Multi-retailer order completion still requires the existing group rules.

Storage uses existing zone/location IDs, integer parcel-slot capacity, explicit package types and active assignment history. Operations never deletes occupied shelves or silently relocates physical parcels. Collect demo seeding respects a preconfigured layout, placing optional fixture parcels through existing availability/type/capacity checks.

## Metrics and exports

Today/chart dates use Africa/Harare. Date filters include calendar days starting at local midnight and exclude future timestamps. Orders today count recorded creation timestamps; awaiting dispatch counts pending collection batches; exceptions count unresolved source exceptions; approvals count pending retailer applications and submitted catalog listings. The corridor shows only configured active centres as active, with other towns marked Not verified.

Report exports contain the selected category, date range and visible source rows. Centre configuration is a current snapshot, with parcel activity filtered by receipt/creation date. Order totals are integer USD cents displayed as USD amounts, never claimed to be captured revenue. On-time delivery and real payment metrics remain unavailable without supporting records. CSV cells escape quotes/newlines and prefix formula-like values. Each export records dataset ID and row count without logging the rows' contents.
