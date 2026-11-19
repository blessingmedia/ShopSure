# Deploy the ShopSure demonstration

1. Check CI on the candidate revision. In Easypanel inspect the existing database's service label, PostgreSQL major version, database name, published ports and volume. The committed schema requires PostgreSQL 15 or later. Preserve the service, credentials and volume. Inspect existing schemas for collisions with shopsure, shopsure_auth and shopsure_migrations.
2. Install the host backup tooling from [ShopSure Ops](https://github.com/blessingmedia/shopsure-ops). For the demonstration the owner approved deferring offsite backups. Leave the timers disabled, preserve prior snapshots, and take a fresh encrypted local snapshot immediately before running live migrations. Verify it with `restic check --read-data` and record its ID and timestamp. Keep database access on the internal network. Offsite backup and full restore are required before accepting real customer data or payments.
3. Create /srv/shopsure/uploads as UID/GID 1000 with mode 0750. Use the existing Easypanel api App under shopsure. Build the verified image from the root npm lock directory with apps/api/Dockerfile. Stage the pinned release from [the service map](easypanel-map.md) through the VPS-loopback registry. The HTTPS primary domain is https://shopsure-api.54llhf.easypanel.host and routes to port 3000.
4. Set the runtime variables from apps/api/.env.example. Set BETTER_AUTH_URL to the exact API origin, use a generated high-entropy secret and set TRUSTED_ORIGINS to the exact operator and control URLs plus shopsure://. Set DATABASE_URL from the existing internal connection parameters. Inspect actual proxy addresses and configure AUTH_TRUSTED_PROXIES with exact IPs if reliable. Without those, rate limiting uses the direct socket peer and may group clients behind the proxy.
5. Run `node apps/api/src/migrate.js` once in the API image with runtime environment and database networking. Verify migration status and run it a second time to confirm idempotency. Deploy the runtime and check both health endpoints before exposing the demonstration.
6. With `AUTH_ALLOW_SIGNUP=false`, run `node apps/api/src/provision.js` with protected PROVISION_NAME, PROVISION_EMAIL, PROVISION_PASSWORD and PROVISION_ROLE input. Keep these variables out of the persistent runtime service. The role defaults to superadmin. Seed the demo only with the deliberate `SHOPSURE_DEMO_SEED=true` environment and `node apps/api/src/seed.js`. Seed retailer ID d0000000-0000-4000-8000-000000000001 and pickup site ID d0000000-0000-4000-8000-000000000005 are used with PROVISION_RETAILER_ID and PROVISION_PICKUP_SITE_ID respectively.
7. Leave Paynow disabled until the owner verifies that the integration is in provider test mode. Set PAYNOW_MODE=sandbox, PAYNOW_INTEGRATION_ID, PAYNOW_INTEGRATION_KEY and PAYNOW_TEST_EMAIL in Easypanel. Paynow test-mode approval requires the merchant account. Fulfill only from independently polled, signed statuses. An ambiguous initiation leaves stock reserved and requires operator reconciliation against the provider before correction.
8. Rebuild independently with VITE_SHOPSURE_WORKSPACE=operator or control and VITE_API_BASE_URL set to the exact API origin. Run `npm run build -w @shopsure/web -- --outDir dist-operator` or use dist-control. Deploy the corresponding build to its Pages project. Export the Expo demo with EXPO_PUBLIC_API_URL set. Check that sign-in, app restart, logout, auth denial and the sandbox flow all pass on target browsers and an Expo device.

### Staff sign-in verification

- Keep both staff hostnames on the same Managed Turnstile widget. Set its public key as `VITE_TURNSTILE_SITE_KEY` in both Pages production environments and in the build shell for direct uploads. Keep `TURNSTILE_SECRET_KEY` in the Easypanel API runtime environment.
- Both dashboards use `POST /api/auth/staff/sign-in/email`. Better Auth verifies the token, the dashboard hostname and the `staff-login` action before checking credentials. The Expo customer endpoint keeps its existing URL and only creates customer sessions.
- Release the paired API image and dashboard builds in the same deployment window. Verify both API health endpoints, then sign in, reload and sign out on each production hostname. Confirm that a sign-in without verification receives `400 MISSING_RESPONSE` and an invalid token receives `403 VERIFICATION_FAILED`.
- When changing staff domains, update the widget hostname allowlist and API trusted origins before publishing the new dashboard builds.

### Staff workspace routing

- Admins and superadmins land in Control. Retailers and pickup operators land in Operations. The default production origins are the two existing Pages hostnames. When changing them, set `STAFF_CONTROL_ORIGIN` and `STAFF_OPERATOR_ORIGIN` on the API, and the matching `VITE_STAFF_CONTROL_ORIGIN` and `VITE_STAFF_OPERATOR_ORIGIN` on both web builds.
- Deploy the API before the dashboard builds. If a user signs in at the other hostname, Better Auth hands off the session with a one-minute, hashed, single-use code bound to the destination and a browser-tab nonce. The browser clears the code from the address bar and the target receives its own secure, partitioned cookie.
- Check both directions from fresh browser sessions. Confirm that the intended dashboard loads after a single sign-in, that reloading keeps the session, and that signing out clears access. The server already provides orders, fulfillment and audit. The other prototype sections identify their pending API connections in the workspace.

### Staff settings and navigation

- Deploy the API before both Pages builds. Settings uses the signed-in staff account's profile and expiry from `GET /api/staff/account`. The account update only accepts a display name. `POST /api/staff/account/sign-out-others` expires the account's other sessions and keeps the current session active. These routes require the matching staff workspace origin and set private, no-store caching.
- On each dashboard, open an authenticated Orders or Audit deep link in a second tab. Switch tabs, follow an overview shortcut, and use Back. The login form should only appear after the session check confirms there is no session. Check that the profile edit persists after reload and that appearance is saved in that browser.
9. Review logs and measure CPU, memory, disk and health when idle and during a checkout and rollout. Enable Easypanel automatic deployment once the initial revision and end-to-end checks are green. Clean aged unused Docker build cache only with a bounded age filter. Never prune volumes.

## Protected owner setup on the VPS

- Generate a user API key with access to the shopsure project in Easypanel under Settings → Server → Users. Enter it with `sudoedit /etc/shopsure/easypanel-api-key` on the VPS. The file is owned by root with mode 600.
- Run `sudo rclone --config /etc/shopsure/rclone.conf config` and authorize the dedicated Google account for a Drive remote named gdrive. Ensure the file is root-owned and mode 600. Enter a strong Restic password with `sudoedit /etc/shopsure/restic-password` and keep a separate copy in the owner’s password manager.
- The VPS-local repository is separate from `rclone:gdrive:shopsure-prod-restic`. Verify the offsite repository before enabling the timers or accepting real customer data or payments.
- Demo credentials are stored in a root-only file at `/root/shopsure-deploy/demo-accounts.json`. Retrieve them in a private SSH session. Keep credential values out of chat, logs and source control.

## Stage the pinned image again

Easypanel pulls image sources, so it needs the loopback registry for a fresh pull. The service previously cloned the repository successfully through a read-only SSH deploy key. Easypanel selected Nixpacks for that build attempt. If using Git for a future release, set the Dockerfile builder explicitly after setting the source, and verify that runtime secrets are excluded from the build.

To restage the current image if the registry is absent, run these commands on the VPS with root privileges. They use the cached verified image and bind the registry only to loopback.

```bash
docker run --rm -d --name shopsure-release-registry --memory 256m --cpus 0.5 \
  --publish 127.0.0.1:5001:5000 registry:3
docker tag shopsure-api:94973ec 127.0.0.1:5001/shopsure-api:94973ec
docker push 127.0.0.1:5001/shopsure-api:94973ec
```

After pulling, compare the release digest with the service map. Review the live health endpoints and deployment logs before changing the primary route or shipping a client update.

## Generated hostname migration

- Provision the API, operator, control, and landing domains with TLS. Configure public link and metadata origins in the landing project.
- Set the API origin and exact trusted origins in Easypanel and update Paynow callback registration and any approved provider redirect URIs.
- Rebuild and deploy the two static dashboards with their new API origin and update EXPO_PUBLIC_API_URL in the Expo release environment.
- Recheck credentialed CORS, host-only cookie attributes, OAuth redirect URIs if enabled, session persistence and sandbox callbacks. Users may need to sign in again after a hostname change. Retain the previous routes until clients have moved.
