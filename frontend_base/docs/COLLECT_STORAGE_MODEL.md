# Collect storage model

## Persisted records

`src/domain/collectStorage.js` initializes a versioned storage model in the existing shared snapshot. `collectionCentres` holds centre ID, name, town, operational status and configured location IDs. `storageZones` holds centre-scoped zones and availability. `storageLocations` holds location ID, centre, zone, display code, capacity, occupied capacity, accepted package classes, status and timestamps. `parcelStorageAssignments` holds assignment ID, centre, parcel, location, assigned staff/time, operation ID, active/removed status and removal staff/time/reason.

Kadoma has A small/standard slots A-01 through A-04, B medium slots B-03 through B-07, and C oversized slots C-01 through C-03. Gweru has counter slots A-01 through A-03 accepting small/standard/medium, and oversized bays O-01/O-02. These are explicit pilot configuration, not physical site measurements. One capacity unit is one parcel slot; every seeded location currently has capacity one. Package classes do not model measured weight/volume.

## Operations and authority

Availability derives from active assignment records, centre/zone/location status and package compatibility. Ordinary Collect staff see only their centre's layout and cannot edit configuration. Profile exposes read-only layout. The existing allowlisted commit service includes `configureCollectStorage` for the explicit demo admin/superadmin identities. Configuration changes reject invalid capacity/types, capacity below occupancy and changes incompatible with stored parcels. Layout definitions can be maintained in the configuration module; a complete centre-management editor is outside this refinement.

Receiving validates courier/manifest and inspection, creates one assignment and receiving receipt, then updates custody, ready status, Courier acknowledgement, Customer tracking and one `COLLECTION_READY` notification in the same shared commit. Customer notifications reuse the existing notification sheet. Notification creation is not external message delivery.

Relocation requires an available compatible slot plus a physical-move checkbox. It removes the previous assignment, creates a new one with actor/time, records `STORAGE_RELOCATED`, updates the parcel shelf and invalidates prior collection verification. An operation ID makes retries idempotent. No collection receipt or stock sale is created by a move.

Release revalidates the customer credential and staff-scoped verification, physical checks and separate collector authorization. It removes exactly one active assignment, records removal and release receipt, redeems the credential and advances shared tracking atomically. Repeating an already recorded release returns the original record. Verification alone never removes storage or changes custody.

Full, incompatible, inactive, foreign-centre or inconsistent locations reject the whole cloned operation. Domain tests assert that failed operations leave source state unchanged. Existing revision-controlled shared persistence rechecks operations against current state; a unit test models two receipts competing for the last slot.

## Migration

`collectStorageVersion=1` prevents reseeding. Existing centre-custody parcels acquire active migrated assignments using their recorded shelf/received time. Missing legacy shelf definitions are preserved as unavailable management-review locations, never made available for new placement. Legacy actor information is explicitly labelled `recorded-receiving-staff` or `demo-fixture`; it is not invented as a verified staff identity. Seeded already-collected parcels do not gain fictitious active assignments. Their historical release timestamps remain on the parcel. All new receive/move/release operations have full assignment records.

## Production requirements

Move configuration authority, centre-scoped reads, capacity checks and idempotency into authenticated backend transactions. Enforce one active assignment per parcel, valid foreign keys, slot-capacity constraints, immutable custody history and independent recipient authorization. Survey actual layouts/capacities and provide management controls and an Operations resolution workflow. The browser/demo server is not a security boundary.
