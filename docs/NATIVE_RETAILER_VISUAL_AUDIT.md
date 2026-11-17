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
| Products | Large vertical photo cards; no prototype search/filter toolbar | Next: compact grid, scoped search/status/sort, stock presentation and editor navigation. |
| Listing and variants | Long ungrouped form; Customer palette | Before Light captured. Refine editor/gallery/stock without changing listing/publication rules. |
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
