# ShopSure Studio implementation — 21 October 2026

## Audit and reference mapping

Approved references: `Downloads/type (1).png` Overview, `(5)` Products, `(4)` Orders, `(3)` Insights, `(2)` Store; the profile-menu illustration is embedded in the request. The sixth Shopping reference is absent; preserve the existing customer interface. No whole screenshot will be rendered as a page. The permanent Shopping/My Studio control is explicitly superseded by the avatar menu.

Installed: React 18.3.1, Vite 6.4.4, Tailwind 3.4.19, Framer Motion 12.43.0, Lucide 0.468.0, Playwright 1.64.1. No dependency additions planned. This directory has no Git repository; preserve existing files and make scoped changes.

Current retailer UI is the three-tab branch in `PortalScreen.jsx`, using static catalog imports, App-owned inventory/orders and local demo profiles. Customer screens, currency, exact SKU cart, variant picker, checkout, collection QR and customer navigation are working and must remain.

Reuse the official green logo, existing product assets, customer ProductCard/ProductScreen/VariantPicker, currency helpers, Toast, commerce rules and App order persistence. Add Studio-scoped blue variables, a persistent workspace shell, accessible overlays, listing editor, storefront editor, collections, and lightweight SVG analytics.

## Data contract

One catalog provider owns all listing lifecycle records and inventory. Public customer catalog is the Published projection of those same records; private drafts never leak into discovery. Existing orders remain App-owned and are passed to Studio as assigned, seller-filtered fulfillment groups. Retailer packing state is separate from courier receipt. Completed sales analytics use the same order lines and a documented date range/eligibility rule.

One demo identity can shop and, if its assigned retailer is approved, enter Studio. Preserve the existing session/storage migration. Authorization remains a client simulation; guard ownership and status transitions in domain services and require server enforcement in production.

Uploaded image data persists in IndexedDB with the catalog/store snapshot, not object URLs. No photo or payout information is sent externally. Validate types, count, file size, prices, variants, stock and collection ownership. Use fictional payout references only.

## Stages and acceptance

1. Domain/seed audit, tests and plan.
2. Shared catalog, persistent blue header/nav, profile switching and authorized access.
3. Derived Overview and searchable/filterable Products; multi-step image/variant editor, drafts, review and shared customer preview.
4. Assigned orders and New → Packing → Packed → Ready for handoff; courier-owned physical receipt.
5. Date-driven completed-sales analytics, responsive interactive SVG chart and inventory links.
6. Store identity, uploads, collections/reorder, supported corridor, hours, platform policy, fictional payouts and public preview.
7. Notifications, history/scroll, reduced motion, error/persistence feedback and integration.
8. Unit and browser journeys A–I, customer regression suite, four mobile widths, desktop, screenshots, accessibility and production build.

## Risks and decisions

- Reference metrics are composition examples; actual counts and prices must agree with existing catalog/seed orders.
- Missing standalone cream-dress/cover artwork may be extracted only as isolated photography from the supplied reference, never as UI backgrounds. Mark demo provenance and retain reference files separately.
- Preserve original user media. No business return/refund policy, bank account, live payment or verified courier receipt will be invented.
- Existing tests that expect the superseded retailer controls must be updated to the new permitted workflow; customer tests remain regression gates.
