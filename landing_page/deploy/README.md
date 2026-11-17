# ShopSure VPS deployment

The public Vite site remains at `/`. The deployment build also places the
existing Operations and Control Vite app under `dist/workspace-assets`, so one
static root can serve the public landing page and both workspace routes.

## Build the deployment directory

From the repository root, install both dependency sets, then build:

```powershell
npm ci
cd landing_page
pnpm install --frozen-lockfile
pnpm run build:deployment
```

The result is `landing_page/dist`:

- `/` and the public information pages come from the landing-page build.
- `/operations` and `/control` load the existing workspace app and preserve
  their nested client-side routes.
- `/workspace-assets/` contains the workspace JavaScript, styles and images.
- `/commerce-admin` and `/api/` are reverse-proxied to the auth/API service.

The native Expo app remains in `apps/mobile`; it is not a web page or part of
this static deployment. Distribute it through its intended Android/iOS
channels.

## Authentication is an integration prerequisite

This repository does not yet contain a production identity or API service. The
Nginx example intentionally routes `/commerce-admin` and `/api/` to a backend
that you provide. It expects that backend to implement
`GET /api/internal/workspace-access?workspace=...` for the Nginx `auth_request`
checks, returning 2xx only when the session and trusted database records grant
the requested scope, 401 when no valid session exists, and 403 when the scope
is missing. `workspace=any-admin` protects workspace assets. Adjust these
internal paths to match your auth service if needed.

Authentication must use verified server-side records; email is only an account
identifier and must never select a role. Keep Better Auth endpoints under
`/api/auth/` if that matches your backend setup. The API itself must authorize
every protected operation; a frontend route or Nginx check is not a substitute
for API authorization.

The `/commerce-admin` service should send an authenticated account to
`/operations` or `/control` only after resolving its effective grants from
trusted records. Do not infer the destination from the email address, and do
not fall back to a privileged role when records are missing.

The existing workspace frontend still uses its local demo session/data model.
The deployment bundle does not connect it to Better Auth or a production API.
Do not treat the dashboards as production-ready until that integration is
completed and tested. With the auth service absent, protected routes fail
closed rather than exposing the workspace.

Set `src/site-config.json` → `publicOrigin` to the same verified HTTPS hostname.
Copy `nginx.conf.example` into the VPS Nginx configuration, replace
`YOUR_SHOPSURE_DOMAIN` and the certificate paths with that hostname and its TLS
certificate, and set the static root to the actual deployment location. The
backend is expected on loopback port 3000 by default; change the upstream if
yours differs. Keep PostgreSQL, Supabase Studio and other infrastructure
consoles private; do not add public proxy locations for them.
