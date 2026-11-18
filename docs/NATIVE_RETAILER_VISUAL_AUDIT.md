# Native Retailer visual audit

## Latest review - 18 November

The fresh signed-in customer order FC952F24 / pickup PB-0004 completed normal
retailer availability, preparation, courier inspection and independent retailer
handover confirmation, then reached authorized customer collection. See
CUSTOMER_E2E_ACCEPTANCE.md. All five retailer tabs and the editor, stock, Insights,
Store/settings/collection flows have existing Light/Dark phone evidence below;
older "Light pending" notes are superseded by those later captures. Overview
now uses the same compact order reference as the Orders queue. Full identifiers
remain available in detail. The completed PB-0004 receipt F3BDF2FD reopened on the
phone (`after/final-pb0004-receipt-dark.png`). Read-only stock review confirmed
Blazer M 5 available / 0 reserved, S 4 / 0; total product stock 17 / 0
(`after/final-blazer-stock-dark.png`). Consumed stock was not reset. No new
domain/dependency changes.


## Store photograph follow-up

Native now offers Change, Remove logo and Restore default cover, with draft
previews and an explicit Save boundary. The web settings reference is
`web/store-photo-controls-light.png`; native before is
`before/store-photo-controls.png`. Physical ShopSure-QA fixture selection,
square/wide cropping, saving, reopening, removal/restoration executed. Evidence:
`after/store-logo-saved-light.png`, `store-logo-removed-light.png`,
`store-cover-reopened-light.png` and `store-cover-restored-light.png`.
Final stored images are the original approved cover and no custom logo.
Only QA product photography was retained in evidence; a notification-contaminated
capture was discarded. Safe owned-file cleanup and retry of corrected settings
are covered by native regressions. Latest 71 native / 16 core tests pass;
TypeScript, native lint and Hermes export pass. SDK post-update physical smoke
also passed, preserving the existing Customer order and receipt.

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
| Listing and variants | Long ungrouped form; grey overwrote colour metadata; no published save | Three-step Details/Variants/Review editor, compact footer actions and category sheet. Colour/SKU metadata and untouched current stock retained. Published save uses the existing command. |
| Orders and handoff | Long cards, raw status codes and always-visible actions | Search/filter queue with plain next steps, order detail, separate pickup code/checks/receipt. Stock confirmation/readiness and assigned pickup exercised on phone; independent acknowledgment retained. |
| Insights | Plain recorded sales card | Recorded metric grid, actual daily sales chart/ranking and low-stock links. Dark initial/scrolled and Light chart/range/stock-link sweep captured. |
| Store and settings | Basic text card | Approved wide cover/identity, snapshot, collections and settings. Light/Dark forms/save paths and actual photo crop/save/reopen/remove/default restoration verified. |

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


## Listing editor, dark logo and understandable Orders

The rendered web Details reference is `web/editor-details-light.png`; the old
native form is `before/editor-published-light.png`. New native evidence is
`after/editor-{details,variants,review,saved}-{light,dark}.png` where present.
The editor uses the existing gallery picker and persistent app-owned copies.
Unsaved copies are removed on exit; catalog assets and original device photos
are not deleted. New combination SKUs use colour/size keys rather than indexes.
Only edited stock quantities override current inventory; reservations and holds
remain under the shared inventory rules. Compare-at and decimal prices validate.
Draft -> review retains one listing ID; published changes retain the live status.

`after/orders-dark.png`, `order-completed-dark.png`, `pickup-receipt-dark.png`,
`order-check-stock-dark.png`, `order-available-dark.png`, `order-ready-dark.png`
and `pickup-code-dark.png` show actual native screens. The queue uses plain
next steps instead of raw handoff state codes. Full order references remain
available to copy; completed handovers open their actual existing receipt.
The UI does not offer stock/readiness actions on completed/cancelled orders.

Physical normal taps: opened the earlier collected customer blazer order and
its existing retailer receipt; filtered Check stock; opened SS-STUDIO-1028;
confirmed available -> marked ready -> assigned the existing demo courier ->
opened actual pickup PB-0003. That sample remains ready/assigned, not collected.
No new handover or final delivery is claimed for this sample. The earlier full
customer custody test remains the evidence for the complete shared journey.

The approved glossy dark logo already used by web Operations/Control is copied
unchanged into native. One BrandLogo component resolves the persisted/system
theme for all existing native logo placements. `overview-logo-dark.png` shows
it on the phone. Light logo artwork is retained.

QA caught stale native rendering after USB reconnection: ADB port forwarding
had disappeared. Restored tcp:8081 and reloaded Expo without resetting data.
Old-bundle Orders captures were replaced with the actual new queue. Evidence
filenames are corrected to their displayed theme. The Expo Tools gear and
Android status bar are development/device chrome.

Checks at this increment: all 46 native tests pass, including search recovery,
legacy confirmation/readiness and role rejection. TypeScript/lint and C1-C4 pass.
Android Hermes export passes: 1,980 modules / 4.8 MB / 69 assets. No dependency
or shared-domain changes. Final Light/Dark editor steps and published save,
category-sheet cancel and keyboard/back were physically checked. The sample
assignment correctly reserves one S/Emerald unit (on-hand 5, available 4); the
published editor preserves that real reservation.
Retailer Insights, Store/settings, product action parity and the final full
workflow sweep are still open. Customer compact animated navigation and Product
Details follow-up from the supplied references are tracked separately. No
all-dashboard completion or pixel-perfect claim.


