# Native Customer visual audit

## Latest review - 18 November

The fresh signed-in physical order FC952F24 completed the redesigned customer,
retailer, courier and centre journey through actual shared commands. Customer
confirmation, Ready to collect, final receipt C888EE87 and all nine recorded
updates are captured in `after/final-*.png`; details and limitations are in
CUSTOMER_E2E_ACCEPTANCE.md. Wishlist cards now retry failed saves and clear their
error without changing the bag. Save/unsave plus garment quick add passed on the
phone; failure/retry is covered by a meaningful regression. 83 native / 113 web /
16 core tests, native TypeScript/lint, Doctor 20/20 and Hermes export pass.
The older dated entries below are chronological evidence. Expanded Retailer,
Courier and Collect checkpoints are now implemented. Final Collect error/retry
and grouped Dark screenshots passed after connection recovery. No pixel-perfect
certificate is asserted.


16 November 2026. Work in progress on `feat/native-customer-excellence`.
The approved web app is the reference; this report does not certify Dashboard A.

## Current review - 17 November

Orders now lead with a short reference, readable status and a concrete next-step
explanation. Retailer pickup is "Picked up from the retailer", explicitly before
dispatch; customer collection is "Collected". The actual collection receipt is
near the top, followed by historical items/charges, recent recorded updates and
order-scoped Help. All updates and the full reference remain expandable. No
future milestones, courier GPS or delivery estimates are invented. Receipt
wording appears only when a receipt record exists. Existing cancellation rules
are retained. Collection QR/PIN require eligible centre custody, current scoped
authorization and a nonexpired, unredeemed credential; used/expired codes are
hidden. Real expiry/background clocks are the documented ReUI C4 exception.

Rendered web reference: `web/order-plain-language-light.png`, captured after a
normal isolated-browser demo checkout (SS-MWL1HH95, Harare, US$45; independent of
native data). Native before: `orders-plain-language-dark.png` and
`order-details-plain-language-dark.png`. After: the same names in Light/Dark,
plus `order-updates-*`, `order-history-*`, `order-reference-dark.png` and
`order-support-context-dark.png`. The existing Tariro phone order is Collected,
S/Emerald, US$53; actual receipt suffix 5B7AFB47. Open/scroll/expand/copy receipt,
copy reference and Help with the same order attached passed. No native order or
custody history was edited for these captures.

Latest regression: **68 native / 113 web / 15 core tests pass**; TypeScript,
native lint, ReUI audit and Android Hermes export pass (1,991 modules / 69
assets). C1-C4 has only the documented expiry-clock exception. Expo Doctor now
reports 19/20: six newer SDK 58-compatible package versions are recommended.
Dependency alignment is a separate next slice; no framework or dependency was
changed in the Orders refinement. Remaining Retailer photo review and C/D/all-role
acceptance stay open.

Latest shopping follow-up: removed the Home profile utility; the logo now sits
with a working currency selector and notifications. USD/ZiG/ZAR selection is
saved locally across screens using the shared prototype formatter. Conversion
rates are explicitly illustrative; Checkout separately shows its USD record
total. No live FX or payment claim. `currency-options-dark.png`,
`currency-zig-light.png`, `currency-bag-dark.png` and `currency-checkout-dark.png`
record actual phone output. US$18 showed R324; configured Gweru checkout showed
R468 alongside its US$26 order total. No order was submitted in this check.

Product tiles fill their photographic frame without stretching, use red saved
hearts, and have working cart icons. Native quick-add sheets require actual
available garment variants and use One Size for the handbag. Camisole M and
Black/One Size handbag both entered the bag without opening Product Details;
each temporary line was removed through the normal confirmation. The catalogue
kept its scroll position and showed its real bag count/feedback. See
`quick-add-variants-dark.png`, `quick-add-success-dark.png` and
`quick-add-one-size-light.png`. Saved styles remain the existing local records.

