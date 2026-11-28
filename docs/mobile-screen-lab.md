# Mobile Screen Lab — branch checkpoint

Baseline: `f5c37f75e3dc4112f4b6acda82c82bbe735d1643`. Scope: Expo Router / React Native; no Android emulator, ADB, API, authentication or database changes. This checkpoint is source-reviewed, not yet runtime-verified.

## Launch (separate checkout recommended)
Use Node 22 and a separate Git worktree outside Codex's checkout. From repository root:

```powershell
git fetch origin
git worktree add -b ui-lab-local ../ShopSure-ui origin/feat/mobile-ui-refinement
cd ../ShopSure-ui
npm ci
npm run setup:screen-lab -w @shopsure/mobile
npm run screen-lab -w @shopsure/mobile
```

Open http://localhost:8082/screen-lab. Use the browser Back button or reopen that URL to choose a scenario. Setup installs only the React Native Web version declared by the installed Expo SDK, without persisting changes to the native lockfile. Re-run setup after npm ci. The server disables dotenv and the live API URL. Metro already limits workers to two.

```powershell
npx --no-install playwright install chromium
npm run test:screen-lab -w @shopsure/mobile
```

Stop the manual server before running Playwright: the suite owns port 8082. One Chromium worker, 320/360/393/412 CSS-pixel mobile viewports. Screenshots and failure traces in apps/mobile/test-results-screen-lab. Test output is ignored by Git. The branch-only Mobile Screen Lab workflow runs the same checks and uploads screenshot artifacts.

## Hosted evidence

The first browser workflow passed native tests/export and Chromium installation, but failed before rendering because npm reported a successful optional installation without resolving react-native-web. The setup now removes inherited workspace filters, targets the repository root, retains the existing lockfile, and verifies package resolution immediately. The normal CI for be3ae41 passed. The corrected browser run is a new verification gate, not a claimed pass.

## Inventory and acceptance backlog

| Area | Existing routes | Important states |
|---|---|---|
| Entry | /, /auth | onboarding, sign-in, signup, validation, recovery |
| Discovery | tabs Shop, Categories, Trends; /search, /look, /visual-search, /try-on | initial, loaded, no results, filters, gallery, camera permission, offline |
| Product | /product/[id], /store | gallery, size/color, stock, long names, unavailable, zoom, edit |
| Purchase | tabs Bag, /checkout | empty, filled, quantity, remove, conflicts, shipping, errors |
| Customer | tabs Me, /account, /orders, /order/[id], /wishlist, /preferences, /notifications, /support | guest, signed-in, empty and populated history, errors, dark mode |
| Retailer | /studio, /listing, /store-settings, /studio-collection, /studio-collections, /studio-order, /studio-pickup, /pilot-retailer, /pilot-studio | pending approval, overview, inventory, orders, insights, collection, forms, errors |
| Fulfilment | /courier, /collect | shifts, assignments, manual code, scan permission, shelf, duplicate/invalid code, offline |
| Internal | /workspace, /developer | role selection, internal controls (not production acceptance) |

The initial launcher uses the existing demo routes, domain seed and business rules; it does not create substitute product screens. Live-specific screens, auth and staff flows still require an intercepted HTTP fixture suite or a safely injected test provider (without modifying the production contract). Browser storage is deliberately transient and allowed only for the explicit development Lab. The route is guarded in production/native; a platform-specific entry keeps the new lab module out of Android/iOS resolution, and web loads it only under a development-only require. Confirm production bundle exclusion in CI before release.

Known compatibility risks: Expo SQLite web WASM (avoided by the lab storage adapter), SecureStore/native session transport, filesystem photo processing, gesture handling, and camera/QR permissions. Browser screenshots cannot certify Android native behavior. No live backend, real device, or Appetize build was used in this checkpoint. Periodic native validation should use a separately signed test APK from the existing hosted Android workflow, never the owner's ADB device.

## Browser baseline (ad998c8)

Hosted run 46194749484: Expo Web and dependency setup succeeded; 84/104 initial checks passed and 20 failed (five scenarios at each width). Native tests: 108/108; standard CI passed. The screenshot archive is linked from that run (artifact 15283567741). The new checkpoint fixes string-valued JSX conditions emitting empty text nodes, uses authenticated fixture profiles for visual search and try-on, selects a clothing fixture for try-on, triggers a real empty search state, corrects sign-in and Studio assertions, and checks visible screen content and text-node console errors. Guest authorization gates remain tested separately. The new run must pass before claiming clean browser coverage. Windows user confirmed the corrected setup resolves React Native Web and renders Screen Lab on port 8082; no reinstall is needed for source-only updates.
