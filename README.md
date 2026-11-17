# ShopSure

ShopSure is a Zimbabwe-focused fashion marketplace demo with a native Android application and retained desktop workspaces.

- `apps/mobile`: Expo SDK 58, React Native 0.88, Expo Router, TypeScript.
- `apps/web`: existing React 18 / Vite / ReUI application, Operations and Control.
- `packages/core`: shared catalog, inventory, SmartHandoff, courier and Collect rules.

Use Node 22.13 or newer. The root npm-workspaces lockfile is authoritative.

## Run locally

```powershell
npm ci
npm run dev:mobile
# In another terminal:
npm run dev:web
```

## Validate

```powershell
npm test
npm run build:web
npm run typecheck:mobile
npm test -w @shopsure/mobile
npm run export:android -w @shopsure/mobile
```

GitHub Actions runs the unit tests and production build on pushes and pull requests. Generated build output, installed dependencies, browser-test artifacts, local demo state, logs, and environment files are excluded from Git.

Install SDK 58-compatible Expo Go on Android, connect phone and computer to the same Wi-Fi, and scan the terminal QR. Phone acceptance is separate from Android bundle compilation. Follow [device testing](docs/EXPO_DEVICE_TESTING.md), [architecture](docs/MOBILE_ARCHITECTURE.md), [QA status](docs/MOBILE_QA.md), and [backend readiness](docs/BACKEND_INTEGRATION_READINESS.md).

For the unified public landing page and Operations/Control VPS package, see [VPS deployment](landing_page/deploy/README.md).

Authentication, orders and payment are local demonstrations. Google/Apple OAuth and production payments are not connected. Native and browser sessions and data are independent. Development-only Account → Developer tools retains authorized fixtures; customer signup never grants staff access.
