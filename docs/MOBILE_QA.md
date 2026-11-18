# Native migration verification

Latest build checks: native TypeScript/lint, C1-C4/audit and Android Hermes export
pass (1,995 modules / 5 MB / 70 assets). Web production build also passes
(2,489 modules; existing ReUI directives/chunk-size warnings). Expo Doctor initially hit a remote TLS
schema lookup failure; its normal retry passed 20/20. Responsive web navigation
and visual review are recorded in RESPONSIVE_WORKSPACES_VISUAL_AUDIT.md.

## 18 November - fresh cross-role collection regression

New physical order FC952F24 / PB-0004 completed customer checkout, retailer and
courier independent handover, actual hub movements, Gweru receiving/storage,
wrong-PIN rejection, correct release and used-code rejection. Customer receipt
C888EE87 and all nine events reopened. See CUSTOMER_E2E_ACCEPTANCE.md for exact
references and evidence; final inline error/Retry and Dark list checks passed. 83 native tests
pass; web 113/core 16 remain passing. No shared domain/dependency changes here.

Final Operations/Control phone launch, separate authorized browser demo selection
and close-to-native checks passed. `createTask: false` keeps the browser in the
app task; closing previously returned to Expo Go Home. Final TypeScript/lint and
Hermes export passed after this fix. Reviewed phone/browser evidence and all 17
responsive routes are in RESPONSIVE_WORKSPACES_VISUAL_AUDIT.md. Customer receipt
and retailer PB-0004 receipt reopened; phone left on Customer Shop. Historical
pending notes below are superseded by these current results.


## Collect prototype refinement checkpoint

Collect's Scan, Parcels, parcel detail/journey, receiving, focused relocation,
History, Profile/settings and staff notifications now follow rendered prototype
references. Physical Gweru PB-0003 incoming verification, inspection/receipt,
A-02 -> A-01 -> A-02 relocation, shift end/start, notification links/read and
QA avatar save/reopen/removal passed. Its anonymous studio order remains READY
for its own authorized customer; no customer reassignment/release was fabricated.
Date selection was corrected after Android omitted a fourth alert option.
81 native / 113 web / 16 core tests, TypeScript/native lint and C1-C4/audit pass.
Android Hermes export passes (1,995 modules / 5 MB / 70 assets), including the
existing prototype's sealed-parcel illustration bundled unchanged for offline use.
Fresh signed-in customer release and final Operations/Control review remain.
See NATIVE_COLLECT_VISUAL_AUDIT.md for before/after evidence and limitations.

## Courier prototype refinement checkpoint

All four Courier tabs and assignment presentation refined against rendered web
references. Physical Light/Dark navigation, real receipt reopening, PB-0003
movement progression to Gweru receiver-pending, off-duty rejection and local issue
save/history executed. Authorized Collect receiving/release remains next; no
arbitrary record edits. See NATIVE_COURIER_VISUAL_AUDIT.md for evidence and limits.
Latest **74 native tests**, TypeScript/native lint, C1-C4/audit and Android Hermes
export pass (1,992 modules / 69 assets). Shared-core baseline remains 16 passing.
Collect redesign and final complete multi-role acceptance are not finished.

## Retailer photographs and post-update phone verification

The SDK update has now run on the physical Samsung: all five Customer tabs,
My Orders and the existing collected order/receipt reopened with saved records
intact. Retailer Studio also reopened. Evidence: native-customer/after/
sdk58-update-home.png and sdk58-update-persisted-order.png. This supersedes the
pending device note below.

Store photographs now support removing a custom logo and restoring the approved
cover. Physical gallery selection used only the ShopSure-QA blazer fixture:
square logo crop and wide cover crop, save, close/reopen and restore all executed.
Original cover and no-custom-logo state were restored using normal Save actions.
Photos remain local. Pending persistence retains its owned image copies even if
the screen closes; cleanup never deletes a gallery original. Retry now saves
the latest corrected fields, verified by a regression that failed before the fix.
Latest: **71 native / 16 core tests**, TypeScript/native lint and Android Hermes
export pass (1,991 modules / 69 assets). C1-C4 and the audit checklist reviewed;
the existing injected seed clock remains a documented C4 exception.
Courier and Collect redesign and final multi-role acceptance remain open.

## SDK 58 compatibility checkpoint

