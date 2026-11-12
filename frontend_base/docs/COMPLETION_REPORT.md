# Customer prototype completion review — 20 October 2026

## Changes in this continuation

- Restored the requested two-column photographic Categories page: official wordmark, FIND YOUR FIT eyebrow, local-seller description, six 4:5 image cards, restrained lower gradients, small fashion SVG icons, white titles and arrows. The five-tab navigation is preserved. Each category opens its corresponding catalog and browser Back returns to Categories.
- Reused existing dress, royal-blue blazer model, necklace, handbag, loafers and sunglasses photography. No new generated or downloaded artwork was introduced. The original screenshot referenced in the request and an earlier implementation/Git history are unavailable; restoration follows the written design requirements, not a claimed pixel comparison to an unavailable reference.
- Fixed support submission checking an undefined `stored` variable. Successful local persistence now shows the receipt; blocked storage returns an honest error. Added a regression test for both paths.
- Corrected low-contrast inactive navigation, search and account-footer text. Search's accessible name now matches its visible label.
- Inspected the actual Ivory/Ochre/Slate replacements: all three are 1122×1402 PNG images that had been stored under `.webp` filenames. Preserved the original PNGs in `assets-source`, produced genuine lossless WebP at the same resolution and verified identical decoded RGBA pixels. Combined size fell from 5,253,565 to 3,340,910 bytes (36.4% reduction). Updated the stale image manifest, including format, dimensions, byte sizes and SHA-256 fingerprints for all catalog files.
- Added four-width photo/navigation/keyboard regressions, automated WCAG checks, production screenshots and a reproducible local loading measurement script.

## Customer journeys checked

The browser suite covers supplied-product discovery and exact variants; category navigation and browser Back; Home category frame continuity; persisted USD/ZiG/ZAR display choice; search and price filters; product gallery/full image/fit units; required sizes/colors; cart edit/persistence; wishlist persistence and variant selection; refresh during the guest checkout auth gate; login/signup/recovery; address coverage and validation; grouped origin quotes; review and simulated order placement; persistent order history; cancellation restrictions; ready/expired/used collection codes; assigned-centre one-time redemption; ShopSure-mediated support; real local photo matching and no-match behavior; outfit selections, hotspots and totals; four mobile layouts and return scroll state. Existing staff simulations are exercised without dashboard redesign.

Domain tests cover stock limits, exact SKU merging, unsupported destinations, integer-cent grouped fees, role boundaries, token validation, discovery filters, currency math, status transitions, visual ranking, support persistence and asset-manifest integrity.

## Verification evidence

Final results: `npm test` **22/22 passed**; `npm run test:e2e` **27/27 passed** in 5.2 minutes, including the accessibility and four-width category keyboard regressions; `npm run build` **passed**. A separate accessibility run against production preview also passed. The final production bundle is 448.25 kB JavaScript (144.74 kB gzip) and 47.93 kB CSS (10.85 kB gzip). `npm run dev` and `npm run preview` both launched successfully. Vite/browser execution required the permitted sandbox escalation because esbuild could not traverse parent directories within the restricted shell.

See `CUSTOMER_FLOW_CHECKLIST.md` and `verification/` for captures and measured values. Automated accessibility results apply to the Home, Categories, empty Cart and guest Account entry screens, using axe WCAG 2 A/AA and 2.1 A/AA tags. They do not establish whole-app WCAG certification or replace screen-reader/device testing.

The production build is served locally at `http://127.0.0.1:4173/`; the dev server is at `http://127.0.0.1:5173/`. Dev-only order fixture controls remain excluded from the production build. Browser DevTools also reported no warnings/errors on the inspected Categories screen.

Production measurements used a fresh desktop Chrome context at 390×844 with no network/CPU throttling, browsing Home and all category rows. The image change reduced transfer from 6,440,920 to 4,528,334 bytes over 21 resource requests. The final single run measured DOM/load at 1,586 ms, LCP at 2,876 ms, cumulative layout shift at 0, and Home ready at 4,622 ms (including the existing splash delay). Timing varied between runs; this establishes the byte reduction, not a speed or real-mobile Core Web Vitals guarantee. No broken images or uncaught browser errors were recorded. Raw before/after measurements are in `verification/production-metrics*.json`.

Initial checks found a startup page-load timeout and the support error. The supplied-product journey passed on rerun; the support defect was reproduced and fixed. The accessibility scan first failed on contrast and search label matching, then passed after the corrections. These failures are recorded rather than counted as successful runs.

## Files changed

| Area | Files |
|---|---|
| Customer UI | `src/screens/BrowseScreen.jsx`, `src/styles.css`, `src/components/BottomNav.jsx`, `src/screens/HomeScreen.jsx`, `src/screens/AccountScreen.jsx` |
| Support | `src/services/supportMock.js`, `tests/support.test.js` |
| Catalog media | `public/assets/supplied-{ivory-coord,ochre-set,slate-set}.webp`, preserved PNGs in `assets-source/`, `src/data/imageManifest.json`, `tests/catalog.test.js` |
| Verification | `tests/browser/categories.spec.js`, `tests/browser/accessibility.spec.js`, `scripts/measure-production.mjs`, `scripts/optimize-catalog.py`, `docs/verification/` |
| Documentation | this report, `CUSTOMER_UX_AUDIT.md`, `CUSTOMER_FLOW_CHECKLIST.md`, `PRODUCT_IMAGE_MANIFEST.md`, `REACT_NATIVE_HANDOFF.md` |

## Remaining boundaries and visual limitations

- This is a browser prototype with local demo identity, inventory, payments, orders, support and QR verification. There is no live payment, delivery, message sending or secure backend collection redemption.
- USD remains authoritative. ZiG/ZAR conversions use disclosed illustrative fixtures, not live/approved rates.
- Delivery areas, dispatch origins and road distances are configured demo data; verified coverage, charges, pickup operations, timing and returns/refund rules need business approval.
- Visual search compares local image features, not semantic fashion recognition. Native camera permissions/capture and TalkBack/VoiceOver require physical-device testing.
- The three replacement images now have correct lossless encoding, but are still large (about 1.0–1.2 MB each). Further bandwidth reduction needs approved responsive derivatives or an image CDN; originals are preserved.
- No broken images, stretching, clipped category titles or content hidden behind navigation were observed in the tested widths. Small-screen photo crops are intentional; source artwork/measurement/material provenance remains unverified demo data.
- The original Categories reference screenshot and full design source are absent, so exact visual parity cannot be certified. No Git repository is present, so no commit/history comparison was available.

## React Native handoff

Reuse catalog/SKU, cents-based quote and status-state-machine contracts. Implement native stack/tab restoration, safe areas, image caching and responsive assets, accessible sheets/gallery gestures, camera/file adapters and a measured low-end-device visual-search baseline. Move identity, stock reservation, quoting, support and one-time QR redemption to authoritative services. Validate keyboard, TalkBack/VoiceOver, reduced motion, offline recovery and camera denial on physical devices before release.
