# Native migration verification

Device acceptance is in progress; this record separates verified behavior from
checks still pending. Never infer physical camera success from a compiled bundle.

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

Gallery, local signup/sign-in and phone-browser launcher checks remain pending
completion of the final device pass. Denied-camera handling is covered by a native
component test; the physical permission prompt was accepted, not denied.

Screenshots under [verification/mobile](verification/mobile/) are actual physical
phone captures or explicitly named `web-*` browser captures. Do not label browser
screenshots as native-device evidence.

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
