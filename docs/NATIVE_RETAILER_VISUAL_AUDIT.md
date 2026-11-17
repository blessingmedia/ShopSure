# Native Retailer visual audit

17 November 2026. Dashboard B is in progress after the Customer local-demo
checkpoint `9b885a9`. No all-dashboard or pixel-perfect completion claim.

## Current comparison

Rendered web references at 390 x 844: `verification/native-retailer/web/`.
Physical SM-S928N captures: `verification/native-retailer/before/` and `after/`.
All five main web tabs and their existing native counterparts were captured.
The Expo Go Tools gear is development chrome, not a ShopSure control.

| Surface | Initial finding | Current result / remaining work |
| --- | --- | --- |
| Overview and shell | Wrapped navigation buttons, sparse counts, oversized empty space | Branded blue Studio header; fixed five-tab navigation; equal metric cards using actual shared-rule counts; actual pending/ready order panels. Light/Dark and scrolled inspection passed. |
| Products | Large vertical photo cards; no prototype search/filter toolbar | Compact grid, real status badges, shared search/status/sort and retained tab filters. Physical Light/Dark, empty recovery, Published/Drafts/Low stock/Archived and price sorting checked. |
| Listing and variants | Long ungrouped form; Customer palette | Focused stock editor verified. Full details/gallery/variants/review refinement remains, including existing color metadata and published-save action. |
| Orders and handoff | Long cards and always-visible actions | Refine queue/detail and credential presentation; preserve independent acknowledgment and actual custody states. |
| Insights | Plain recorded sales card | Refine actual persisted metrics and time range; no invented revenue or shoppers. |
| Store and settings | Basic text card | Refine approved cover/identity and settings; preserve current store record and approval boundaries. |

## Overview evidence and interactions

[Web](verification/native-retailer/web/overview-light.png),
[before](verification/native-retailer/before/overview.png),
[Light](verification/native-retailer/after/overview-light.png),
[Dark](verification/native-retailer/after/overview-dark.png),
[scrolled Light](verification/native-retailer/after/overview-scrolled-light.png),
[scrolled Dark](verification/native-retailer/after/overview-scrolled-dark.png).
The original before capture is Dark. Counts derive from owned published products,
`fulfillmentStatus` and `lowStockVariants`; no runtime state was edited.

Physical: scrolled overview; switched Products/Orders/Overview; new tab opened at
its top; retailer profile opened; appearance switched Light/Dark; Add product
opened the existing editor and Back returned without saving a listing.

Studio's theme is scoped to its route. Customer screen defaults remain the same.
Native `Screen` gains optional compact density/navigation footer and a content
key for tab scroll reset. The existing role access checks and mutations remain.
No new dependency or animation. Root storage skeleton/error Retry are retained;
empty overview sections have an Orders action.

Checks: 39 native tests, mobile TypeScript/lint, ReUI C1-C4 and audit checklist
passed/reviewed. Android Hermes export passed: 1,973 modules / 4.8 MB / 68 assets.
Earlier Customer checkpoint: 113 web / 13 core / Doctor 20/20. Domain code and
dependencies are unchanged in this slice. B's remaining screens and workflow
regression are still required before Courier C and Collect D redesign.

## Products and safe stock editing

Physical: query -> empty -> Clear listing filters; Low stock correctly showed one
product with two low-stock variants; Published + blazer + price sort survived a
tab round trip; Drafts and horizontally accessed Archived filters worked.
Products has 16 local records, including the previous Native QA Blazer review
fixture; the fresh web reference has 15. Existing native records were preserved.

[Products Light](verification/native-retailer/after/products-light.png),
[Dark](verification/native-retailer/after/products-dark.png),
[empty](verification/native-retailer/after/products-empty-dark.png),
[retained filters](verification/native-retailer/after/products-filter-restored-dark.png),
[sort](verification/native-retailer/after/products-sort-dark.png).

Edit stock now opens a focused native editor using the existing shared
`saveListing`/inventory validation. Only edited SKUs are submitted; current
publication state, colors, SKU identities, reservations and untouched variants
are preserved. A regression first reproduced an untouched count reverting 9 ->
7 and now prevents it. Reserved-unit rejection is component-tested with the real
domain function; no such reservation was fabricated on the phone.

Physical: empty count rejected; S/Emerald on hand 5 -> 6 -> 5, available product
total 19 -> 20 -> 19, Published throughout. The original count was restored.
[Stock Light](verification/native-retailer/after/stock-editor-light.png),
[Dark](verification/native-retailer/after/stock-editor-dark.png),
[validation](verification/native-retailer/after/stock-validation-dark.png),
[saved](verification/native-retailer/after/stock-saved-published-dark.png),
[restored](verification/native-retailer/after/stock-restored-published-dark.png).
The validation capture precedes shortening the repeated visible field label;
its accessible variant label and validation behavior are unchanged.

Latest: 41 native tests, TypeScript/lint, C1-C4 and Android export pass (1,975
modules / 4.8 MB / 68 assets). Audit checklist reviewed. No new dependency or
domain-rule changes. Native Card compact spacing/fill and Button outline are
optional variants; Customer defaults remain. The QA helper supports clearing an
input without sending an invalid empty Android input-text command.
