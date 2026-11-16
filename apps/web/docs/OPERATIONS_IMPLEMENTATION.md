# ShopSure Operations implementation

Implemented in the existing React 18 / Vite application on `feature/operations-admin`. No framework migration or dependencies were added. The approved Overview and Partner Approvals images establish the ivory, emerald and mint visual system; the seven supplied crops informed the other screens. The official repository logo is reused. Counts intentionally follow actual demo records instead of the screenshot values.

## Entry and routes

Run `npm run dev` from `frontend_base`. Open `http://127.0.0.1:5173/?operationsLogin=1`, then choose **Platform Operations**. The approved demo profile opens `/operations` synchronously in a new tab and leaves the marketplace available. Blocked popups show **Open Operations** and **Continue in this tab** recovery actions. No URL contains session credentials.

Routes: `/operations`, `/operations/orders/:id?`, `/operations/retailers/:id?`, `/operations/shipments/:id?`, `/operations/centres/:id?`, `/operations/invitations/:id?`, `/operations/support/:id?`, `/operations/reports`, `/operations/settings`. These use the existing History API architecture; no second router was installed. Refresh and direct links pass the same Admin gate. Unknown records display recovery states; unknown routes do not show another area's data.

## Modules and reused services

- `src/operations/OperationsWorkspace.jsx`: route state, dedicated shell, session gate, search, notifications, account menu and committed mutation feedback.
- `OperationsUI.jsx`, `OperationsContext.jsx`, `operations.css`: shared cards, tables, native focus-trapping dialogs, mobile navigation, fields, badges, timelines and tokens.
- `Overview.jsx`, `Records.jsx`, `Retailers.jsx`, `Centres.jsx`, `Invitations.jsx`, `Support.jsx`, `Reports.jsx`, `Settings.jsx`: the nine workspace areas.
- `domain.js`: guarded Operations transitions, review checks, courier eligibility, case adapters, invitations, date selectors and CSV serialization.
- Existing `CatalogProvider`, serialized `commit`, shared demo snapshot service, SmartHandoff `assignPickup`, Collect storage configuration/occupancy, courier profiles/organizations, catalog moderation, retailer application state and customer support records are reused.
- Minimal integration edits in `App.jsx`, `CatalogProvider.jsx`, retailer application presentation, listing status contracts and Collect's explicit fixture placement. The Collect fix preserves Admin-configured layouts when demo parcels are first seeded.

## Working interactions

All navigation stays in the Operations tab. Global search supports orders, retailers, shipments, pickup batches, centres and cases; Ctrl/Cmd+K, arrow keys, Enter and Escape work. Notifications derive from actionable records and persist read state. Tables provide search, status filters, sorting, pagination and truthful empty states; order/report dates and shipment towns filter their own datasets. CSV exports contain the current rows, escape spreadsheet formulas and record an audit event.

Retailer approval requires all five checks and recorded mock identity/adulthood evidence. Rejection/information requests require a reason, approval is confirmed, review history is retained and review drafts survive refresh in session storage. Product decisions update the shared publication status and retailer notifications. Pickup assignment validates the active courier and approved organization against the actual pickup origin; reassignment requires a reason and preserves pending custody.

Centres expose their actual parcels, staff, occupancy, configuration history and operating hours. Admin can propose a centre in SETUP, add zones/positions, adjust capacity/types, and control availability. Existing storage guards reject capacity below occupancy and incompatible stored parcels. Physical relocation remains in Collect. Case management includes customer requests and shared exceptions; assignment, notes, information requests and resolution stay separate from parcel custody.

Reports offer Operations, Orders, Fulfillment, Retailers and Collection Centres views with timestamp-based date filters, derived charts and real CSV files. Settings persist profile display name, record density and notification preferences with audit events. Superadmin controls are excluded.

## Motion and accessibility

Short hover, pressed-state and dialog entrance transitions respect reduced motion. Native modal dialogs provide focus containment, Escape dismissal and focus restoration. Explicit form labels, visible focus styles, skip navigation, semantic tables, text status badges, accessible chart summaries and readable mobile record cards are provided. See the responsive QA and E2E evidence documents for checks actually executed.

## Demo limits and production work

This is a connected prototype, not production security. Demo sessions remain browser-managed and tab scoped, with the existing local fallback used when opening a new tab. Logout invalidates same-origin tabs through the storage event. Session expiry is respected if an `expiresAt` is supplied; the existing demo does not issue expiring server sessions. Existing shared commerce writes use the repository's demo server revision checks or IndexedDB fallback. Legacy retailer application metadata remains local-browser data and is not an atomic server transaction with catalog writes.

Invitation delivery/renewal/revocation and preview links are simulated: **no email is sent**. Acceptance and activation of new staff accounts require an identity service; no UI action silently grants a new owner or unrestricted role. Real identity documents, biometric verification, live carrier APIs, payments, refunds, GPS and PDF exports are not fabricated. New centre activation requires verified onboarding beyond this demo.

Production needs server sessions/SSO and expiry/revocation; permission enforcement and organization scoping on every read/write; transactional retailer approval and staff acceptance; private document storage and identity/age review; immutable audit storage; durable case/notification delivery; transactional storage capacity/custody operations; and authoritative fulfillment/payment events. Future Superadmin should use a separate permission set, entry point and server authorization policy, while reusing the presentation components.
