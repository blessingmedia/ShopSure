# ShopSure

ShopSure is a fashion-first local-retailer discovery and delivery demo. The current interactive React/Vite prototype is in [`frontend_base/`](./frontend_base/); its setup, features, and production limitations are documented in the [prototype README](./frontend_base/README.md).

## Run locally

```powershell
npm --prefix frontend_base ci
npm --prefix frontend_base run dev
```

## Validate

```powershell
npm --prefix frontend_base test
npm --prefix frontend_base run build
```

GitHub Actions runs the unit tests and production build on pushes and pull requests. Generated build output, installed dependencies, browser-test artifacts, local demo state, logs, and environment files are excluded from Git.
