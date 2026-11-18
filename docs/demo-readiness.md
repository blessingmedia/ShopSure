# Demonstration evidence

Verified on 2026-11-19 Africa/Harare. Production image source commit `357b16b`. See the [service map](easypanel-map.md) and [risk register](risk-register.md).

## Live

- The public HTTPS API returned 200 from both health endpoints. Catalogue and cart used the live PostgreSQL 18 database. Five migrations were applied and the repeat run succeeded. The PostgreSQL service still uses the original bind and has no published port.
- Login, logout and secure host-only partitioned cookies passed. Private requests returned 401 without a session and 403 for an insufficient role. Credentialed CORS accepted the exact dashboard origins and rejected an untrusted origin. The Expo-origin email login and logout passed over HTTP at the API boundary.
- Both Cloudflare dashboards loaded live API data in Chrome. Sessions persisted across reload and were rejected after logout.
- With Paynow disabled, repeated public checkout returned 503 and retained the cart without creating an order. A separate rollback-only test against the live PostgreSQL database verified authoritative price, stock reservation once per checkout key, and rejection of premature pickup. No test order or stock change was retained.
- VPS baseline after deployment was 4 cores, 0.73 one-minute load, 6951 MiB available RAM, and 88 GiB free disk. API used about 58 MiB and PostgreSQL about 44 MiB. The successful deployment and runtime logs showed zero matches for configured secrets and zero unexpected errors in the inspected window.
- The encrypted local snapshot `aba694f6` was created at `2026-11-19T00:25:59.698494505+02:00` immediately before migration. Restic verified all data in both local snapshots. The earlier snapshot `790c7312` previously restored in an isolated PostgreSQL 18 container and was preserved. The host backup timers remain disabled.

## CI and build evidence

- GitHub Actions on the API source revision verified locked installation, TypeScript, native lint, Android export, dashboard production builds, Docker health, and secret scanning. PostgreSQL integration verified payment callback and pickup replay using signed fixtures.
- The Expo preview profile embeds the live HTTPS URL, and a local Android export confirmed it in the Hermes bundle. The landing's independent build and browser suite passed.
- Gitleaks found no leaks in the platform deployment commits or extracted repository histories. The workspace npm audit reported 20 moderate Expo/Jest dependency-chain findings and zero high or critical findings.

## Pending

- Paynow provider sandbox checkout, payment callback, paid fulfillment and duplicate release through the public service. Do these before opening the production pull request.
- Install the Expo preview on a physical device and verify secure session persistence after app restart, logout and payment return.
- Verify an offsite encrypted backup and full restore before using real customer data or payments. Keep all backup timers disabled until the offsite repository has passed verification.
