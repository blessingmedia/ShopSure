# Customer acceptance - device evidence

Latest build checks: native TypeScript/lint, C1-C4/audit and Android Hermes export
pass (1,995 modules / 5 MB / 70 assets). Expo Doctor initially hit a remote TLS
schema lookup failure; its normal retry passed 20/20. Responsive web navigation
and visual review are recorded in RESPONSIVE_WORKSPACES_VISUAL_AUDIT.md.

16 November 2026. Physical Samsung SM-S928N, Android 17, Expo Go SDK 58;
USB ADB / Metro 8081. No demo database reset and no direct runtime-state edits.
Customer demo journeys and the final welcome review are verified. This is an
engineering checkpoint for the local Android demo, not pixel-perfect or
production/backend certification. The latest status below supersedes older scope notes.

## Current status - 18 November

This section supersedes the historical SDK/count and remaining-role notes below.
Customer, Retailer, Courier and Collect visual checkpoints are now implemented;
see their role visual audits. Responsive Operations/Control route/layout review
and physical native launcher entry, separate browser authorization and return passed.

A fresh signed-in physical journey used order
`ORDER-f0cf764d-0e48-4646-951d-0509fc952f24`, M/Emerald x1, pickup PB-0004.
Normal phone taps completed quick add, US$45 items + US$8 configured 276 km
Harare-Gweru quote = US$53 demo checkout, availability, ready for pickup,
assigned courier verification/inspection and independent retailer acknowledgment.
The actual hub drop-off, packaged collection, inter-hub transfer and Gweru arrival
used existing shared commands and explicit development-only receiver controls.
Gweru staff verified incoming code, inspected one package and physically stored
it on available A-01; occupied A-02 was unavailable. The owning customer then saw
Ready to collect and eight real updates. A wrong PIN failed without release;
correct separate PIN released once. My Orders now shows Collected, receipt
C888EE87 and all nine actual updates. Reused code was rejected. No database reset,
account reassignment, arbitrary record edit, payment or real parcel delivery.

Evidence: `verification/native-customer/after/final-checkout-review-dark.png`,
`final-order-confirmed-dark.png`, `final-ready-tracking-dark.png`,
`final-collected-receipt-dark.png`, `final-all-nine-updates-dark.png`;
`verification/native-courier/after/final-gweru-receiver-pending-light.png`;
`verification/native-collect/after/final-order-stored-light.png`,
`final-wrong-pin-blocked-light.png`, `final-release-receipt-light.png`,
`final-used-code-rejected-light.png`. No collector PIN or personal photograph is saved in evidence.

83 native / 113 web / 16 shared-core tests pass. Wishlist card failure/retry and
history reset regressions protect the final polish. The used-code test exposed
duplicate error messages; error ownership is now scoped to its form and tested.
Physical used-code rejection and Retry confirmed one inline error; the existing
transient repository toast remains separate. Dark grouped lists were recaptured.
The customer receipt reopened after the browser tests; the phone was left on
Customer Shop. This is not a blanket pixel-perfect/all-dashboard certificate.

## Current status - 17 November

Orders follow-up: plain status/next-step explanations, compact references,
actual receipt before history, item/shipping totals, expandable recorded updates
and order-scoped support. On the existing Tariro Collected order, Light/Dark
open/scroll, all nine updates, receipt/reference copying and Help context passed.
Expired/used credential hiding, separate PIN, no release on display, owner scope
and truthful receipt wording have component regressions. No native order was
placed or advanced in this presentation sweep. The isolated web reference
checkout is separate local browser data. Full earlier custody journeys remain
the operational baseline.

Latest **68 native / 113 web / 15 core tests**, TypeScript/native lint and Android
export pass (1,991 modules / 69 assets). ReUI C4 retains documented real expiry
clocks; other checks pass. Doctor is currently 19/20 for six newly recommended
SDK 58 package versions, to be handled separately. Remaining-role acceptance is
still open; this is not an all-dashboard completion claim.

