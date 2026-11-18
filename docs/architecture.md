# ShopSure deployment architecture

Decision recorded 2026-11-18.

## Source inventory before reorganization

The accessible ShopSure repository is the private blessingmedia/ShopSure. The deployment branch starts at bb60158 from feat/vps-web-workspaces. The unrelated untracked research archive is excluded. GitHub installation search and the repository owner listing found no other ShopSure repository before the split.

| Area | Baseline |
| --- | --- |
| Workspace | npm workspaces under apps and packages, canonical root package-lock.json, historical nested web npm lock |
| Web | React 18, Vite and Tailwind 3/ReUI, apps/web/src/main.jsx and App.jsx. Operator and control routes share this application. |
| Mobile | Expo Router and React Native, apps/mobile/app/_layout.tsx, scheme shopsure. Local SQLite and demo authentication. |
| Domain | packages/core contains commerce, inventory, role, Collect, courier and SmartHandoff logic and demo repositories. |
| Backend and database | Vite development shared demo store and local client persistence. No separately deployable API, committed PostgreSQL schema or migration runner. |
| Authentication | Local prototype adapters. Optional web and Expo provider variables exist, without verified live providers. |
| Media | Bundled catalogue images, browser image handling and Expo device image processing. No application S3 service. |
| Payments | Prototype state and documentation. No wired Paynow sandbox SDK or callback. |
| Landing | Independent React/Vite/Tailwind 4 project under landing_page with pnpm lock, static prerender and a deployment script. Public links and form targets are configurable. |
| Verification | GitHub Actions workflow covers npm ci, web/core tests, web build, native typecheck, lint, tests and Android export. Playwright coverage and independent landing tests are tracked. |
| Environment | Existing examples expose VITE_GOOGLE_AUTH_URL, EXPO_PUBLIC_WEB_URL, EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID and EXPO_PUBLIC_APPLE_SERVICE_ID. These are public configuration. Deployment secrets are runtime-only. |

## Decision

| Decision | Trade-off and choice |
| --- | --- |
| Repository boundaries | Keep the existing, GitHub-connected ShopSure repository as the platform monorepo. An empty replacement would split ongoing work and require reconnecting deployment credentials. Split landing and host operations into independent repositories. |
| Runtime modules | One PostgreSQL-backed API with domain modules. It can enforce atomic commerce transitions on a single VPS. Microservices would add independent failure and rollout paths before measured demand. |
| Jobs | PostgreSQL is the first queue if a durable asynchronous workload is introduced. No idle worker or Redis service. |
| Media | Use explicit bind-mounted storage for production uploads. The storage adapter is the boundary for a later object-store migration. |
| Identity | Better Auth in the same API process and PostgreSQL database, with its own schema. ShopSure authorization remains application-owned. |
| Backup | Host-scheduled logical dumps and encrypted Restic over Rclone. Easypanel remains responsible for service deployment. |
| Environments | Use generated URLs and static previews. Connect production-facing dashboards only to the designated API origin. Test migrations against disposable PostgreSQL and preserve the existing VPS database. |

Separate Pages projects can build role-specific entry points from the shared web workspace. The landing is published as a static site independent of the VPS. Generated Pages and Easypanel addresses are cross-site. Browser cookie support for those hosts must be verified before treating web authentication as deployed. Future first-party subdomains make the requests same-site while retaining host-only API cookies.
