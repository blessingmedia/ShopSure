# Native demo verification - 18 November 2026

This is a verified local Android demo checkpoint, not production certification
or a claim of pixel-perfect equivalence. Existing Expo/native workflows and
shared rules were preserved. Historical counts in individual audits are dated.

| Area | Implemented and reviewed |
| --- | --- |
| Customer discovery | Guest entry/onboarding, Home, six photographic Categories, Trends, collections, search/filter/sort, storefronts, wishlist and notifications. Currency/notifications utilities, approved Dark logo, filled product frames, red saved hearts and variant-aware quick add. Shop has no category tray. |
| Customer purchase | Compact product gallery/details, full-screen pinch and pan, available sizes/colors, meaningful size guide, editable Bag, inviting empty Bag, checkout, confirmation, plain-language Orders/tracking/receipt and contextual Help. Existing five-tab menu order retained with compact animated navigation. |
| Retailer | Overview, Products, stock/editor, Orders and two-party handover, Insights, Store/settings/collections and local image selection/crop/save/reopen/remove/restore. |
| Courier | Tasks, assignment inspection, actual route corridor, hub/centre handovers, History/receipts, Profile/duty and issues. No invented GPS or ETA. |
| Collect | Scan, Parcels/detail, receiving, capacity-checked storage/relocation, History, Profile/settings, notifications, separate collection authorization and receipt. |
| Operations / Control | Existing responsive workspaces retained. All 17 navigation sections reviewed at mobile width; overview/navigation Dark and desktop Light/Dark captured. Both native launchers physically tested through separate browser authorization and close-to-native return. Administrative mutations were not exhaustively rerun. |

Before, rendered web reference and actual Samsung after screenshots are indexed
in [Customer](NATIVE_CUSTOMER_VISUAL_AUDIT.md),
[Retailer](NATIVE_RETAILER_VISUAL_AUDIT.md),
[Courier](NATIVE_COURIER_VISUAL_AUDIT.md),
[Collect](NATIVE_COLLECT_VISUAL_AUDIT.md) and
[responsive workspace](RESPONSIVE_WORKSPACES_VISUAL_AUDIT.md) audits.
Native evidence is distinct from browser evidence.

## Customer behavior and premium features

Guest browsing and temporary Bag work without login. One protected-action gate
preserves the requested destination/product/variant. Local sign-in/signup and
the documented SKU-aware Bag merge preserve shopping; Google/Apple explain
pending configuration without fake OAuth success. Wishlist persists by account.
Currency changes are illustrative display conversion; canonical orders use USD.

Image Search uses actual local color/texture matching, useful results/empty and
retry/navigation. It is not semantic AI image search. Try It On Me is explicitly
a local photo/product comparison preview, not realistic virtual try-on or a fit
guarantee. Camera/gallery permission is requested at use; personal photos are not
silently uploaded. Earlier physical gallery/crop flows passed; user confirmed
real two-finger zoom and sideways pan. Production providers remain dependencies.

## Actual phone acceptance

Samsung SM-S928N / Expo Go 58.0.5 completed fresh order **FC952F24 / PB-0004**:
M/Emerald x1, US$45 + configured Gweru US$8 / 276 km quote = **US$53 demo total**.
Normal shared commands completed retailer/courier independent handover, hub
movements with explicit development-only receiver acknowledgments, Gweru staff
inspection and available A-01 storage. Occupied A-02 was unavailable. Wrong PIN
failed; separate correct authorization released once; reused code and Retry
were rejected. Customer receipt **C888EE87** and all nine recorded updates reopened.
Retailer receipt **F3BDF2FD** reopened. Stock was consumed legitimately, not reset.
No payment, physical parcel shipment, arbitrary state edit or database reset.
Exact identifiers and screenshots: [Customer E2E](CUSTOMER_E2E_ACCEPTANCE.md).

## Checks and remaining dependencies

**83 native, 113 web and 16 shared-core tests pass.** Native TypeScript/lint,
ReUI C1-C4/audit and Android Hermes export pass (1,995 modules, 5 MB, 70 assets).
Doctor passed **20/20** after retrying a remote TLS schema lookup failure. Web
production build passes (2,489 modules), retaining existing ReUI directive and
chunk-size warnings. The final browser-return fix was physically retested on both
launchers and passed TypeScript/lint and a fresh Android export.

Production identity/OAuth/recovery, trusted inventory/backend synchronization,
payment capture, support delivery/push and AI providers are not connected by this
frontend pass. Demo notices remain explicit. Cancellation/return and collection
actions follow existing rules; no unsupported refund or return shipment is claimed.
The checked collection route is specific; it does not certify every possible
delivery route, administrative mutation or device configuration.