Empty Bag now has a theme-aware bag illustration, the requested "Your next
favorite is waiting." headline, new-arrival action, Categories action and six
photographic category links. New arrivals -> five actual available listings and
Categories -> Bags -> handbag quick add were tapped. Compare
`before/empty-bag-invitation-light.png` with the Light/Dark after captures.
Featured/Trending labels no longer repeat the brand name.
60 native tests, TypeScript/native lint, C1-C4/audit and Android Hermes export
pass (1,990 modules / 69 assets). Orders clarity and remaining-role visual/device
acceptance are still open. Expo Go's floating Tools button is development UI.

Follow-up presentation: Customer tabs now use a compact floating native bar with
a sliding selection indicator, existing Shop / Categories / Trends / Bag / Me
order, real bag count, cancellable Router events and reduced-motion support.
Physical Light/Dark captures: `after/nav-*`; initial Home is separately recorded
in `after/nav-home-initial-light.png`. Scrolled Home retains its position.

Product Details now has a real thumbnail rail, compact colour/size selection,
price/saving hierarchy and pill purchase action alongside the wishlist icon.
ShopSure emerald tokens and actual availability remain intact. Compare
`before/product-compact-dark.png` with `after/product-compact-dark.png` and
`after/product-compact-light.png`; thumbnail and measurement-guide captures are
also included. Physical M -> photo 2 -> colour reset -> guide cm/in passed.
The existing native viewer again passed 100% -> 400% -> 100% and left/right pan;
the `pinch-device-*` captures now document this Dark regression.

Physical bag regression: added M quantity one to the retailer account's empty
customer bag, increased to two (US$90), edited to L with quantity/total retained,
then removed through confirmation. The original customer account bag was not
changed. `nav-bag-quantity-dark.png` and `nav-bag-edited-dark.png` record this.
54 native tests, TypeScript, native lint, C1-C4 and Android Hermes export pass
(1,986 modules / 69 assets). No dependency changes. USB forwarding dropped during
review; Expo's failed-download screen was recovered without resetting data.
This slice does not certify remaining Customer Orders refinements or C/D.

Welcome now matches the reference's logo/tagline/illustration hierarchy, adapting
it to two required native entry actions and safe areas. Actual web capture:
`web/welcome-light.png`; native `before/welcome-dark.png`,
`after/welcome-light.png`, `after/welcome-dark.png`. Inspected after settling;
the refresh-banner capture was replaced. The transparent illustration blends
with both themes. No extra entrance or artificial loading motion was added.
Existing data preserved through the development-only screen review. Latest
38 native tests, TypeScript/lint, C1-C4, Doctor 20/20 and export pass.
The historical pending onboarding findings below are now resolved.

Final Wishlist Light/Dark and scrolled odd-grid captures inspected. Filtered
empty results now have an accurate label and Clear filters recovery, verified
on phone. Final storefront Light/Dark captures use configured photography and
record identity. `after/product-viewer-final-dark.png` verifies the updated
gallery theme. Welcome/onboarding review remains open before A acceptance.

Historical findings below record the original baseline, not current open defects.
Shop's category tray is removed; Categories uses the prototype's six photographic
tiles. Storefront now uses actual configured retailer identity and cover (see
`before/storefront-dark.png` and `after/storefront-dark.png`).

The user rejected the old gallery pinch behavior. Native recognition now passes
actual two-pointer phone injection (100% -> 400% -> 100%) and the user confirmed
hand pinch works. The three `after/pinch-device-*.png` captures demonstrate real
photo scaling. These new captures are Light; older `product-zoom-dark.png` records
the earlier viewer and is not proof of the gesture fix. The viewer uses safe-area
insets and retains accessible zoom/reset controls. Sideways panning was then
requested and implemented. Physical pan-left/pan-right captures now show actual
movement without leaving the viewer; reset and inward pinch remain valid. The
user confirmed hand pinch and sideways drag. Final Dark review remains open. No pixel-perfect or
all-dashboard completion claim.

## Environment and method

