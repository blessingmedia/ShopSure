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