Expo's compatibility installer aligned resolved Expo 58.0.26, FileSystem
58.0.14, Router 58.0.32, SQLite 58.0.18, WebBrowser 58.1.0 and jest-expo 58.0.15.
React Native remains 0.88.1. **68 native tests**, TypeScript/native lint,
**Doctor 20/20** and Android Hermes export pass (1,991 modules / 69 assets).
Metro was restarted after package installation and automatically rebuilt its
old serialized file cache; no phone data was reset. Post-update device review
is pending while the phone is in another app. This is a source/build checkpoint,
not a claim that the physical regression has run. npm also reports 73 audit
findings (6 moderate / 67 high); no unrelated or force audit updates were made.

## Customer presentation follow-up

Orders now show plain-language status/next steps, actual receipt, item/charge
review, expandable history and order-scoped Help. Physical existing Collected
order review passed in Light/Dark; no custody transition was fabricated.
**68 native / 113 web / 15 core tests**, TypeScript/lint/audit and Hermes export
pass (1,991 modules / 69 assets). Real expiry clocks are documented C4 exceptions.
Latest Doctor: **19/20**, newly recommended SDK 58 versions for Expo, Router,
FileSystem, SQLite, WebBrowser and jest-expo. Dependency alignment is next and
does not form part of this UI checkpoint. Retailer photo/C/D acceptance remains.

Latest slice: **60 native tests**, TypeScript/native lint, C1-C4/audit and Hermes
export pass (1,990 modules / 69 assets). Currency selection, USD settlement
explanation, card quick add, red saved hearts and empty-bag discovery implemented.
Physical Light/Dark and garment/One Size add/remove, ZAR checkout totals and
arrivals/category links executed; no additional order/payment claimed. Source
and evidence are scoped to Customer; remaining Orders/C/D acceptance stays open.

Compact animated tabs preserve menu order, bag counts and reduced motion.
Product Details uses a thumbnail rail, compact variants and purchase/wishlist
actions. Physical Light/Dark, guide cm/in, pinch/pan and bag quantity/variant
editing passed. Latest **54 native tests**, TypeScript/native lint, C1-C4 and
Android Hermes export pass (1,986 modules / 69 assets). No dependencies changed.
See Customer visual audit for evidence and remaining Orders/C/D acceptance.

## Retailer refinement in progress

Latest retailer follow-up: **51 native / 15 core / 113 web tests pass**;
TypeScript/native lint and ReUI C1-C4/audit pass. Final Android Hermes export
passes (1,984 modules / 4.9 MB / 69 assets). Insights, Store/settings, collections
and actual product-menu actions are refined. Physical Light/Dark, settings edits
and restoration, collection selection/save, real listing-gallery persistence,
Draft -> review, archive -> draft restore and legacy unavailable-item reporting
were executed. The shared handover journey for SS-STUDIO-1028 completed through
independent courier receipt and retailer acknowledgment, receipt suffix 8861602B;
S stock is correctly 4 on-hand / 4 available / 0 reserved. SS-STUDIO-1029's
unavailable-item demo cancellation is recorded without a fake message/refund.
No arbitrary runtime reset. See NATIVE_RETAILER_VISUAL_AUDIT.md for exact evidence
and remaining limits. Customer animated navigation/compact Product Details and
Courier/Collect redesign remain open; no all-dashboard completion claim.

Latest editor/Orders increment: **46 native tests pass**, mobile TypeScript and
native lint pass, ReUI C1-C4/audit reviewed, Android Hermes export passes
(1,980 modules / 4.8 MB / 69 assets). Three-step editor preserves colour metadata,
stable SKUs/current untouched stock, validates prices and saves published changes.
Physical Light/Dark steps, category-sheet cancel, keyboard/back and published
save passed. The queue now uses plain-language next actions and scoped details.
Phone opened the existing completed handover receipt; SS-STUDIO-1028 moved
through stock confirmation/readiness and normal demo assignment to PB-0003.
That pickup is pending, not collected; original customer receipt remains intact.
Approved glossy dark logo now resolves through one native BrandLogo component.
No dependency or shared-rule change. New Customer animated-nav/compact-product
requests and remaining Retailer screens are still open; see the tracker/audit.

Products/stock follow-up: compact scoped grid, search/status/sort, retained tab
filters and focused stock editor verified in Light/Dark. Phone rejected an empty
quantity, saved S/Emerald 5 -> 6 -> 5 and retained Published; total availability
returned to 19. Native test protects reserved units and newer untouched variant
counts. 41 native tests, TypeScript/lint, C1-C4 and Hermes export pass (1,975
modules / 4.8 MB / 68 assets). Full editor and remaining Studio screens are next.

