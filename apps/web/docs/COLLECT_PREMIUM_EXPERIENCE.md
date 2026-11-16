# ShopSure Collect - premium product experience

## Scope and evidence

Built on `feature/collect-ux-refinement` at `80b3498`, with a clean initial working tree, on a new `feature/collect-premium-experience` branch. React/Vite, existing Inter Variable, Lucide, Motion, persistence and custody services are retained. Customer, Retailer and Courier layouts are preserved. The only Customer UI adjustment is accurate credential wording for the corrected PIN model.

The supplied 11-screen reference pack, existing role screenshots, previous audit and fresh rendered Collect screens were reviewed. The referenced 1:43 video could not be located among the available attachments/downloads; the user's timestamped critique was used as source material. This report does not claim direct review of that unavailable recording.

A real browser baseline exercised receiving, release, damage reporting and all 11 screens before editing. Evidence is in `verification/collect-premium/before/`. After captures and metrics are in `verification/collect-premium/after/`. The method was capture, critique, one implementation batch, visual inspection, correction and confirmation. The reference pack guides identity and composition; its redundant instructions are not copied into the new flow.

## Product critique and changes

| Screen | Observed weakness | Delivered composition / visual checklist |
|---|---|---|
| Scan home | Large brand stack consumed the first viewport; navigation labels felt detached. | Compact brand header, centre context, one scan action, short summary counts and parcel previews; readable aligned tab labels. |
| Scanner | Inactive camera dominated; repeated purpose/instructions, manual form and developer tools competed. | Proportioned live frame, one instruction, manual entry; compact unavailable state with retry. No large inactive rectangle. Device selector only when multiple cameras exist. |
| Verification | Repeated status cards, policy paragraphs and tab bar buried the handover button. | One verified badge, compact parcel/location/count, three concise mandatory checks, independently issued collector PIN and optional policy. Fixed safe-area action; no tab bar. |
| Completion | Receipt details/disclaimers pushed the next action offscreen. | One checkmark transition, parcel, receipt reference/time, fixed Scan next parcel and View receipt actions. Full receipt opens separately. |
| Parcels | Order reference outweighed parcel identity; redundant timestamps; filters wrapped. | Strong parcel ID, location, status, chevron; one-line scrolling chips, clear-search control and useful empty state. |
| Parcel details | Repeated fixture/technical descriptions. | Existing accurate timeline and actions retained; fixture labels removed from operational presentation. |
| Receiving | Large scan card and manifest explanation preceded Continue. | Compact scan action, manual ID then Continue; expected arrivals disclosed on demand. Scan / Check / Store progress. |
| Storage | Every unsuitable zone had the same weight as suitable slots; inspection checks repeated. | Suitable zones first; other locations available on demand; one physical placement confirmation, fixed confirm action. Capacity rules/audit retained. |
| History | Receipt IDs and seeded/recorded labels obscured the activity. | Date-grouped feed with Received, Stored, Relocated, Collected and Exception entries from custody/assignment records. |
| Profile | Repeated staff/demo/shift information and generic settings. | Staff identity/role/centre, discoverable shift control, consistent icon rows and concise functional settings. |
| Exceptions | Long form competed with tabs and submit became hard to find. | Focused Back header, visible custody warning, retained evidence/reasons and fixed submit action. |

All screen checks cover hierarchy, alignment, typography, 44px-or-larger controls where applicable, icon stroke consistency, initial/scrolled states, overflow and navigation. Primary tabs alone show `CollectBottomNavigation`: four equal columns, 22px icons, 12px labels, mint icon highlight, emerald active state and safe-area padding. Back routes retain active work; tab scroll positions are retained. The interruption review also caught a missing explicit verification-cancellation action after the copy reduction; that safe action is retained. A refresh test discovered search/filter loss; list and history filters now persist per staff identity.

## Information and motion

Removed from ordinary operational presentation: duplicated verification explanations, predictable-PIN policy paragraph, permanently visible demo tools, global synchronization footer, technical receipt badges/disclaimers, completion's repeated next-step explanation and seeded-history labels. Three release safeguards remain individually required; no check is silently combined or removed. Policy remains available on demand.

Buttons use restrained press feedback; navigation highlight and route movement use approximately 160-180ms transitions without fading to blank content. Scanner boundary feedback is gentle; completion uses one short checkmark entrance. The final design detector reports only the three existing Inter font warnings; Inter is intentionally retained for the approved ShopSure typography. No stagger, confetti or waiting period blocks the next action. Reduced motion is respected. Existing shared role animations/styles are not redesigned.

