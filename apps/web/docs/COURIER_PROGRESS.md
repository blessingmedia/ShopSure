# Courier completion and test record

Implemented all seven reference views and connected them to shared catalog, order, reservation, pickup, shipment and custody records. Camera scanning/manual validation, normal/partial inspection, two-party acknowledgment, receipts, hub movements, history, profile tools, duty protection and local drafts are functional demo flows.

## Repeat-demo repair — 24 October 2026

The original setup hid its action permanently after the first run. Retailer readiness also lacked demo dispatch, and legacy Studio fixtures used a separate fulfillment path. These are now connected:

- **Ready for collection** creates a shared, authorized Tawanda assignment, including for open legacy Studio orders. Repeated readiness does not duplicate tasks or reservations.
- **Create delivery demo order** in Retailer Orders creates/reuses a sample availability-confirmed order. Clicking readiness sends it to Courier. Completed orders are not reopened or deducted twice.
- **Start another courier demo** is available after active courier work is complete. Each new run has a distinct order, batch and pickup credential; existing history remains intact.
- Already-ready unlinked orders offer **Send to courier demo**; expired unconfirmed demo codes can be renewed without changing stock or completed receipts.
- New sample runs explicitly add audited demo stock only when necessary, preserving all outstanding reservations and earlier collection accounting.

Regression tests first reproduced the one-use setup and missing dispatch. The updated full domain suite passes **62 tests**, including four new repeat/readiness/renewal cases. The browser repeat test completes two retailer-led collections in one persisted session, then starts a third courier-led run, with distinct tasks, two retained receipts, correct tracking, refresh persistence and double-click protection.

Final validation: **62 domain tests passed** and **production build succeeded** (existing Vite bundle-size advisory). The combined Courier/SmartHandoff/Studio-back browser run passed **18 tests** before the final stale-confirmation recovery guard. After that guard, both repeat/recovery browser tests passed, including renewal in Retailer Studio while another Courier tab remains on the old confirmation screen. The courier is returned to assignment verification and cannot reuse the old confirmation. The first version of that recovery test incorrectly navigated away from the confirmation screen; it was corrected to keep a separate Courier tab open. See `docs/verification/courier-repeat-demo-390.png` for the third-run task with earlier receipts preserved.

## Validation performed

- `npm test`: **58 passed, 0 failed**. Six courier tests cover exact stock/receipt behavior, partial collections, organization scope, wrong/expired/offline codes, duplicate operations, provider observations and packaged movement stages.
- `npm run build`: succeeded. Vite reports its main-bundle size advisory; the courier workspace and camera decoder are separate lazy chunks.
- Combined browser regression command: **18 passed, 0 failed** (5.6 minutes): `npx playwright test tests/browser/courier.spec.js tests/browser/courier-camera.spec.js tests/browser/customer-back.spec.js tests/browser/studio-back.spec.js tests/browser/smart-handoff.spec.js --reporter=list`.
- Four phone sizes include actual generated QR image decoding, wrong-code rejection, inspection, refresh, no horizontal overflow, no page exceptions and zero targeted Axe violations. The contracted-carrier journey checks duty persistence/protection, issue drafts, Escape and browser back. A 1440 × 1000 desktop view was inspected.
- Camera test: Chrome receives a generated QR through a fake-device **video stream**, the app decodes it with its real scanner, then all acquired tracks are verified ended. This exercises camera/decoder/cleanup behavior; it is not a physical Android hardware test.
- Full courier-to-retailer-to-hub-to-pickup-centre browser flow passed, including explicit packaging, seal checks, receiving acknowledgments, one parcel, accurate customer tracking and persistent receipts. Existing Customer/Retailer standard and partial SmartHandoff journeys also passed at all required sizes.
- Final visual polish: `npm run build` succeeded again; all **6 courier browser tests passed** after fixing the initials badge style, settling screenshot animations, enlarging small operational controls and removing shopping-only desktop panels from Courier. Final live-browser console inspection showed no errors or warnings.
- `npm audit --omit=dev`: **0 vulnerabilities**.

## Screenshots

- [Tasks](verification/courier-tasks-390.png)
- [Assignment](verification/courier-assignment-390.png)
- [Scanner and explicit fallback](verification/courier-scanner-390.png)
- [Confirmation](verification/courier-confirm-390.png)
- [Route](verification/courier-route-390.png)
- [History](verification/courier-history-390.png)
- [Profile](verification/courier-profile-390.png)
- [Custody receipt](verification/courier-receipt-390.png)
- [Camera decoding result](verification/courier-camera-decoded-390.png)
- [Pickup-centre acknowledgment](verification/courier-pickup-centre-390.png)
- [Desktop](verification/courier-desktop-1440.png)

Screenshots for the other required phone sizes are stored alongside these.

## Demo limitations

Authentication, credential verification, receiver identity and persistence are local mocks. Real camera hardware and Android OS integration are not verified. Live GPS, verified facility coordinates, remote sync, push notifications, external support dispatch and carrier APIs are not connected. Support actions create local issue records and never send a message to another person.

`npm audit` reports 3 moderate development-tool findings in the existing Tailwind 3/PostCSS dependency chain. No forced major-version upgrade was applied to the established project.

Production backend and future Pickup Centre/Admin integration requirements are recorded in the SmartHandoff and partner-contract documents. These demos do not substitute for server-enforced authorization and durable audit records.
