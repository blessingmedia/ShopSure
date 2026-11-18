# Native refinement tracker

## Latest verified checkpoint

Retailer logo/cover selection, cropping, save/reopen/remove/restore and safe
pending-save cleanup passed on the phone. SDK post-update Customer/order smoke
also passed; Doctor 20/20 supersedes the older compatibility notes below.
Courier's four tabs/detail were refined and its legitimate PB-0003 movement
journey reached Gweru, where Collect then received and stored the parcel.
Collect now follows the rendered four-tab prototype, with focused scanning,
compact search/lists, parcel journey/receipts, capacity-checked storage moves,
profile/settings and actual staff notifications. The temporary staff QA avatar
was saved/reopened/removed; final shelf A-02 is restored through two real moves.
83 native / 113 web / 16 core tests, TypeScript/native lint and C1-C4/audit pass.
See the role visual audits for precise evidence. Fresh PB-0004 signed-in customer release passed, including wrong-PIN and
used-code rejection, final receipt and nine-event timeline. Final error/Retry and
Dark phone refresh passed. All 17 responsive Operations/Control sections were
reviewed, plus physical native launch, separate browser authorization and return
for both workspaces. See RESPONSIVE_WORKSPACES_VISUAL_AUDIT.md. No blanket
pixel-perfect or exhaustive administrative-mutation claim.
The older sections below are chronological checkpoints, not current blockers.

Latest steering: remove the category tray from Customer Shop; match Categories to
the approved photographic prototype; refine every remaining screen, then all
other dashboards. Preserve the existing app, rules and role separation.

SDK compatibility follow-up: six recommended SDK 58 packages now resolve to the
expected versions. 68 native tests, TypeScript/lint, Doctor 20/20 and Android
export pass; Metro restarted without a data reset. Physical post-update review
is pending because Android is outside ShopSure. Continue independent web/reference
work while waiting, then resume device validation and Retailer photo/C/D review.

Latest shopping follow-up: currency/notifications-only Home utilities; persisted
USD/ZiG/ZAR display selection using existing illustrative domain rates; red saved
hearts; filled product-card images; actual variant-aware quick add; inviting
empty Bag with the requested headline and real category/new-arrival navigation.
60 native tests pass. Physical ZAR shopping/checkout (USD record total retained),
garment and One Size quick add, removal and discovery links are exercised.
Customer Orders plain-language refinement remains next. C/D and final all-role
acceptance remain open; no claim that every dashboard has already been redrawn.

Orders follow-up is now implemented and physically reviewed on the existing
Tariro Collected order in both themes: readable status/next task, receipt, actual
totals, expandable events/reference and order-attached Help. 68 native / 113 web /
15 core tests, TypeScript/lint/audit and export pass. Doctor now recommends six
SDK 58 package updates (19/20); align these as a separate checkpoint, then finish
Retailer logo/cover picker review and proceed to Courier/Collect visual parity.

17 November follow-up: keep the current Customer menu order, replace the rigid
tab bar with a compact animated native treatment inspired by the supplied
references, tighten Product Details and button widths without pink branding,
and use the approved glossy dark logo across native. Web Operations/Control
already use that asset. Orders must explain the next task in plain language.
Complete working, polished Retailer journeys as the active priority, then return
to the requested Customer presentation changes and remaining roles. These new
presentation requests reopen that part of Customer acceptance; they are not yet
claimed complete.

Each slice requires rendered reference inspection, before/after native evidence,
working taps, relevant regression checks and a scoped remote checkpoint. An
implementation check is not physical acceptance. No further approval is needed
for the already authorized implementation and checkpoint work.

## A - Customer first

| Slice / dependency | Acceptance | Verification / likely files |
| --- | --- | --- |
| Shop and Categories / none | No Shop category tray; six prototype photographic tiles; guest category navigation | Component regression, physical light/dark initial and scrolled captures; catalog.tsx/ui.tsx |
| Editorial Look / Shop | Actual editorial image and shoppable pieces; only valid published variants can enter bag | Native test and guest tap journey; app/look.tsx, customer look component |
| Search, Trends, storefront, Wishlist / shared cards | Correct scoped results, sort/filter, empty and back state; no generic broken controls | Native tests and phone captures; catalog.tsx |
| Product, gallery, guide, Bag / discovery | Correct selection, swipe/zoom, editing and totals; safe footer | Existing tests plus final theme/back captures; product route/shopping.tsx |
| Auth, checkout, confirmation / Bag | Original intent and variants preserved; demo terms clear; one persisted order | Existing tests; guest checkout phone evidence already recorded |
| Orders, tracking, receipt / checkout | Actual shared timeline, eligible credential, receipt after authorized release | Full new-order custody phone journey already recorded; final compact receipt capture pending |
| Profile, preferences, account, support, notifications / account | Compact consistent screens, owner scope, local records, persistent theme and session | Existing tests plus restart/notification/theme phone sweep |
| Image Search and Try-On / auth | Real local descriptor results; honest local comparison; cancellation and temporary-photo cleanup | Component/service tests and gallery/crop phone journey already recorded; final theme/back review |
| Customer acceptance / all above | Complete visual/device checklist; no known core defects | Web/core/native tests, TypeScript/lint, Doctor, Android export; update visual audit and E2E acceptance |

