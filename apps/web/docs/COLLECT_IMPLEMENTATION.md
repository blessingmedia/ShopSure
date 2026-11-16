# ShopSure Collect

The latest [employee workspace follow-up](COLLECT_EMPLOYEE_WORKSPACE.md) adds the staff notification drawer, editable personal profiles and shared readable dashboard metrics.

The subsequent [premium experience pass](COLLECT_PREMIUM_EXPERIENCE.md) updates focused navigation, credential issuance and the verification/completion UI. Historical counts and captures below describe the earlier refinement.


The November UX refinement supersedes the original shared shelf implementation. See [storage architecture](COLLECT_STORAGE_MODEL.md), [UX audit](COLLECT_UX_AUDIT.md), [feedback](COLLECT_ERROR_HANDLING.md), and [verification](COLLECT_E2E_QA.md).

Open **Me → Partner & staff demo → Collect Operator** for Kadoma, or **Gweru Collection Team** for the existing courier corridor. Run `npm run dev` inside `frontend_base`. The workspace is lazy loaded inside the existing React app.

## Delivered screens

Scan dashboard, live customer scanner, parcel inventory, parcel details/timeline, incoming identification and inspection, storage assignment, collection verification/safety checks, release confirmation, collection history, employee profile/shift/settings, and exception reporting. Receipt details are an additional nested view. No screenshot is used as a UI background.

The implementation uses the official existing wordmark, Inter, Lucide SVG icons, existing parcel imagery and profile image. `collect.css` scopes emerald/mint/ivory styles to this workspace. Forms scroll naturally; navigation has one safe-area-aware bar and is hidden on the customer camera screen. Filters, drafts, useful tab scroll positions, nested browser history and page refresh are supported. Framer Motion provides 180 ms content and active-tab transitions, restrained press feedback and success feedback; reduced motion is respected.

## Files and reuse

- `src/collect/`: workspace/controller, camera adapter, inventory, receiving, release/exception, activity/profile, UI primitives and styles.
- `src/domain/collect.js`, `collect.contracts.d.ts`: centre-scoped operations and contracts. Components do not implement parcel lifecycle rules.
- `CatalogProvider.jsx`: allowlisted Collect operations use the existing serialized `commit` API.
- Existing `persistence.js`: revision-controlled shared demo endpoint, IndexedDB cache, BroadcastChannel and visibility/poll refresh.
- `courier.js` / `CourierAssignment.jsx`: expected deliveries use existing canonical parcels; centre staff acknowledge receipt through Collect. Destination derives from the order's centre.
- `App.jsx` / `config.js`: invited staff fixture profiles, session restoration and workspace navigation.
- `CollectCustomerTracking.jsx` / `OrdersScreen.jsx`: customer sees the same package status, collection QR, separate demo PIN and release receipt reference. Customer and Retailer layouts otherwise retain their existing behavior.
- `tests/collect.test.js`, `tests/browser/collect.spec.js`, updated Courier integration tests; verification artifacts under `docs/verification/collect/`.

## Operational behavior

Receiving requires an expected canonical parcel and a `RECEIVER_PENDING` courier assignment with matching parcel, shipment, courier and seal. Identification records a resumable receiving context, not custody. Staff inspect identifier, package count, seal, damage and courier authorization. Storage checks the configured slot capacity against current centre custody, then commits receipt, shelf, ready status, shipment/customer tracking and courier acknowledgment together. Centre-specific locations currently have capacity one, package-class compatibility and audited assignment/removal records; see the storage model for configuration authority and production limits.

Customer verification checks credential purpose, parcel/order/centre, current holder, expiration, redemption, ready status and blocking exceptions. It creates a staff-scoped context lasting at most ten minutes. It does not release the parcel. Release revalidates the context and credential, requires physical safety checks and a separate demo collector PIN, then atomically redeems and records one receipt. Retrying a persisted operation returns that record. Shipment/order completion depends on all sibling packages and shipments.

Issue reports preserve the existing custody holder, invalidate collection contexts and block release. Staff can view the saved report and reference; they cannot dismiss or resolve a security block. The shared exception record is the demo Operations queue; no real support delivery is claimed.

Shift end is blocked while receiving or active verification remains unresolved. Staff can resume, cancel verification, or report/escalate the parcel. Signout preserves parcel records and receiving drafts, clears the authenticated demo session, and cancels unfinished collection validation when explicitly confirmed.

## Demo fixtures and limitations

On the first Collect initialization, explicit canonical upstream fixtures provide eight ready parcels, five seeded historical collections, two expected incoming parcels, and a two-package order. Existing order/parcel IDs are preserved. Fixtures are loaded once; recorded actions never reset them. Seed history is labelled separately from subsequent operations. Fresh fixtures use the current execution date; historical counts naturally change with dates.

Test credentials: `COLLECT-1028-A` with independent fixture PIN `684219`; incoming `PKG-1043-A` or `INCOMING-1043-A`; negative tests `COLLECT-EXPIRED`, `COLLECT-FOREIGN-A`. The camera prefers the rear lens, supports torch where exposed, suppresses duplicate detections and stops its tracks on exit. Camera, image decoding and manual entry call the same domain validator. Each scanner instance owns its video element so the library's delayed cleanup cannot stop a replacement stream. Other received parcels receive credentials for their actual order holder.

Offline browsing uses the existing cached snapshot once the app is loaded. Cached data can also reload when app assets remain available but the data service is disconnected. There is no service worker/app-shell cache, so a cold launch with every network request blocked is not supported. Receiving/verification/release cannot finalize offline. Form drafts remain local; failed saves retain inputs and offer an explicit retry. No offline custody event is presented as confirmed. Reconnection refreshes shared state; final actions revalidate against the latest snapshot. Production static builds fall back to browser-local demo persistence when the shared endpoint is unavailable, so separate devices are not synchronized in that mode.

Production needs trusted invitation/session authorization, server-scoped inventory queries, opaque signed or stored credentials, independent recipient authorization, transactional redemption/capacity constraints, immutable signed custody receipts, private evidence storage and retention, an Operations resolution service, notification delivery and authenticated multi-device synchronization. The current client and demo state server are intentionally not security authorities.

## API references checked

The camera adapter follows [qr-scanner's documented lifecycle and image/flash APIs](https://github.com/nimiq/qr-scanner). Camera cleanup follows [React effect setup/cleanup guidance](https://react.dev/reference/react/useEffect). Physical Android camera permissions, torch hardware and real staff authentication require device/production validation.
