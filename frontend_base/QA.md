# Verification record

Verified on 20 October 2026 (Africa/Harare), installed Windows Chrome.

## Results

- `npm test`: 8 domain tests passed. Required size, exact SKU/stock, unavailable products, grouped cents quotations, unknown destinations, customer-only registration, role checks and collection-token rejection cases.
- `npm run test:e2e`: 10 browser tests passed. Complete customer auth-gated checkout; cart refresh/editing; outfit validation and atomic addition; town quotation changes; pickup order → Ready → QR/manual verification → Collected; unknown/reused code rejection; retailer packing/handoff; assigned courier progress; customer signup without a role selector; multi-origin delivery; address validation; admin approval/invitation/centre configuration; superadmin audit, suspension and settings.
- Responsive checks passed at 360×800, 375×667, 390×844 and 412×915: no document horizontal overflow, catalog images load, final products remain reachable, tab navigation restores feed scroll. Captures: `test-results/home-360.png`, `home-375.png`, `home-390.png`, `home-412.png`.
- Dedicated product test passed: product routing, gallery, product chart, missing-size sheet, cart and browser back.
- Live Chrome DevTools: no console errors/warnings; screenshots inspected against the supplied extracted artwork. Hero face cropping, catalog image quality and tab spacing corrected.
- Production build passed: 2,048 modules; JS approximately 416 KB / 133 KB gzip. Optimized image assets approximately 1.77 MB; PNG masters retained separately.
- Final targeted mobile/product pass: 5/5 passed after the touch-target CSS adjustment. Generated Playwright reports describe this most recent run.

Vite watcher recovery was also verified: formatter intermediate writes had caused an empty dev stylesheet to be cached. The watcher now waits for stable writes and ignores generated test reports/source-image masters. After restart, live CSS contains 661 rules and document width matches the viewport.

## Limits and follow-up

Physical camera scanning, real Android/TalkBack, actual device cutouts, poor connectivity and production-grade authorization are not verified. Manual collection-code entry was tested end to end. BarcodeDetector/camera scanning is progressive enhancement with an explicit fallback and stream cleanup.

All accounts, charts, imagery, inventory, distances, centres, shipping prices and operational events are mock fixtures. Customer forms use a shared demo customer identity; no real credential registration or account isolation is claimed. Keep real personal data out of the local demo.

`npm audit fix` completed its compatible-update attempt but npm still reports seven transitive Tailwind 3 build-tool advisories (five high, two moderate), involving braces/glob dependencies and selector parsing. npm proposes a Tailwind 4 major migration for resolution. This remains documented maintenance work; no forced stack migration was applied. No real payment, email, carrier or authentication service is connected.

The supplied workspace has no Git metadata. Changes are reviewable in place; no branch, commit, merge or deployment was performed.

## Catalog expansion verification

The five supplied-photo fashion listings and sunglasses, buckle belt and pendant necklace bring the catalog to 17 products. `npm test`: 11/11 passed; `npm run test:e2e`: 12/12 passed, including new photo loading, required sizes, exact SKU cart lines, accessory dimensions and all four mobile layouts. `npm run build` passed (2,049 modules; JS 420.97 KB / 134.97 KB gzip). Eight new served WebP images total approximately 421 KB; supplied originals and generated PNG masters are retained.

The longer feed exposed a tab-restoration race on 360px screens. Scroll restoration now waits for the Framer Motion screen transition to finish rather than using a fixed timer. The 360px regression and the full browser suite pass after the fix.