Latest shopping checks: persisted USD/ZiG/ZAR display selection, explicit
illustrative-rate guidance and USD checkout total; no duplicated top-corner
profile action; red saved hearts and filled image frames; garment/One Size
quick add without Product Details; inviting empty Bag with real discovery links.
Physical camisole M -> bag R324 -> checkout R468/US$26, removal, arrivals,
Categories -> Bags -> handbag One Size -> bag -> removal passed. No new order
was submitted. Light/Dark evidence is listed in the visual audit. 60 native
tests, TypeScript/lint, C1-C4/audit and Hermes export pass. The existing complete
custody journey below remains the order baseline; Orders wording is next.

Latest presentation regression: compact animated five-tab navigation and Product
Details thumbnail/variant layout are implemented without changing menu order.
Phone gallery selection, cm/in guide, pinch/pan, add-to-bag, quantity two and
M-to-L bag editing passed; subtotal stayed US$90 and the temporary test line was
removed normally. Light/Dark screenshots are in the visual audit. All 54 native
tests, TypeScript/lint, C1-C4 and Android export pass. Existing complete-order
evidence below remains the workflow baseline; no new payment or delivery is
claimed by this presentation check. Plain-language Customer Orders review and
remaining dashboard acceptance are still open.

Welcome is now compared against the rendered web splash and physically captured
before/after in Dark plus after in Light. The extra page heading and image panel
were removed; the original logo, tagline and transparent illustration lead the
screen, with safe-area entry actions. Start shopping and optional Sign in work.
The existing development tools can reopen this same screen without resetting
accounts or orders; production still skips completed onboarding. This was a
review of the actual native screen, not a fresh app-data installation. Guest
entry, completion persistence and failed-save retry are component-tested.
The saved three-item / US$105 bag remained intact after both review actions.

Current checks: **113 web / 13 core / 38 native tests**, mobile TypeScript/lint,
ReUI C1-C4, **Expo Doctor 20/20** and Android Hermes export all pass. The TLS
failure recorded below was transient; the final rerun passed without bypasses.
Evidence: [web welcome](verification/native-customer/web/welcome-light.png),
[before](verification/native-customer/before/welcome-dark.png),
[Light](verification/native-customer/after/welcome-light.png),
[Dark](verification/native-customer/after/welcome-dark.png).

Follow-up after the gallery checkpoint `24f9e6e`: Wishlist's filtered empty state
now says No styles found and clears filters locally. Physical Men filter -> empty
-> Clear filters -> three saved styles passed. Final Light/Dark Wishlist,
storefront and Dark gallery captures were inspected. An external notification
obscured one capture; that file was discarded and the screen recaptured.

Physical saved-bag merge: guest M/Emerald blazer quantity one merged into the
existing account's identical quantity one as quantity two. Bag became four items
/ US$150, retaining the handbag and camisole. Checkout reopened. The blazer was
then reduced to one, restoring three items / US$105. No additional order placed.
See `after/merge-guest-bag-dark.png`, `after/merge-policy-auth-dark.png`,
`after/merge-saved-bag-dark.png` and `after/merge-bag-restored-dark.png`.
Samsung Pass offered autofill saving after sign-in; Back dismissed it. This run
verifies the merge and subsequent checkout reopening, not an uninterrupted
post-auth redirect (the earlier guest-checkout journey covers restoration).

Latest regression: 113 web, 13 shared-core and 35 native tests pass. Mobile
TypeScript/lint, ReUI C1-C4 and Android export pass (1,972 modules / 4.8 MB / 68
assets). Latest Expo Doctor is 19/20: schema lookup failed before TLS connected
to the Expo API. Earlier 20/20 remains a historical result, not this run's result.
Onboarding's final native visual review remains before Customer acceptance.

This section supersedes older pending/results below; the remaining sections are
the chronological evidence log. The expanded Retailer/Courier/Collect redesign
has not started. Customer acceptance remains open.

- The user reported that hand pinch did not work. Replaced the JS responder
  with the installed native gesture recognizer inside the Android modal root.
  Physical SDK two-pointer tests passed twice: 100% -> 400% -> 100%. The user
  independently confirmed pinch in/out works. Screenshots:
  [normal](verification/native-customer/after/pinch-device-before.png),
  [enlarged](verification/native-customer/after/pinch-device-out.png),
  [reduced](verification/native-customer/after/pinch-device-in.png).