After Customer checkpoint `9b885a9`, Studio overview/shell now follows the actual
rendered web hierarchy: blue identity, recorded metric cards, order panels and
fixed native tabs. Physical Light/Dark/scroll/tab/profile/Add product checks
passed. 39 native tests, TypeScript/lint, C1-C4 and Hermes export pass (1,973
modules / 4.8 MB / 68 assets). See `NATIVE_RETAILER_VISUAL_AUDIT.md`; the rest of
Retailer, Courier and Collect redesign is not complete.

## Latest Customer follow-up - 17 November 2026

Final welcome review: actual web/native comparison, Dark before/after and Light
after captures inspected. Start shopping / Sign in navigation passed; existing
bag remained three items / US$105. Development-only review reopens the same real
screen without resetting demo data. A fresh-data installation was not performed.
Latest results supersede earlier entries: **113 web / 13 core / 38 native tests**,
mobile TypeScript/lint, C1-C4, **Expo Doctor 20/20** and Hermes export pass.
The earlier schema TLS error recovered on normal retry. Customer local demo
checkpoint is verified; the expanded Retailer/Courier/Collect redesign is next.

Subsequent final sweep: 113 web / 13 core / 35 native tests pass; TypeScript,
native lint and Android Hermes export pass. Wishlist filtered-empty recovery
and actual guest-to-existing-bag SKU sum passed on phone (US$105 -> US$150,
restored to US$105). Latest Expo Doctor is 19/20 because Expo's schema request
failed before TLS connection. Do not confuse the older 20/20 with this run.
Final onboarding review remains open.

User-reported hand pinch failure was reproduced by manual feedback and fixed
using the already installed native gesture handler. Actual SDK two-pointer
injection passed twice (100% -> 400% -> 100%); the user confirmed hand pinch now
works. Subsequent missing sideways drag is implemented and physically inspected
in both directions; the user confirmed hand pinch and sideways drag. See `CUSTOMER_E2E_ACCEPTANCE.md`
for current status and screenshot links. Full checks including panning: 34 native
tests, TypeScript, lint, Hermes Android export (1,972 modules / 4.8 MB / 68 assets).
The legacy Android 17 verbose test reporter aborted before input; it is not a
pass. The helper now uses SDK simple reporting and requires the successful
gesture marker as well as the test result, rejecting aborts and exceptions.
Panning input stays inside the photo to avoid Android's system Back edge.

Storefront record identity/cover and explicit guest-bag merge explanation are
implemented and tested. The older Ochre order was cancelled through the shared
customer workflow. Customer acceptance and all other dashboard redesigns remain
open; earlier baseline results below are preserved with their original scope.

The core Android acceptance journey and the resumed account, gallery and browser
checks are verified below. This record separates physical evidence from automated
coverage and untested environments.

## Automated checks

- Existing web unit tests: **113 passed** after extraction; no tests removed.
- Shared native adapter/lifecycle tests: **8 passed**, including customer to Collect,
  home delivery, account separation, failed persistence, restart/reset and safe URL handling.
- React Native component tests: **8 passed**, covering required variants,
  unavailable providers, scanner recovery, private notifications, staff profile validation, expired verification recovery and stable listing SKUs.
- Mobile TypeScript and native platform/text lint: passed; final rerun recorded at handoff.
- Expo package compatibility: passed. Expo Doctor: **20/20 passed**.
- Android Hermes production export: passed with actual bundled catalog assets.
- Control browser regression: passed across desktop/tablet/phone and both themes.
- Focused Operations/Control migration regression: passed with independent sessions,
  mobile navigation, desktop return and no recorded page errors.
- The large Operations all-viewport sweep hit its 240-second test limit; its
  focused migration regression passed. This timeout is not reported as a full pass.

## Physical Android device

Connected through ADB: **SM-S928N**, Android **17**, Expo Go **58.0.5**, SDK **58**.
USB reverse forwards Metro on port 8081. Native views and actual images render.
The following were exercised through normal native UI taps:

