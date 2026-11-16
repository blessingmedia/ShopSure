# Native Customer visual audit

16 November 2026. Work in progress on `feat/native-customer-excellence`.
The approved web app is the reference; this report does not certify Dashboard A.

## Environment and method

Existing stack inspected: Expo ~58.0.25, React Native 0.88.1, React 19.3.0,
Expo Router ~58.0.31. No dependency or framework changes.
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