- The user's follow-up found sideways movement missing. Bounded native panning
  is now component-tested and physically reviewed. A one-finger interior drag
  visibly reveals the blazer's side and the reverse drag restores its centre:
  [left](verification/native-customer/after/pinch-device-pan-left.png),
  [right](verification/native-customer/after/pinch-device-pan-right.png).
  Pinch still returns 400% -> 100%; reset recentres. The first automated drag
  began at Android's Back edge and closed the modal; the helper now keeps both
  endpoints in the interior. The user confirmed: zoom and sideways drag work.
- Storefront now displays the configured Emerald Boutique identity, cover,
  location and description; products remain scoped to its retailer ID.
  [Before](verification/native-customer/before/storefront-dark.png),
  [after](verification/native-customer/after/storefront-dark.png).
- Guest bag policy: distinct variants are preserved; matching SKU quantities
  are summed once, subject to stock limits. Successful authentication clears
  the guest bag. This existing shared policy is now explained on sign-in and
  covered by the account restoration test (saved 1 + guest 1 = 2).
- The earlier Ochre order `ORDER-e5c46fab-08ca-4aca-aaec-db815a8c6c59`
  was cancelled through the supported customer action and confirmation. Its
  current status is Cancelled, not Placed. The completed blazer order and
  collection receipt HO-6F2BAF8C remain unchanged.
  [Cancellation](verification/native-customer/after/order-cancelled-dark.png).
- Latest completed full checks including panning: 34 native tests, mobile
  TypeScript/lint and Android Hermes export passed (1,972 modules, 4.8 MB,
  68 assets). ReUI C1-C4 clean; audit checklist reviewed. Web/core/Doctor
  results below are earlier runs; this increment does not modify domain code.
- Portrait lock was verified. No landscape support claim. Camera was opened
  and cancelled; no new camera photo was taken. Production OAuth, payment,
  remote support, AI visual search and AI virtual fitting remain unconfigured.

## Executed on this phone

| Journey | Result and evidence |
| --- | --- |
| Home, category, product discovery | Home scroll, Women select/toggle and product opening executed. [Home](verification/native-customer/after/home-light.png) |
| Product | S/Emerald selection, guide open/close, image viewer and Zoom in, Add to Bag. [Product](verification/native-customer/after/product-light.png), [guide](verification/native-customer/after/size-guide-light.png), [zoom](verification/native-customer/after/product-zoom-light.png) |
| Bag editing | Quantity 1→2→1; subtotal US$45→90→45. Edit S→M retained one item. First checks used inherited Operations fixture, not guest. [Quantity](verification/native-customer/after/bag-quantity-light.png) |
| Local signup | Created fictional Native Customer QA with normal form. Existing guest S/Ochre ×2 bag adopted. Account identity and local support request inspected. [Account](verification/native-customer/after/account-details.png), [request](verification/native-customer/after/support-recorded.png) |
| First order | Existing Ochre bag: US$96 items + US$3.92 configured Kadoma–Gweru shipping (135 km). Recorded order `ORDER-e5c46fab-08ca-4aca-aaec-db815a8c6c59`, status Placed. [Confirmation](verification/native-customer/after/order-confirmation-light.png) |
| Guest checkout restoration | Signed out. Browsed blazer, selected M/Emerald, added to guest bag. Checkout opened Auth. Local sign-in restored exact bag to Checkout. [Gate](verification/native-customer/after/guest-checkout-gate.png), [restored](verification/native-customer/after/guest-checkout-restored.png) |
| Investor blazer order | US$45 + US$8 configured Harare–Gweru shipping (276 km), total US$53. Reference `ORDER-c2f4298c-a589-4e09-8f74-67f899256782`. No payment collected. [Confirmation](verification/native-customer/after/blazer-order-confirmation.png) |
| Image Search | Gallery -> native crop of blazer fixture -> actual local color/texture results (blazer first, dress second) -> product. [Results](verification/native-customer/after/image-search-results.png) |
| Try It On Me | M/Emerald -> gallery/crop -> explicitly labeled local side-by-side comparison -> selected product. No personal photo is retained in QA evidence. [Guidance](verification/native-customer/after/try-on-guidance.png), [return](verification/native-customer/after/try-on-return-product.png) |
| Sizing/storefront | cm/in conversion and retailer storefront opened. [Guide](verification/native-customer/after/size-guide-inches.png), [store](verification/native-customer/after/storefront.png) |
| Dark appearance | Saved Dark preference, Home, Wishlist, four-choice native sort sheet; descending price and stock filter tapped. Odd last product remains one column wide. [Sort](verification/native-customer/after/sort-sheet-dark.png), [grid](verification/native-customer/after/wishlist-odd-grid-dark.png) |

