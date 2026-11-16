# Change inventory

Existing files updated:
- `src/App.jsx`: existing shell/navigation retained; variant cart, auth return path, checkout, outfit, persisted orders and operational state wired in; product route identifier collision fixed; native browser back and tab scroll state supported.
- `src/data/catalog.js`: fashion-only structured SKU catalog, cents, product charts and galleries.
- `src/components/UI.jsx`: focus-managed spring sheets, live feedback and persistent DEMO marker.
- `src/components/ProductCard.jsx`: clean imagery, keyboard access, data badges and required-options quick add.
- `src/screens/SplashScreen.jsx`, `HomeScreen.jsx`, `ProductScreen.jsx`, `AuthScreen.jsx`, `CartScreen.jsx`, `AccountScreen.jsx`: connected existing visuals and interactions to the commerce workflows.
- `src/screens/BrowseScreen.jsx`, `SearchScreen.jsx`: formatting alongside existing component reuse; fashion catalog supplied by the shared data module.
- `src/styles.css`: tokens, safe areas, touch targets, workflow and image states.
- `package.json`, `package-lock.json`: QR encoder, Playwright, formatter, test scripts and compatible dependency updates.
- `vite.config.js`: stable-write watching and test/source-artifact exclusions.
- `.gitignore`, `README.md`, `REACT_NATIVE_HANDOFF.md`: test artifacts, operating instructions and migration updates.

New files:
- `src/data/config.js`
- `src/domain/commerce.js`, `src/domain/models.d.ts`
- `src/components/VariantSheet.jsx`, `src/components/ProductImage.jsx`
- `src/screens/CheckoutScreen.jsx`, `src/screens/LookScreen.jsx`, `src/screens/OrdersScreen.jsx`, `src/screens/PortalScreen.jsx`
- `tests/commerce.test.js`, `tests/browser/journeys.spec.js`, `playwright.config.js`
- `IMPLEMENTATION.md`, `QA.md`, `CHANGES.md`
- `public/assets/clean-*`, `editorial.*`, `splash-clean.*`: generated demo fashion assets, encoded to WebP without resizing/cropping (PNG masters in `assets-source/`); original screenshot crops are retained as references and are no longer catalog imagery.

The root React Native handoff points to the updated prototype documentation. Build output is regenerated in `dist/`; browser evidence is in `test-results/` and `playwright-report/` (ignored generated files).

## Supplied-photo catalog expansion

- Added `src/data/additionalProducts.js`, five `public/assets/supplied-*.webp` images, three `public/assets/accessory-*.webp` images and corresponding generated accessory masters in `assets-source/`.
- Updated `src/data/catalog.js` to merge 8 new listings into the existing 9-product collection, preserving existing IDs, SKUs and curated-look items.
- Updated `ProductCard.jsx` and `ProductScreen.jsx` so unrated new arrivals do not show fabricated ratings/sales; added belt-specific size-guide guidance in `VariantSheet.jsx`.
- Added `tests/catalog.test.js` and `tests/browser/catalog.spec.js` for catalog integrity, actual local image paths, supplied-product size selection, exact cart SKUs and accessory dimensions.
- `src/App.jsx`: feed scroll is restored on screen-animation completion, fixing a timing race exposed by the larger catalog at 360px.
