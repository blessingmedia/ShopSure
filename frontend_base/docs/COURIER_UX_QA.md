# Courier UX and verification

## Visual references and assets

Recreated references: Tasks, Assignment, Scan pickup code, Confirm handoff, Route, History and Profile. Surfaces are actual React controls. Green `#006B3E`, ivory `#F8F9F7`, existing system font stack, Lucide icons, official ShopSure logo and supplied product imagery are reused.

All six supplied images in `public/assets/assets delivery (N).png` were inspected and compressed into `public/assets/courier/`:

| Original | Asset |
|---|---|
| 1 | smarthandoff-help.webp |
| 2 | tawanda-avatar.webp |
| 3 | scanner-demo-background.webp |
| 4 | emerald-boutique-collection.webp |
| 5 | shopsure-sealed-parcel.webp |
| 6 | shopsure-hub-demo.webp |

Source photographs remain intact. The avatar is 384px; operational photos are 720 × 900 WebP. Generated screen references are never used as whole-screen backgrounds. Screens intentionally show real counts and a planned next stop rather than fabricated GPS or decorative completed history.

## Interaction and accessibility

- Four persistent-shell tabs, separate nested-screen scroll positions, browser back handling and sticky bottom navigation.
- Active-tab layout animation, press feedback, scanner readiness, sheet entrance and receipt confirmation; reduced-motion support.
- Named controls, visible focus, keyboard-accessible dialogs with focus containment and Escape, text statuses and large primary touch targets.
- Duty changes persist; active physical work blocks off-duty changes. Signing out warns about unresolved goods and preserves saved work.
- History filters/counts and time range derive from actual receipts and issues. Receipts export as JSON.
- Profile tools include camera selection/test, notification preferences, sync status, verification instructions, support and issue drafts.

## Connectivity and camera boundaries

Camera access requires HTTPS or localhost. A plain LAN HTTP URL opened on an Android phone is not generally a secure context. Use HTTPS to test on a remote physical phone. Permission denial/unavailable camera offers retry, manual entry and an explicitly labeled generated-code action. Torch is hardware/browser dependent.

Loaded records remain readable when connection is lost. Drafts remain local. Security-sensitive commands are blocked offline; reconnection requires an explicit retry. There is no production server or background remote queue, and no offline operation is shown as finalized. This is not an installable offline PWA; a new offline page load requires previously cached app files, which are not configured here.

## Executed verification

See `COURIER_PROGRESS.md` for the final command results. Browser screenshots are in `docs/verification/courier-*.png`. Phone layout tests use 360 × 800, 375 × 667, 390 × 844 and 412 × 915. Axe checks target WCAG A/AA on the courier workspace. Physical Android camera hardware has not been tested in this environment.