No physical claim is made here for a journey that only passed automated tests.

## New blazer: complete shared-system collection

Order `ORDER-c2f4298c-a589-4e09-8f74-67f899256782`, M/Emerald x1.
Normal native taps and existing development-only account switches performed:

1. Boutique Operations confirmed availability, ready items and requested dispatch.
   [Retailer](verification/native-customer/after/blazer-retailer-ready.png).
2. Tawanda Moyo arrived, verified pickup, inspected exact goods and confirmed receipt.
   Independent retailer acknowledgment completed handoff.
   [Courier](verification/native-customer/after/blazer-courier-verified.png),
   [handoff](verification/native-customer/after/blazer-retailer-handoff.png).
3. Existing demo hub acknowledgments and valid next-movement controls progressed
   Harare hub, packaged collection, Kwekwe transfer and Gweru centre delivery.
   Identifier, seal and count checks were completed on appropriate legs.
   [Final leg](verification/native-customer/after/blazer-final-courier-leg.png).
4. Gweru Collection Team checked incoming identifier, seal, condition and courier,
   counted one parcel and confirmed physical storage in configured available A-01.
   Receiving receipt `IN-E4D5657C`. Customer returned to actual Ready tracking and
   separate collection credential.
   [Received](verification/native-customer/after/blazer-centre-received.png),
   [tracking](verification/native-customer/after/blazer-tracking-ready.png).
5. Customer-credential verification alone did not release the parcel. Wrong PIN
   was rejected after physical checks. Correct authorization released it.
   Reuse of the credential was rejected.
   [Unreleased](verification/native-customer/after/blazer-verified-not-released.png),
   [wrong PIN](verification/native-customer/after/blazer-wrong-pin-rejected.png),
   [released](verification/native-customer/after/blazer-released.png),
   [reuse blocked](verification/native-customer/after/blazer-repeat-release-blocked.png).
6. Signed back into the same customer. My Orders showed Collected; detail showed
   actual event history and receipt `HO-6F2BAF8C`, parcel
   `PA-70cc807a-7838-4120-8e28-c7f8d4d573d2`.
   [Orders](verification/native-customer/after/orders-collected.png),
   [receipt](verification/native-customer/after/blazer-collection-receipt.png).

No direct state edits, fake GPS, invented milestones or real payment were used.
Other-role screens were exercised without redesigning them.

## Automated verification

- 113 web unit tests, 13 shared-core tests and 26 native component/service tests passed.
- Native TypeScript and native platform/text lint passed.
- Focused web native-migration browser test passed: Operations/Control mobile
  navigation and independent sessions.
- Android Hermes export passed: 1,470 modules, 3.4 MB bundle, 68 assets including
  five bundled Inter weights. This is not a signed APK installation.
- Latest Expo Doctor passed 20/20. Earlier schema-fetch TLS/DNS failures cleared
  on the final retry; no checks were bypassed.
- ReUI C1-C3 clean; C4 retains the documented actual credential/event clock at
  `apps/mobile/src/state.tsx:59`.

Tests cover guest browsing, protected destinations/variants, bag adoption/merge,
one-size/unavailable variants, wishlist sessions, checkout totals/concurrency,
owner scope, theme selection, sort ordering, honest preview, camera denial,
picker cancellation and discarding a late photo returned after route blur.
Original shared custody tests continue to cover valid tracking transitions.

## Remaining acceptance

After force-stop, the app reopened to Dark Home with the saved blazer wishlist.
Account/order/help/notification restart checks paused when Android stopped
responding to the foreground check. No subsequent automated taps were sent.
Full per-screen light/dark, keyboard/back/orientation/accessibility coverage and
additional rendered web comparisons remain open; no pixel-perfect claim is made.
Receipt typography was subsequently compacted and awaits a fresh phone capture.
Some evidence includes Expo Go Tools/Refreshing development overlays.

New camera photo capture, iOS, TalkBack, signed APK and development-build OAuth
were not tested in this pass. Previous QR-camera acceptance is separate.

