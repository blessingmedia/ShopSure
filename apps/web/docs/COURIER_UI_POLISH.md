# Courier interface polish

26 October 2026

## Changes

- Replaced the white-backed header logo with an optimized transparent WebP derived from the supplied official PNG. The original artwork remains available. The served derivative is 37 KB.
- Self-hosted Inter Variable (Latin, 48 KB), scoped to the courier workspace. Chrome platform-font inspection confirms Inter is actually rendering. Previously the intended Inter declaration fell back to Segoe UI Black.
- Applied a consistent emerald, warm white and neutral palette, restrained borders and shadows, a readable type hierarchy, coherent spacing and touch targets.
- Moved the next assignment ahead of the route preview so its primary action appears sooner. Completed assignments have a separate heading and a History link, quieter presentation and accurate handover wording.
- Refined route cards, manifests, inspection inputs, two-party acknowledgments, profile/settings rows, sheets, manual-code entry and custody receipts.
- Kept button press feedback, the animated active tab and sheet transitions; added a subtle scanner sweep. Reduced-motion preferences disable the scanner animation.

## Browser review

Inspected actual Chrome screenshots of welcome, active Tasks, Route, empty and populated History, Profile (top/bottom), scanner settings, assignment (top/bottom), scanner, manual code, goods inspection, confirmation, awaiting acknowledgment, completed Tasks and custody receipt (top/bottom).

Completed-task layouts were additionally captured at 360?800, 375?667, 412?915 and 1440?1000. The main review uses 390?844. The review script asserts no horizontal content overflow and uses an isolated browser context without touching the user's existing demo data.

- [Before](verification/courier-polish-before.png)
- [Active tasks](verification/polished-tasks.png)
- [Completed state](verification/polished-completed.png)
- [Route](verification/polished-route.png)
- [Profile](verification/polished-profile.png)
- [Assignment](verification/polished-assignment.png)
- [Scanner](verification/polished-scanner.png)
- [Inspection](verification/polished-inspection-bottom.png)
- [Confirmation](verification/polished-confirm.png)
- [Receipt](verification/polished-receipt.png)
- [Desktop demo](verification/polished-completed-1440.png)

## Verification

- `npm test`: 62 passed.
- `npx playwright test tests/browser/courier.spec.js tests/browser/courier-repeat.spec.js tests/browser/courier-camera.spec.js`: 9 passed.
- `npm run build`: passed. Existing main-bundle size advisory remains.
- Browser coverage includes four mobile sizes, desktop/keyboard behavior, WCAG A/AA checks, actual QR-image decoding, camera-stream decoding and cleanup, offline recovery, persistence, partial acceptance, retailer acknowledgment, repeated demos, expired-code renewal, hub receiving and subsequent parcel movements.

To reproduce the visual review with the dev server at port 5173: `node docs/verification/courier-visual-review.mjs`.

The changes concern presentation and navigation priority; collection validation, inventory accounting and two-party custody rules remain in the existing shared domain services.