## Insights, Store and complete retailer handover follow-up

Latest source/checks: 50 native / 15 core / 113 web tests pass. Mobile TypeScript,
native lint and C1-C4 pass. Hermes export passes (1,984 modules / 4.9 MB / 69
assets); a subsequent avatar-only layout adjustment awaits physical review.
No dependency added. Native store/collection commands are added to the existing
shared demo module: owner/Approved checks, whitelisted editable store fields,
protected origin/location/approval, fictional payout references, and existing
validateCollection rules. Draft collection members remain hidden from shoppers;
the existing rule permits organising a retailer's own draft products.

Insights uses calculateInsights with actual local completed orders and Harare
dates. The phone's recorded US$507 / 4 completed orders / 12 units / 33% returning
demo buyers is not production revenue or fabricated new records. Dark initial
and scrolled screens are in after/insights-*.png. Date ranges and stock/ranking
links remain to be included in the final tap sweep.

Store cover cropping was corrected to the approved 768:167 banner ratio, keeping
its lettering and model visible. Final initials/logo overlap matches the store
identity treatment; that final avatar adjustment has not yet been recaptured.
Store, details, hours, corridor, returns and payment Dark captures are in after/.
Actual phone edits: store display name -> Emerald Boutique QA -> original;
Sunday -> Closed (QA) -> Closed; fictional payout DEMO-EB-QA -> DEMO-EB; collection
Workwear -> Workwear QA with Cami removed -> original name and product selection.
All used normal Save actions. Photos remain local; store photo selection/cancel
is not newly device-verified in this increment. The original listing-gallery
baseline remains documented, but final wizard/gallery QA is still required.

Product ellipsis menu now supports actual published preview, details, stock,
archive and restore-to-draft. Phone archived the existing zero-stock Seasonal
Blazer Edit, viewed it in Archived, and restored its original Draft status.
The new component regression confirms published archive preserves all SKU stock,
on-hand and reserved quantities (the shared command normalises derived fields).

Physical handover now supersedes the earlier pending PB-0003 note: switched to
Tawanda via development account controls; opened the assigned pickup; confirmed
arrival; verified its actual manual credential; checked the one S/Emerald blazer;
saved inspection and confirmed courier receipt. Switched independently back to
Retailer; opened Review handover. Not yet left it pending with no receipt; the
subsequent separate Confirm handover created actual receipt suffix 8861602B.
The UI moved to Handover complete. Stock editor showed S on-hand 4 / available 4 /
reserved 0, M available 6. Exactly one S unit was consumed; no arbitrary state
edit or stock reset. This sample's onward hub/delivery progression is not claimed.
The original collected customer order/receipt remains intact.

Evidence: courier-accepted-pickup.png, handover-review-dark.png,
handover-not-yet-dark.png, handover-complete-dark.png,
order-handover-complete-dark.png and stock-after-handover-dark.png.
The helper now shell-quotes typed text after parentheses exposed an Android
input-command failure; the resumed literal Closed (QA) save passed.

Phone moved to Android home before the final Light sweep. All automated input
paused. Remaining: final Light/Dark avatar/settings/public preview/gallery review,
Insights range/links, issue-report workflow and final retailer regression sweep.
Retailer B is not declared complete yet. New compact animated Customer nav and
Product Details, Courier C and Collect D remain on the tracker.


## Final resumed device sweep

Phone returned to ShopSure. Final Store avatar/banner is captured in both Light
and Dark (store-light.png / store-dark.png). Public store opens with sellerId,
verified on phone and in a component regression. Light details/hours/payment/
returns/review screens and both-theme review status were opened and captured.
Insights 7/90-day switches, actual chart, best-seller editor link and low-stock
editor link passed; screenshots include insights-light.png, insights-90-light.png,
insights-chart-light.png and insights-stock-link-light.png.

Real listing gallery: chose the bundled clean blazer fixture from the dedicated
ShopSure-QA device album (no personal photo captured). Native editor showed three
photos; Save Draft -> Submit for Review -> close -> reopen retained the image.
Removed test photo three and submitted again, restoring Studio Review Sample's
original two-photo gallery and Submitted for Review status. Stable listing/SKUs
and metadata use the same tested save path. Evidence: editor-gallery-added-light,
editor-draft-saved-light, editor-submitted-light and editor-gallery-restored-light.
No browser screenshot is used as native evidence.

Legacy seed orders now also expose the existing supported unavailable-item
workflow, with its cancellation consequence clearly stated. SmartHandoff order
issues retain the separate stock-hold/review workflow and protected reservations.
A new native regression verifies legacy cancellation creates no fake message or
refund. The phone opened and confirmed the SS-STUDIO-1029 unavailable-item action
using the shared transition rule; its demo cancellation is recorded. No reset or
arbitrary state restoration is used. This does not claim production support
notification/refund delivery. Latest combined native count: 51 tests passing;
15 core / 113 web tests pass, TypeScript/lint pass. Final export is recorded in
MOBILE_QA.md. New Customer navigation/Product Details follow-up remains next;
Courier/Collect visual redesign and full final multi-role acceptance remain open.