- Onboarding launch and customer tab navigation.
- Missing-size rejection before any basket change.
- Exact S/Emerald blazer selection, Add to Bag, quantity display and subtotal.
- Deliberate Retailer → Customer switching with separated baskets.
- Gweru collection checkout: configured 276 km, US$8 shipping, US$53 total.
- Demo order confirmation with no payment claim.
- Force-stop/reopen: customer identity and placed order restored.
- The same order appears in Retailer Studio; availability, readiness and local
  courier dispatch persist. Active SmartHandoff credentials appear above orders.

- Courier rejected an incoming-purpose code, accepted the correct pickup credential,
  required manifest inspection and waited for the retailer's independent acknowledgment.
- Retailer acknowledgment created the custody receipt; labeled demo hub movements
  produced a sealed parcel and an assigned Gweru receiving task.
- Real camera QR detection succeeded on the phone, with the user pointing at a
  matching incoming credential displayed on the computer. The camera closed and
  opened the correct inspection. This is physical-camera evidence, not emulation.
- Collect checked the parcel/seal/courier/count and stored the parcel at configured A-01.
- An incoming credential could not authorize customer release.
- Customer verification left the parcel READY. An incorrect PIN was rejected.
- Correct PIN plus safety checks recorded physical release; repeat redemption was blocked.
- Customer tracking showed Collected and the same release receipt.

- Created a fictional local Customer account on the phone using the native form;
  signed out, rejected a wrong password, and signed back in with the correct password.
- Created Native QA Blazer in Retailer Studio, configured one M/Emerald variant
  with three available units, and selected a supplied ShopSure image from the
  Android photo picker's dedicated ShopSure-QA album. The image rendered in the
  native form. Saved Draft, submitted the same listing for review, and returned
  to its saved product record; approval was still required for publication.
  After a full Expo Go force-stop/relaunch, the retailer session, submitted listing,
  copied photo and three available M/Emerald units were restored.
- Native Operations launcher opened Chrome at the configured LAN web server.
  Verified the independent web sign-in gate, selected the provisioned web Admin
  fixture, opened the overview/navigation drawer/Orders, and returned to native.
- Native Control launcher opened the correct web workspace. The existing Admin
  browser session was rejected; selecting the provisioned Superadmin fixture
  opened the overview, navigation drawer and Administrators view. Backend service
  monitoring remained explicitly unconnected. Returned to the native app.

Denied-camera handling is covered by a native component test; the physical
permission prompt was accepted, not denied. Phone automation stopped whenever its
foreground guard failed; it did not send test taps into another application.

Screenshots under [verification/mobile](verification/mobile/) are actual physical
phone captures or explicitly named `web-*` browser captures. Do not label browser
screenshots as native-device evidence.

### Resumed physical acceptance evidence

| Check | Physical phone capture |
| --- | --- |
| Local Customer signup | [Profile](verification/mobile/android-local-signup.png) |
| Wrong-password rejection | [Inline error](verification/mobile/android-wrong-password.png) |
| Gallery-backed listing submission | [Submitted listing](verification/mobile/android-listing-submitted.png) |
| Saved photo and stock reopened | [Native editor](verification/mobile/android-listing-reopened.png) |
| Photo, listing status and stock after full restart | [Restored product](verification/mobile/android-listing-after-restart.png) |
| Independent Operations browser access | [Sign-in gate](verification/mobile/android-operations-browser-gate.png) |
| Operations overview and Orders | [Overview](verification/mobile/android-operations-browser.png), [Orders](verification/mobile/android-operations-orders.png) |
| Admin denied Control access | [Role boundary](verification/mobile/android-control-browser-gate.png) |
| Authorized Control overview and Administrators | [Overview](verification/mobile/android-control-browser.png), [Administrators](verification/mobile/android-control-administrators.png) |

The `android-*-browser*`, `android-operations-orders` and
`android-control-administrators` images are Chrome on the physical phone, not
React Native screens. All captures listed here were visually inspected before
commit. This pass changed documentation/evidence only; application source is the
same revision that passed the automated checks below.

## Findings fixed during verification

- SDK 58 splash plugin configuration and a square existing official icon.
- React version isolation between retained web React 18 and Expo React 19.
- Stray text between native Views, caught by the native component renderer.
- Serialized persistence load/reset and failure handling.
- Home delivery remains separate from Collection Centre intake.
- Native Android image zoom controls and two-finger zoom.
- Virtualized native search/category lists and compact curated home sections.
- Active retailer handoffs moved ahead of historical demo orders.
- Copyable credentials support single-phone manual-entry testing.
- Guest notification reads do not include retailer-only seed notifications.
- Expired release verification returns to scanning; errors stay beside release controls.
- Package class explicitly filters configured storage; receipt records the selected class.
- Draft and submission keep one listing ID and stable variant SKUs.
- Home delivery uses the original shared recipient/phone/service-area validation.
- Local signup uses bcrypt and cannot reuse a provisioned staff identity.

