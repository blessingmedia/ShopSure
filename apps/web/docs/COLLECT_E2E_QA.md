# Collect E2E QA - 13 November 2026

The subsequent [premium experience pass](COLLECT_PREMIUM_EXPERIENCE.md) updates focused navigation, credential issuance and the verification/completion UI. Historical counts and captures below describe the earlier refinement.


## Environment and evidence

Windows Chrome driven through Playwright against the running Vite application at port 5173, with an isolated shared demo workspace per test. Actions use rendered buttons/inputs; read-only snapshot inspection verifies persisted custody, assignment and notification records. Tests do not replace the receiving/release service with a success stub.

`tests/browser/collect-refinement.spec.js` uses true mobile/touch emulation with DPR 3. The capture helper visits 360x800, 375x667, 390x844 and 412x915 and asserts no horizontal overflow. Each of the 11 reference screens has four initial captures and a 390px scrolled capture: 55 images. Screenshots use CSS-pixel output, not a change to browser DPR. Actual Chrome desktop zoom is a separate isolated temporary profile at 67%, verified through browser settings plus observed DPR 0.6700000166893005, width 1492 and no touch. The user's personal Chrome profile is not modified.

Before/after images, `runtime.json`, `zoom-review.json`, detector output, final logs and JSON results live in `verification/collect-refinement/`. Earlier `first-pass.json`/`confirmation-pass.json` retain discovered test failures; final results are authoritative after corrections. Existing committed baseline screenshots are retained in their original directories.

## Journeys executed

- Wrong incoming credential entered into the scrolled customer scanner: visible actionable feedback.
- Receive PKG-1043-A: wrong count, correction, inspect, Back with retained notes/checks, disabled full/incompatible slots, physical placement, offline rejection, reconnect and retry. Delayed real persistence request tests a touch on disabled Profile while saving. Refresh verifies one assignment and ready notification.
- Customer verification: physical safety checks, wrong PIN modal, correct PIN, offline release rejection, reconnect, single release and freed slot. Scan released credential again and view original receipt.
- Receive damaged PKG-1044-A: report issue before storage; courier custody remains, no active assignment or ready notification.
- Physically relocate PKG-1028-A from B-04 to B-07; one active assignment plus audit. Wrong-centre code modal, Escape and unchanged custody.
- Scanner permission denial/manual recovery, fake live-camera decoder lifecycle/duplicate suppression, and cached snapshot reload while the data service is offline. Fake camera media tests decoder cleanup only; it is not physical camera certification.
- Existing Customer order/tracking/code, Courier delivery/centre receipt, Retailer Studio Back navigation and shared SmartHandoff persistence regression scenarios.

## Final checks

Unit suite: **82 passed, 0 failed**. Production `npm run build`: **passed**, with the existing main bundle exceeding Vite's 500kB advisory threshold. No claim of bundle-performance certification is made.

Browser final result: **25 passed, 0 failed, 0 skipped**, in 5.7 minutes. See `verification/collect-refinement/final-results.json` and `browser-final.log`. The main touch journey records application page/console errors and failed requests to `runtime.json`; modal and workspace axe scans assert zero violations for those tested states. The intentional offline paths reject operations without claiming success.

The code review covered atomic cloned mutations, centre/staff checks, idempotency, occupancy, draft boundaries, async navigation, effect cleanup, focus/labels and cross-role compatibility. No production deployment or main-branch merge is performed by this local refinement.

## Verified limits and production dependencies

This is a shared demo implementation. Staff identity, opaque/signed customer credentials, recipient authorization, capacity/redemption transactions and immutable receipts must be enforced server-side. External notification delivery, private evidence retention and an Operations resolution service are not connected. The storage model is configurable pilot data, not surveyed capacity. A full management layout editor is not included.

Offline work requires already available app assets/cache; there is no service worker for a fully disconnected cold launch. Static demo fallback is browser-local and does not synchronize separate devices. Physical Android rear camera/torch, native permission UI, keyboard insets and OS safe areas need device validation. Browser automation covers simulated touch/layout and controlled camera fixtures, not physical hardware. Native QR-library localhost/security warnings are distinct from application errors. Visual review is reference-based inspection rather than pixel-exact comparison.
