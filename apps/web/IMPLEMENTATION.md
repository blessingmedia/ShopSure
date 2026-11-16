# Prototype upgrade investigation and plan

Repository inspected: all source files, package/config files, README, both React Native handoffs and supplied local artwork. No AGENTS.md, original composite screenshots, PRD, logistics document or approved distance provider was supplied. Existing image crops are the available visual reference; official green wordmark, fashion direction, five tabs, gallery, spring sheets and cart flight will be retained.

## Defects, in priority order

1. P0: screenshot-derived catalog and splash assets; invisible banner hit area; implicit size L; arbitrary stock; bottom bars overlap content; inaccessible small controls.
2. P1: transient cart/session; no checkout authentication gate; floating dollar arithmetic; unsupported cities and invented flat/free shipping; no fulfillment grouping.
3. P2: nonfunctional outfit CTA and generic success sheet without persisted orders.
4. P3: missing staff workflows, role boundaries and pickup verification.
5. P4: missing automated tests and migration contracts.

## Implementation slices

1. Extract catalog SKUs, domain invariants, persistence and demo shipping configuration; add rule tests.
2. Connect variant sheets, exact-SKU cart editing, clean assets and layout tokens to existing components.
3. Add gated delivery/review/ordering, curated look and persisted order lifecycle.
4. Add explicitly seeded staff profiles, operational portals and one-time demo QR collection.
5. Verify mobile browser journeys, build, document limitations and native migration.

## Explicit assumptions

All accounts, centres, inventory, chart measurements, statuses and road kilometres are illustrative fixtures. Listed corridor towns are the user's requested pilot scope, not confirmed operating service. Demo centres may be toggled, but adding a real centre or town requires business verification and a supplied road-distance entry. USD 0.029/km is applied independently per dispatch-origin fulfillment group, rounded to integer cents. No free-shipping rule is active. No real payments, credentials or server security are represented.

## Completed verification

All five implementation slices are integrated. Eight rule tests, ten end-to-end tests and five final targeted mobile/product checks passed; production build passed. See QA.md for coverage, device/camera limits and remaining build-tool advisories. No production backend or operating policy is implied.