Existing stack inspected: Expo ~58.0.25, React Native 0.88.1, React 19.3.0,
Expo Router ~58.0.31. No framework migration. The already installed expo-font
~58.0.12 is now explicitly declared; bundled Inter assets use the web font license.
Physical SM-S928N connected over ADB with Metro USB reverse on 8081.
Web reference: running Vite at 390 × 844, captured using Chrome/Playwright.
Native captures are 1080 × 2340 phone screenshots, never browser substitutes.
The Expo Go Tools bubble is development chrome, not ShopSure UI.
The supplied YouTube link returned its page shell; footage was not reviewed.

`apps/mobile/scripts/device-qa.py` guards every tap, swipe, Back and capture with
the foreground Expo ExperienceActivity. UI dumps remain outside the repository.

## Screen inventory and comparison checklist

For every screen check header/navigation, typography, image fit, spacing, actions,
safe areas, initial/scrolled states, light/dark, empty/error and keyboard/dialogs.

| Native surface | Web reference | Initial finding / acceptance still required |
| --- | --- | --- |
| Onboarding | SplashScreen | Guest entry exists; optional sign-in absent. Native splash binary needs development build. |
| Home | HomeScreen | Duplicate title/search, oversized utilities and cropped campaign. First refinement implemented. |
| Categories / Trends / Search | BrowseScreen / SearchScreen | Shared product cards; category and search behavior exists. Filters/sort and return state need review. |
| Shop the Look | LookScreen | Existing curated product browsing; verify complete selection journey. |
| Product detail / gallery / guide | ProductScreen | Fixed 300-wide gallery, cover crop, repeated long title, oversized footer. Refinement next. |
| Bag / variant edit | CartScreen | Vertical full-width thumbnails, no compact count/unit-price composition. |
| Auth / signup / recovery | AuthScreen | Local bcrypt accounts and honest provider notices. Only checkout return supported; show/hide absent. |
| Checkout | CheckoutScreen | Shared quote and domain validation; visual hierarchy and submit behavior need review. |
| Orders / confirmation / tracking / receipt | OrdersScreen | Records and credentials exist; detail navigation, concise timeline and support missing. |
| Wishlist | AccountScreen / BrowseScreen | Local persistence exists; guest gate absent. |
| Profile / preferences / notifications | AccountScreen | Owner-scoped data exists; compact navigation, appearance and support need review. |
| Image Search | VisualSearchScreen | Real local color/texture descriptors exist. Guest gate, camera and ranked display need work. |
| Try It On Me | No native route | Missing. Must remain an honest local demo preview, never claim AI fitting. |

## First visual increment — Home and product cards

- Removed repeated Home title and duplicate search field.
- Compact official logo/utilities, delivery location, search and image-search entry.
- Replaced cropped composite banner with native campaign copy and approved editorial photo.
- Horizontal category shortcuts use the existing Ionicons family.
- Reusable compact collection headers link to the selected collection.
- Product images preserve their proportions; price/original price, availability,
  sale/new and wishlist controls use existing catalog records and owner state.
- Changes to `Screen` and `Photo` are optional props; other-role defaults remain.

Evidence: [web Home](verification/native-customer/web/home-light.png),
[native before](verification/native-customer/before/home-light.png),
[native after](verification/native-customer/after/home-light.png),
[scrolled](verification/native-customer/after/home-scrolled-light.png),
[Women category](verification/native-customer/after/home-women-light.png).
Theme of every capture must be checked visually before final acceptance.

Physical actions executed: Home scroll; Women category select/toggle; product open.
No pixel-perfect claim. Full Customer acceptance remains open.

ReUI check round 1: C1–C4 clean on changed native UI files; audit checklist and
anti-patterns reviewed. Native primitives deliberately translate design semantics;
no DOM components installed. No added entrance motion. Empty/retry and storage
loading behavior retained. TypeScript, native lint and 8 component tests passed.

## Product and Bag visual increment