At 390x844, the final normal release screen has 761 CSS pixels of scroll content in a 660px scroll viewport (about 101px of overflow), with its handover action fixed at y=766..843. The completion content fits its 600px scroll viewport; its next actions stay fixed below. These measurements describe this fixture and viewport, not every text length or physical keyboard. The scanner's unavailable state fits without scrolling. Geometry JSON is captured alongside each screen.

## Authorization correction

The public order number is no longer used to calculate the collector PIN. `collectCredentials.js` contains explicit independent six-digit pilot fixture values; other received parcels use browser cryptographic randomness in this demo. Each PIN belongs to the existing parcel/order/centre/holder-scoped collection credential with the existing seven-day expiry and single-use redemption. Sibling parcels have different fixture PINs. All release checks, centre/custody/exception checks, current-state verification and atomic storage removal remain enforced by the domain operation.

Versioned migration changes legacy expected PINs without changing custody, storage assignments, receipts, expiry or redeemed status. Existing staff verification sessions are invalidated. The domain also rejects an unmigrated credential before it can create a new verification session; the migration is not just a UI requirement. PIN input is masked, remains component-local and is not persisted in drafts. Refresh retains checks but requires the collector PIN again.

`?collectDemo=1` explicitly enables fixture tools only in the Vite development environment. The closed developer drawer may show fixture credentials for testing. Ordinary operator UI never renders the expected PIN. Customer tracking continues to show the legitimate customer's own code/PIN. This presentation boundary is not server authorization: demo state/source still contains fixture secrets. Production must issue and verify secrets on a trusted backend and return role-scoped data.

## Verification

See `verification/collect-premium/final-results.json`, `browser-final.log`, `unit-final.log`, `build-final.log` and per-screen geometry. Mobile tests use touch emulation with DPR 3 at 360x800, 375x667, 390x844 and 412x915. A separate temporary Chrome profile verifies actual 67% browser zoom without modifying the user's profile.

Journeys cover standard collection/receipt, invalid code, incoming-purpose code, duplicate release/original receipt, receiving/storage, damage exception, offline/retry and navigation/refresh. Additional assertions cover no normal-staff fixture secrets, PIN requirements, retained checks without retained PIN, equal tab widths, fixed release action bounds, list filters/scroll and camera switching/cleanup with controlled media fixtures. Console/page errors, failed requests and scoped axe checks are recorded. Physical Android camera/torch/keyboard behavior is not certified by these browser tests.

An all-screen axe sweep also found that storage-card accessible names omitted their visible occupancy text. Storage buttons now derive their accessible names from their own visible text (location, availability and occupancy), avoiding a competing aria-label. Unit verification: **85 passed, 0 failed**. The production build passes, retaining the existing 500kB main-bundle advisory. Browser verification: **31 distinct scenarios passed** across the combined suite and targeted confirmation. The combined run passed 30/31; the remaining Courier 375 test stopped on a Windows `UNKNOWN` file-open error while writing `courier-profile-375.png`. Its complete isolated rerun passed. The main Collect touch journey was rerun after the final legacy-authorization guard and passed too. This is not represented as a single all-green combined run. See `verification-summary.json`, raw `final-results.json` and `targeted-final-results.json`.

The final touch journey reported zero page/console application errors and zero failed requests, with axe assertions passing for all 11 captured screens and the tested blocking dialogs. The native 67% zoom settings were independently verified (DPR 0.6700000166893005, width 1492, no touch). Both before and after sets contain the 55-screen/size capture matrix; the gallery links initial and scrolled states. Earlier failed trials are retained as diagnostic evidence, not represented as successful verification.

## Remaining production requirements

Trusted authentication and role-scoped server data; independent secret issuance/storage, attempt limiting and authorization; transactional expiry/redemption/capacity/idempotency; immutable receipts; actual notification delivery; private evidence retention; Operations resolution; surveyed warehouse configuration and a management editor. The browser/demo server remains unsuitable as a production security authority. Fully offline cold launch still requires app-shell caching. Vite's existing main-bundle size advisory remains. No production deployment or main-branch merge is part of this pass.

## Implementation reference

Camera preference, enumeration, stream lifecycle and image decoding were checked against the installed qr-scanner 1.4.2 API and its [official documentation](https://github.com/nimiq/qr-scanner#usage).
