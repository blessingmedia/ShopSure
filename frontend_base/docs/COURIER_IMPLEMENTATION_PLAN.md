# Courier implementation

The approved seven mobile references define the green courier workspace. This extends the existing React/Vite app; Customer and Retailer Studio retain their designs.

## Reuse and implementation

1. Reuse `CatalogProvider`, IndexedDB transactions, BroadcastChannel refresh, catalog variants, reservations, SmartHandoff validation and two-party receipts.
2. Add organization-scoped courier assignments, arrival/code/inspection stages, capability checks and safe duty changes.
3. Add the persistent courier shell, Tasks, Route, History, Profile and state-driven details.
4. Add camera QR decoding, manual credentials, physical inspection, discrepancies and retailer acknowledgment integration.
5. Extend authorized hub/parcel movements using the shared shipment state machine and receiver acknowledgments.
6. Add provider contracts, scoped observation mapping and deduplication without granting custody authority to external status messages.
7. Verify domain rules, real-browser flows, four phone sizes, keyboard access, reduced motion and desktop layout.

No backend, external carrier service, Admin dashboard or Pickup Centre dashboard was introduced. This directory has no Git repository; work was made in place.

## Demo entry

Run `npm run dev`, then **Me → Partner & staff demo → Tawanda Moyo**. Select **Load shared courier demo**. This explicit setup creates SS-1028 from actual catalog variants, reserves two garments, marks them ready and assigns the pickup. After completed work, **Start another courier demo** creates a new run with a distinct order/batch/credential. Batch references retain the shared service's sequence instead of fabricating PB-0092.

The fictional **Rudo Demo / Greenway Demo Transport** fixture has its own scoped collection. Neither courier sees the other's assignment. This is a provisioned local fixture, not public courier registration.

For a retailer-led repeat, open **Retailer Studio → Orders → Create delivery demo order → Ready for collection**. Readiness now assigns the shared batch to Tawanda through the explicitly local dispatch fixture. Older unlinked ready orders offer **Send to courier demo**. Expired unconfirmed pickup credentials offer **Renew demo pickup code**.

Repeat runs preserve old orders, receipts, reservations and stock deductions. When a new sample order needs more inventory, its explicit demo setup adds only the necessary sample units and records `DEMO_STOCK_ADDED`; ordinary retailer readiness never replenishes inventory. Repeated clicks reuse the current pending sample instead of duplicating it. Clearing browser data is not needed.

## Files

- `src/courier/`: shell, tabs, assignment, scanner, inspection, receipt, profile, dialogs, reusable visual components and green stylesheet.
- `src/domain/courier.js`: authorization, stages, inspection, exceptions, duty, demo preparation and physical movements.
- `src/domain/courier.contracts.d.ts`, `logisticsProvider.js`: future workspace and provider boundaries.
- `CatalogProvider.jsx`: transaction-safe courier command integration.
- `App.jsx`, `data/config.js`: invited demo entry and refresh/back navigation.
- `smartHandoff.js`, `SmartCollections.jsx`: short manual codes and enriched shared receipts.
- `tests/courier.test.js`, `tests/browser/courier*.spec.js`: domain and browser validation.

See the QA and progress documents for results and limitations.