Product: compact branded navigation, responsive contained gallery, photograph
position, grouped title/retailer/pricing and variants, smaller sticky purchase bar.
Bag: compact thumbnail/copy, unit and item totals, item count, variant edit,
quantity controls and removal confirmation; concise subtotal/delivery footer.

Evidence: [web product](verification/native-customer/web/product-light.png),
[product before](verification/native-customer/before/product-light.png),
[product after](verification/native-customer/after/product-light.png),
[size guide](verification/native-customer/after/size-guide-light.png),
[zoom](verification/native-customer/after/product-zoom-light.png),
[web bag](verification/native-customer/web/bag-light.png),
[bag before](verification/native-customer/before/bag-light.png),
[bag after](verification/native-customer/after/bag-light.png),
[quantity two](verification/native-customer/after/bag-quantity-light.png).

Phone checks: open/close size guide, open full image, Zoom in, close viewer,
select S/Emerald, add, View Bag, increase/decrease quantity, edit to M and save.
These checks used the device's inherited Operations fixture session, **not a guest**.
That session was subsequently signed out without deleting its records. Guest
checkout and authenticated customer acceptance remain separate pending checks.

TypeScript/native lint and 8 component tests passed after Product changes;
TypeScript/native lint passed after Bag. ReUI C1–C4 clean. No added motion or
installed DOM controls. Other-role UI and domain transitions remain unchanged.

## Account, checkout and image-search visual increment

Authentication now places both honest provider actions above a grouped local login
form, with compact branded navigation. Profile uses icon-led account rows;
Preferences groups location and local notifications. Checkout groups destination,
method and review, aligns charges, and keeps the no-payment notice by confirmation.
Image Search presents the existing real local descriptor method without AI claims.
Order events use a concise vertical timeline; collection sections no longer nest Cards.

Physical before/after captures are in the corresponding folders for Auth, Profile,
Preferences, Checkout and Image Search. Empty Orders and Notifications were opened.
The shared card refinement also applies to Search, Categories, Trends, Look and
Wishlist; their final per-screen physical checklist remains pending.

Created fictional Native Customer QA through the normal native signup form.
The existing guest bag (two S/Ochre Weekend Set units) survived signup. Its configured
Kadoma–Gweru quote is 135 km / US$3.92; US$96 items / US$99.92 total. This is a
separate fixture from the US$8 Harare–Gweru blazer quote. No app data was reset.

TypeScript, native lint and 8 component tests passed. ReUI C1–C4 clean. No new
framework/dependency, synthetic commerce records or provider success was introduced.

## Guest/authentication checkpoint

Regression tests first reproduced guest wishlist saving, wrong Image Search return,
and unguarded direct checkout. Added one shared native Customer access gate with
allowlisted destinations and product/variant context. Authentication adopts the
bag through the existing shared localSignin/localSignup rules. A pending wishlist
save is idempotent and persists with authentication before returning to the original
product. Browse/Home/categories remain guest-accessible.

Added working password visibility and explicit local demo terms/privacy consent.
Google/Apple retain unavailable-provider explanations; no OAuth success is faked.
One-size products preselect their actual variant; unavailable sizes are disabled,
and product cards count stocked sizes rather than the full size array.

15 native component tests passed, including guest browse, protected wishlist,
Image Search return, guest bag adoption, direct checkout gating, one-size selection,
unavailable sizes and password visibility. TypeScript and native lint passed.

## Account, after-sales and premium implementation checkpoint

- My Orders now opens an owner-scoped Order Details route; confirmation shows only
  the just-created order. Tracking uses actual shared group statuses and events.
- Cancellation invokes the existing SmartHandoff cancellation rule with a native
  destructive confirmation. No return shipment or refund is claimed.
- Account changes and local support requests use new owner-validated functions at
  the existing shared native adapter boundary. Support explicitly stays local.
- Actual newly placed orders record a private local notification, honoring the
  existing local order-update preference. No synthetic/push events are added.