USB ADB recovered after bridge restart and cable reconnection. No automated input
is sent after a failed foreground check. Metro is being restored without a data reset.

## B - Retailer, after A acceptance

Current follow-up: editor, understandable Orders/pickup/receipt, Insights,
Store/settings/collections and product options implemented. 51 native / 15 core /
113 web tests, TypeScript/lint, C1-C4 and Hermes export pass. Real listing-gallery
selection/persistence and normal two-party handover have been exercised; see the
latest Retailer visual audit. Baseline and new phone orders remain real local
demo records. Source checkpoint follows the completed phone sweep. New Customer
navigation/Product Details steering is next; C/D and final multi-role acceptance
remain open. This supersedes the older "next editor" notes below.

Started after Customer checkpoint `9b885a9`. All five current main web/native tabs
captured. Overview/shell refined and physically inspected in Light/Dark and
scrolled states; 39 native tests, TypeScript/lint, C1-C4 and Android export pass.
See `NATIVE_RETAILER_VISUAL_AUDIT.md`. Products and editor are next; B remains open.

`999e79d` pushed the overview/shell. Products grid/filter/sort and focused stock
editing are now verified on phone, Light/Dark. Actual S stock 5 -> 6 -> 5,
Published preserved; tests protect reservations and untouched concurrent counts.
41 native tests, TypeScript/lint/C1-C4 and Android export pass. Full listing
editor is next; its old save path must preserve existing color hex values and
offer the supported Save published changes action. Then Orders, Insights and
Store/settings, followed by full B workflow regression. B/C/D remain open.

Inventory Studio overview, products/listing/gallery, stock/variants, order detail,
fulfillment and handoff, and store settings. Compare each with existing web Studio;
refine one screen at a time with native primitives. Acceptance: no lost listing
data, existing gallery selection works, exact order fulfillment and independent
handoff acknowledgment remain valid. Verify native tests, shared custody tests,
phone initial/scrolled/light/dark captures and scoped checkpoints.

## C - Courier, after B acceptance

Inventory assignments, pickup verification/inspection, handoff receipt, hub and
centre legs. Refine one task stage at a time. Acceptance: role-scoped assignments,
identifier/seal/count checks, independent acknowledgments and valid progression
remain enforced. Verify shared tests and complete phone pickup-to-centre journey.

## D - Collect, after C acceptance

Inventory incoming receipt/storage, customer-credential verification, authorized
release and receipt. Acceptance: distinct incoming/customer credentials, actual
slot capacity, verification does not release, wrong PIN and reused code rejected.
Verify shared tests and physical receiving/release journeys.

## Operations and Control

Retain responsive web workspaces. After native roles, inspect remaining views at
phone and desktop widths, record concrete defects, and refine installed ReUI
components without replacing dashboards or inventing records. Verify owner/role
boundaries, responsive navigation, browser regression and build. Existing focused
native-launcher/independent-session browser test passed in the Customer checkpoint.

## Checkpoint status

Latest welcome increment: real web/native before/after review complete in both
themes. Guest entry / completion / failure retry tested; existing account bag
remains intact. 113 web / 13 core / 38 native tests, TypeScript/lint, C1-C4,
Doctor 20/20 and Android export pass. Customer local-demo checkpoint is ready
for the next role review, with production integrations explicitly pending.
Proceed to Retailer B using actual rendered web/native comparisons. No claim
that B/C/D or all dashboard screens are redesigned yet.

`24f9e6e` is pushed: native pinch/pan, storefront identity, merge explanation and
physical evidence. Following slice: accurate filtered-empty Wishlist recovery,
final theme captures and physical saved-bag merge; 35 native / 113 web / 13 core
tests pass, TypeScript/lint/export pass. Latest Doctor schema fetch failed TLS
(19/20). Welcome/onboarding final visual review remains before A acceptance.

Current 17 November follow-up: last remote checkpoint is `32830df`. Storefront,
merge-policy explanation and native pinch fix follow it. Physical pinch passed
and was confirmed by the user; sideways panning passed physical inspection in
both directions, with hand gestures confirmed by the user. 34 native tests, TypeScript/lint
and Hermes export pass. Customer acceptance remains open for the final screen
and theme sweep. Current acceptance details
are at the top of `CUSTOMER_E2E_ACCEPTANCE.md`; older entries below are history.

`3a79b70` was pushed to `feat/native-customer-excellence`: full collection evidence,
privacy/navigation/sort/grid fixes, first photographic Categories implementation.
The user's subsequent tray removal and category-overlay adjustment are being
verified separately. Customer acceptance remains open; B/C/D are not redesigned.

Latest implementation: Shop tray removed; Categories uses prototype imagery and
shaded labels/arrows. Editorial Look now has three shoppable markers, actual variant
selection and one atomic existing-domain bag update. 28 native tests, TypeScript
and lint pass; physical review and the latest export are pending.

Current verified checkpoint progression: `dc8749a` compacted Bag/account screens
and fixed repeated variant updates. The following discovery/auth increment passes
31 native tests, TypeScript/lint and Hermes export (1,471 modules / 3.5 MB / 68
assets). Physical Search/Trends, Light/System/Dark, signup consent, protected Image
Search and protected Try-On restoration are executed. Storefront details, final
gallery/orientation review, cancellation and final regression remain before A
acceptance. B/C/D redesign has not started.