Production OAuth, identity recovery, trusted backend inventory, payments, support
delivery, push, visual AI and virtual fitting remain unconnected. The local
style-board preview does not dress the person or predict size/fit. Personal
photos are never uploaded or stored in account snapshots; only app-cache copies
are eligible for cleanup, with OS cache eviction as fallback on filesystem errors.

## Latest prototype refinement (after USB recovery)

Shop category tray removed at user request. Categories now uses all six approved
photographs with shaded labels/arrows; Light/Dark initial and Dark scrolled states
were captured and inspected. Women tile opened the correct six-style collection.
See `verification/native-customer/after/categories-light.png`, `categories-dark.png`
and `shop-without-category-tray-dark.png`.

Shop the Look now matches the editorial composition with three shoppable markers.
Normal phone taps selected M/Emerald, M/Ivory and One Size/Black and added all three
to the bag at US$105. Evidence: `look-editorial-light.png`, `look-options-light.png`,
`look-configured-light.png` and `look-bag-light.png`. Stock is rechecked inside one
persisted existing-domain mutation; a changed-stock test confirms no partial add.

Latest checks: 28 native tests, TypeScript/lint, ReUI self-checks and Hermes export
passed (1,471 modules, 3.5 MB, 68 assets). The earlier final Doctor passed 20/20.
USB debugging and Metro have recovered without resetting phone data. Remaining
Customer visual/restart checks are active; the multi-item bag still needs a denser
composition. Other dashboards are now explicitly in scope after Customer acceptance;
see NATIVE_REFINEMENT_TRACKER.md. Dashboard A is not certified complete.

## Bag and account follow-up

Bag rows are now compact, with 72-point thumbnails, inline variant editing,
quantity controls and line totals. Physical checks: US$105 -> US$150 -> US$105,
then valid variant editing and automatic return to Bag without duplicate rows.
A reproduced repeated-update defect is fixed: edit uses current listing/stock
and original quantity, returns once, and prevents repeated saves. 29 native tests,
TypeScript and native lint pass. ReUI C1-C4 clean for these changed files.

After restart, the same signed-in account reopened its collected order, wishlist
and local support record. Actual collection notification was marked read and
opened the correct Collected order. The compact receipt was freshly captured at
`verification/native-customer/after/blazer-receipt-compact-light.png`. Account
keyboard and support reopening were captured. Initial ADB pause is historical;
connection recovered. Additional theme and discovery comparisons remain active.

Bag removal was physically confirmed: removing the camisole changed count 3 to 2
and subtotal US$105 to US$87. Reopening the actual product, choosing M and adding
it restored count 3 / US$105. Latest Bag and Profile Light/Dark captures inspected.
Hermes export after these refinements passed: 1,471 modules / 3.5 MB / 68 assets.

## Discovery, themes and protected-entry follow-up

Search now matches the prototype suggestion state and compact search header.
Trends uses a branded header and one compact heading. Category/stock filters moved
into a native sheet; the permanent tray is absent. Phone checks passed: suggestions,
query/clear, relevant results, empty/recovery, Men + stock filtering, and product
return preserving query/category. Light/Dark references and native captures saved.

Physical theme checks: explicit Light remained light over Android Dark; System
followed Android Dark. Android night mode was returned to its prior No setting.
Orders, receipt, checkout, support and notifications were captured in Dark.

Guest Image Search -> local signup: consent was required, terms/privacy opened,
and a fictional Consent QA account was created through the form. Image Search
resumed. Camera opened the Samsung camera and cancellation returned cleanly.
No new camera photo was captured or retained. Guest Try-On -> sign-in to the
original Native Customer QA -> Try-On -> product preserved M/Emerald; its three-item
US$105 bag remained intact. Original order and support records were preserved.

Recovery now clears old provider notices and explicitly explains that no email
or SMS is sent. Phone guidance action passed. Grey try-on photography now uses
the existing Grey asset instead of the base Black photo (regression-tested).
Latest native tests: 31 passed; TypeScript/lint and C1-C4 for changed files passed.
Dashboard A and the expanded other-dashboard scope remain under review.

Hermes export after the discovery/auth/selected-color fixes passed: 1,471 modules,
3.5 MB and 68 assets. Camera was opened/cancelled; a new camera photograph was
not taken. The original QA account remains signed in with its three-piece bag.