- Camera/gallery use the installed Expo picker and native crop. Camera denial,
  cancellation and app-cache-only cleanup are tested. Personal photos never enter
  persisted account snapshots. Image Search preserves descriptor ranking and adds
  working category filtering, cancellation and retry.
- Try It On Me is an explicitly labeled local style-board comparison, behind a
  replaceable service interface. It does not dress a person or calculate fit.
- Added owner-scoped System/Light/Dark appearance, official web Inter static font
  assets with SIL OFL license, stocked-size counts, disabled unavailable variants,
  product-specific cm/in conversion, retailer storefronts and sort/stock controls.
- Fixed a reproduced shared discovery defect: held variants no longer pass the
  in-stock filter. Existing web behavior otherwise remains unchanged.

Physical premium checks: gallery/crop → real local results (blazer first, dress
second) → product; M/Emerald → Try It On Me → gallery/native crop → local
comparison → return to the selected product. The personal-photo preview was
inspected through native view state; no personal-photo screenshot is retained or
pushed. Product fixture results are [captured](verification/native-customer/after/image-search-results.png).
Some Expo Go captures include its Tools/Refreshing development overlay.

The original initial Home capture was obscured by an external video. The usable
`before/home-light.png` is the previously verified physical Home capture from
`verification/mobile/android-home.png` at baseline bcb01dd; it is not a new capture.

Checks: 22 native component/service tests, 13 shared-core tests, TypeScript and
native lint passed. Android Hermes export passed with 1,470 modules, 3.4 MB bundle
and 68 assets including the five local Inter weights. Expo Doctor completed 19/20;
remote schema fetch failed twice with TLS/socket errors, so 20/20 is not claimed.
ReUI C1–C3 clean. C4 retains the documented real credential/event clock in
`src/state.tsx:59`. No DOM UI library or framework migration.

## Verified follow-up checkpoint

- Fixed Android's truncated Alert sort menu with a native themed modal sheet.
  All four choices are reachable; descending prices and stock toggling were tapped.
- Fixed an odd final product stretching across both grid columns. The Dark
  Wishlist capture now shows a consistent single-column final card.
- Try-On return now dismisses to the selected product, including edit context,
  even when entered directly. Phone return and the regression test passed.
- Added a reproduced photo-lifecycle regression: a picker result returned after
  route blur is discarded. Original gallery files remain outside cleanup scope.
- Compacted parcel identifiers and removed raw uppercase custody status from
  customer receipt detail; fresh physical capture of that last typography change
  is pending.
- Full new-order collection acceptance executed through shared rules, including
  independent handoff, storage, wrong-PIN rejection and credential-reuse rejection.
  Evidence is indexed in CUSTOMER_E2E_ACCEPTANCE.md.
- Dark Home, Wishlist, sort sheet and Try-On guidance captured. Force-stop/reopen
  returned to Dark Home with saved wishlist. The remaining restart sweep paused
  when Android stopped responding; the helper now has a bounded timeout and sends
  no further input after a failed foreground check.
- Latest checks: 26 native tests, 13 core, 113 web; native TypeScript/lint;
  focused native-migration browser test; Hermes export (1,470 modules / 3.4 MB /
  68 assets); Expo Doctor **20/20** after the network recovered.
- C1-C3 clean, C4 only the documented real event/credential clock at
  apps/mobile/src/state.tsx:59. No new DOM component library or other-role redesign.

Still open: complete per-screen light/dark, keyboard/back/orientation/accessibility
sweep and remaining rendered web/native comparisons. The initial inventory above
records baseline defects, not a claim that those defects remain after refinement.
No pixel-perfect or Dashboard A completion certification is made.

Rendered Category, Trends, guest Profile and Look web references were captured
with images decoded before capture. Category comparison exposed the remaining
flat catalog presentation. Native Categories now uses the approved six category
photographs; taps open the selected collection as a guest. The new regression
test passed. Physical capture of this latest refinement is pending phone recovery.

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
