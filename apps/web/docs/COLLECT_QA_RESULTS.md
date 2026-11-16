# Collect QA results

Verified 12 November 2026, Africa/Harare, using Windows Chrome, Playwright, Node tests and a Vite production build.

## Executed checks

| Check | Actual result |
|---|---|
| `npm test` | **74 passed, 0 failed**, including 9 Collect domain tests and the adapted upstream Courier custody test |
| `npm run build` | **Passed**; Collect is a lazy-loaded ~12.7 kB gzip JS chunk |
| Collect browser suite | **5 passed**: complete receiving/release/exception flow, shift/offline/back/signout, simulated live QR + track cleanup, Customer synchronization, permission denial + cached-data reload |
| Courier responsive browser scenarios | **4 passed**, at 360×800, 375×667, 390×844 and 412×915 |
| Courier → Retailer → hubs → Collect → Courier receipt | **Passed on targeted rerun** after fixing a missing wait in the existing test before switching tabs following an asynchronous save |
| Contracted courier/profile/duty/keyboard/desktop scenario | **Passed** |
| SmartHandoff competing transactions and rollback | **Passed** |
| Collect dashboard axe accessibility | **No violations** in the scoped dashboard check |
| Existing Courier accessibility checks | Passed at the four phone sizes |
| Runtime errors | No `pageerror` events during the full Collect flow; inspected DevTools home console had no errors or warnings |
| Overflow | All 11 captured Collect views checked at all four requested phone sizes; no horizontal overflow |

The final combined browser command executed 12 scenarios and initially reported **11 passed / 1 failed**. Its sole failure was the existing Courier test clicking Profile before its save's navigation completed. An explicit wait for “Your confirmation is recorded” fixes that test synchronization. The targeted rerun passed (37.7 seconds). All 12 distinct scenarios therefore have passing verification on the final implementation; this is not a claim that the original combined invocation was wholly green.

Commands:

```powershell
npm test
npm run build
npx playwright test tests/browser/collect.spec.js tests/browser/courier.spec.js tests/browser/smart-handoff-persistence.spec.js --reporter=list,json
npx playwright test tests/browser/courier.spec.js --grep 'shared retailer acknowledgment' --reporter=list,json
```

Raw reports: `verification/collect/browser-results.json` and `verification/collect/handover-results.json`. No tests were skipped. No lint/typecheck script is configured in this project.

## Workflows verified

- Unknown incoming identifiers fail without creating a parcel. Changed manifest package counts are rejected.
- Expected parcel identification, full physical inspection, capacity-aware shelf selection and physical storage create one inward receipt and Courier acknowledgment.
- A refresh retains the receipt, shelf and status without generating another event.
- Invalid, expired, wrong-centre, wrong-purpose and mismatched-parcel credentials fail. A QR image is genuinely decoded with `qr-scanner`.
- Verification leaves custody at the centre and release disabled until the checklist and separate PIN are complete.
- Physical release redeems the code once, creates one receipt and updates order/shipment/package state. Duplicate release is idempotent; re-scanning a redeemed code fails.
- A multi-package order remains incomplete after only one package is collected.
- Damaged-parcel exceptions persist, preserve custody, invalidate verification and block release after navigation/refresh.
- Ending a shift with unfinished work is rejected. Signout keeps records and receiving work; browser Back navigates within Collect.
- Disconnected final actions are rejected; reconnecting permits explicit retry. Cached data reloads without a migration write when application assets are still available.
- Customer order details show the same ready-parcel QR/PIN and a completed release receipt; collected parcels have no reusable QR.

The live-camera test supplies a clearly simulated canvas video stream to the actual decoder. It verifies QR detection and stopped tracks after detection. This exposed and guarded a real React Strict Mode race involving the library's delayed cleanup of a reused video element. It does not claim a physical-device scan.

## Visual comparison

All 11 individual supplied references were opened and reviewed. The implemented screenshots were inspected against them for hierarchy, wordmark, emerald/ivory palette, cards, controls, navigation and scrolling. The home spacing was tightened to keep the receive action above navigation at 390×844, and the verified-parcel card/header were refined to match the approved layout. Existing official imagery is reused; no reference screenshot is used as a background.

| Reference | Implemented capture under `verification/collect/` |
|---|---|
| `00_approved_scan_home.png` | `00-scan-home.png` |
| `00_approved_collection_verification.png` | `00-collection-verification.png` |
| `01_live_scanner.png` | `01-live-scanner.png` |
| `02_parcels.png` | `02-parcels.png` |
| `03_parcel_details.png` | `03-parcel-details.png` |
| `04_receive_incoming.png` | `04-receive-incoming.png` |
| `05_storage_assignment.png` | `05-storage-assignment.png` |
| `06_history.png` | `06-history.png` |
| `07_profile.png` | `07-profile.png` |
| `08_release_confirmed.png` | `08-release-confirmed.png` |
| `09_report_exception.png` | `09-report-exception.png` |

Additional captures show lower-screen actions, the dashboard at each requested width, and the final Courier receiving acknowledgment. This is a visual/manual comparison, not a pixel-diff score. Intentional differences include real inventory counts, occupied storage slots, separate holder PIN, additional issue reasons and safe natural scrolling. The scanner shows its actual unavailable state rather than a fake camera photograph.

## Remaining limits

- This is an interactive prototype. Browser profiles, permissions, PINs, credentials and the shared demo endpoint are not trusted production authorization or transactional security.
- Physical Android rear-camera permissions, torch availability, real hardware performance and native safe areas still require device testing.
- No live notification/support delivery, Operations resolution backend, carrier API, signed receipt or production evidence storage is implemented.
- Offline operation supports already-loaded UI/drafts and cached data. A completely disconnected cold app launch is unsupported because no service-worker app-shell cache is installed.
- The build reports the existing >500 kB main-chunk warning (~552 kB minified); the new Collect workspace itself is separately loaded. No dependencies were added.
- Accessibility automation covered the dashboard and existing Courier checks, not a formal WCAG audit of every screen. Broader production browser/device certification remains outstanding.