## Limits

No production OAuth, payment processing, trusted identity verification, push
delivery or phone/browser synchronization exists. Boutique owns only its assigned
listings; other retailers require their own provisioning. Hub acknowledgments and
dispatch are explicit local demo actions. See the backend readiness document.
Physical acceptance used Android Expo Go. iOS, TalkBack, signed APK installation
and the EAS development-build path were not exercised in this pass. Camera denial
was tested at component level, and the broad Operations viewport sweep timed out
as recorded above. These limits do not imply a successful test of those environments.

## Final review checkpoint (16 November 2026)

- Rerun: 113 web tests, 8 shared-core tests and 8 native component tests passed.
  Native TypeScript and native text/platform lint passed.
- Final Android Hermes export passed: 1,454 modules, 3.4 MB bundle and 63 asset
  entries. This is a bundle export, not a signed APK or development-build test.
- Final Expo Doctor passed 20/20. An initial retry hit a TLS failure fetching the
  Expo configuration schema; a subsequent retry completed successfully.
- `npm audit --omit=dev` reported 21 findings (1 low, 20 moderate, no high or
  critical), largely through Expo fingerprint and Jest glob dependencies. Some
  suggested fixes downgrade Expo/Jest across major versions. No forced downgrade
  was applied; dependency remediation remains separate from device acceptance.

### ReUI self-check, round two

Installed: no additional ReUI DOM components; native primitives translate the
existing semantic tokens and patterns.

Motion: native navigation respects reduced motion; the approved existing web
animations remain. C2 still identifies the inherited cart-flight duration at
`apps/web/src/App.jsx:135`; retaining the established commerce interaction follows
the explicit migration boundary.

States: native empty actions, loading skeletons, inline errors/retry and persistent
mutation failures are implemented. Physical screenshots cover the core journey;
gallery/account/browser captures were also reviewed in the resumed device pass.

Checks: C1 and C3 clean; C2 dynamic-duration check clean; C4 reviewed. Audit
checklist and anti-pattern review completed, TypeScript and native lint passed.
The project uses Radix, so the Base-UI-only `asChild` check does not apply.

Deviations: C4 retains documented real credential clocks at
`apps/mobile/src/state.tsx:59`; inherited web motion imports at
`apps/web/src/App.jsx:48` and `apps/web/src/screens/AccountScreen.jsx:3`; inherited
event clocks/identities at App lines 384, 432, 441, 578, 632, 712, 717, 720, 1061,
1292, 1402, 1414 and 1630; and existing operational selects at
`apps/web/src/screens/PortalScreen.jsx:329`, 522 and 609. File comments explain
these retained contracts. No DOM implementation is imported into the native app.

## Customer native refinement checkpoint

See [visual audit](NATIVE_CUSTOMER_VISUAL_AUDIT.md) and
[Customer acceptance](CUSTOMER_E2E_ACCEPTANCE.md) for the ongoing refinement pass.
The previous device acceptance above remains a baseline; it is not substituted
for the new screen-by-screen acceptance.

Current checks: 113 web unit tests, 13 shared-core tests, 26 native tests,
native TypeScript/lint and focused native-migration browser test passed.
Latest Android Hermes export: 1,470 modules, 3.4 MB, 68 assets. Final Expo Doctor
passed 20/20 after earlier schema-fetch network failures cleared.

Physical acceptance now includes exact guest M/Emerald checkout restoration,
US$53 configured Harare-Gweru demo order, image-search gallery/crop/results,
honest local photo comparison and the new order's complete shared-system journey:
retailer -> courier -> hub movements -> Gweru centre storage -> authorized collection.
Wrong PIN and reused credential were rejected. Customer My Orders and receipt
showed Collected. See the acceptance report for references and image links.

Dark Home/Wishlist/sort and a force-stop/reopen Home check passed. Remaining
restart/account/notification checks paused when Android stopped responding to
the foreground check. Full per-screen light/dark and accessibility/orientation
review remains open; Dashboard A is not yet certified complete.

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
