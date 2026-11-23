# Staff dashboard live data checkpoint

**Date:** 2026-11-23 (Africa/Harare)

The deployed Operations and Control Pages bundles target the same Easypanel ShopSure API. The Operations bundle reads orders from `GET /api/orders`. The Staff invitations screen displayed a static message and the deployed source has no invitations endpoint. The API readiness endpoint returned 200. Anonymous probes of orders and audit returned 401; these probes did not verify a staff session.

Read-only DbGate queries verified `shopsure_db` on PostgreSQL 18.7, writable primary: 0 orders, 1 retailer, 1 pickup site, 0 administrator memberships, 1 superadmin membership and 3 audit events. `ss_next` is absent. Zero orders are consistent with the empty Operations overview. No demo commerce records were inserted. Real Operations admin sign-in needs an owner-approved admin account.

This candidate adds read-only retailer and pickup site directories for administrators and a role assignment summary for superadministrators. Existing order, audit, account and session endpoints stay in place. The directories return at most 100 records; the role summary reports grouped assignment counts. Unimplemented routes, including invitations and partner approvals, are excluded from live navigation until their workflows are backed by real data and permissions.

Staff workspace routing is aligned on both sides: admin, retailer and pickup operator use Operations; superadmin uses Control. The Better Auth tables and session configuration are unchanged. Coordinate the API and both Pages deployments so a client with the old workspace mapping is not left running against the new server mapping.

Verification: both Vite workspace builds passed. Four targeted Chromium Playwright cases passed against mocked API responses (workspace handoff and navigation in both variants). The API commerce integration suite passed on a fresh loopback PostgreSQL 18.7 database with synthetic data and a stubbed Paynow provider; it exercises Better Auth handoff, directory access, denial for pickup operators, and the superadmin-only assignment summary. No production changes were applied.

Deploy the API and both Pages bundles in a coordinated release. Verify both staff roles against their own workspace, compare directory and order results with database aggregates, and check that a pickup operator cannot open the administrator directories. No schema changes are needed for these panels. The checkout recovery candidate has a separate release gate. The previously recorded VPS-local Restic rehearsal does not establish a fresh independent recovery point, and the offsite repository has not been confirmed.

## Subsequent live role and sample catalogue work

The owner approved replacing the scoped pickup operator role with Operations admin on the existing Operations identity. The live transaction updated one membership and recorded one audit event. The Control identity remains superadmin. The follow-up role check found no scoped pickup operator assignments, so the pickup walkthrough still requires a separate provisioned identity.

`apps/api/demo/marketplace-catalogue.sql` adds a transactional, insert-only sample catalogue on the legacy schema. A fresh isolated PostgreSQL 18.7 test applied migrations 001–005 and ran the seed twice: 3 retailers, 2 pickup centres, 24 unpublished products, 72 variants, 1 seed audit event, and 0 orders. Editing one variant between executions preserved its new stock of 31. The seed never writes authentication or payment records. This is separate from the tested Phase 1 release commit and has not been applied to the live database.

## Pages release staging

Both previews are built from the web source at `4c1dde5d92a728eda50b1a00eb7b7c677eba35f6`, using the existing public Turnstile key, live API base URL and production workspace origins. Both preview pages and their JavaScript asset SHA-256 hashes were independently verified over HTTPS.

| Workspace | Verified preview | Prior production rollback deployment |
|---|---|---|
| Operations | https://224ffbc0.shopsure-operator.pages.dev | `f3287bdc-be9f-4254-8c40-02ea32649a58` (`94973ec`) |
| Control | https://f7f41e97.shopsure-control.pages.dev | `c46daeda-7ef1-4df2-bc71-760de0b27a5e` (`94973ec`) |

The public workspaces still serve the prior bundles. The live API returned 200 for readiness, 401 for unauthenticated orders, and 404 for the candidate retailer route. SSH rejected the local key and Easypanel/DbGate access was requested through the browser. Promoting either Pages preview before releasing its matching API would break parts of the staff workflow; the previews are staging evidence only. No authenticated production test or sample data write took place in this release attempt.

## Production release

Easypanel access was restored. The existing `shopsure/api` service built the verified `ops/staff-live-data-20261123` branch at `d4338073944d9031b06a237789b9be288eb6601a`, using the repository root and `apps/api/Dockerfile`. The API runtime and web source are unchanged from `4c1dde5`. The build log recorded manifest `sha256:a74ee7ae318b774273df5300e3b9d84365a1a29f8eabcc14710dc822387b951b`. The prior image source remains the rollback reference: `127.0.0.1:5001/shopsure-api:94973ec`.

After readiness returned 200 and the new protected API routes returned 401 with the expected credentialed CORS origin headers, both previously verified Pages bundles were promoted. The production Operations and Control hostname responses both served the expected JavaScript asset and passed SHA-256 comparison. Deployments: `5e69958e` (Operations), `b0657ea6` (Control). Both are labelled with web source `4c1dde5`.

DbGate confirmed the live database was the PostgreSQL 18.7 writable `shopsure_db` before running the exact transactional catalogue seed. Subsequent read-only checks confirmed 3 sample retailers, 2 sample pickup centres, 24 sample products, 72 sample variants, zero published sample products and one seed audit event. Database totals were 4 retailers, 3 pickup centres, 0 orders, 1 admin, 1 superadmin and 0 scoped pickup operators. No schema change or Paynow call was made. Authenticated dashboard sign-in and browser-to-database comparison remain to be verified.

A read-only check from the running API container used the application's actual configuration and pool. It returned `shopsure_db`, server version number `180007`, 4 retailers, 3 pickup centres and 0 orders, matching DbGate. Both dashboards' production bundles target this API.

## Authenticated production acceptance

The owner signed in on both production origins. Operations opened the Operations overview as `admin`; Control opened the Platform overview as `superadmin`. Both sessions survived a browser reload. Both authenticated API sessions read 4 retailers and 0 orders. Operations read 3 pickup centres and received 403 for the Control role summary. The superadmin received 200 on that summary, which reported one admin assignment and one superadmin assignment, and on audit, which returned 5 events at the time of the check. The existing sessions were left intact for live workflow verification.

## Sample retailer edit contract

`POST /api/admin/retailers/:id/name` accepts only `name` and `expectedName`. It is available in both staff workspaces to admin and superadmin, and only for the three catalogue seed retailer identifiers while they carry the Sample label. The server preserves the sample prefix. PostgreSQL serialises competing edits to the same row; a stale edit receives 409 and an identical retry adds no audit event. A committed change records `sample_retailer_renamed` with the authenticated actor and target. This code uses the existing schema.
