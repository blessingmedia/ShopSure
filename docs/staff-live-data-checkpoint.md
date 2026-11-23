# Staff dashboard live data checkpoint

**Date:** 2026-11-23 (Africa/Harare)

The deployed Operations and Control Pages bundles target the same Easypanel ShopSure API. The Operations bundle reads orders from `GET /api/orders`. The Staff invitations screen displayed a static message and the deployed source has no invitations endpoint. The API readiness endpoint returned 200. Anonymous probes of orders and audit returned 401; these probes did not verify a staff session.

Read-only DbGate queries verified `shopsure_db` on PostgreSQL 18.7, writable primary: 0 orders, 1 retailer, 1 pickup site, 0 administrator memberships, 1 superadmin membership and 3 audit events. `ss_next` is absent. Zero orders are consistent with the empty Operations overview. No demo commerce records were inserted. Real Operations admin sign-in needs an owner-approved admin account.

This candidate adds read-only retailer and pickup site directories for administrators and a role assignment summary for superadministrators. Existing order, audit, account and session endpoints stay in place. The directories return at most 100 records; the role summary reports grouped assignment counts. Unimplemented routes, including invitations and partner approvals, are excluded from live navigation until their workflows are backed by real data and permissions.

Staff workspace routing is aligned on both sides: admin, retailer and pickup operator use Operations; superadmin uses Control. The Better Auth tables and session configuration are unchanged. Coordinate the API and both Pages deployments so a client with the old workspace mapping is not left running against the new server mapping.

Verification: both Vite workspace builds passed. Four targeted Chromium Playwright cases passed against mocked API responses (workspace handoff and navigation in both variants). The API commerce integration suite passed on a fresh loopback PostgreSQL 18.7 database with synthetic data and a stubbed Paynow provider; it exercises Better Auth handoff, directory access, denial for pickup operators, and the superadmin-only assignment summary. No production changes were applied.

Deploy the API and both Pages bundles in a coordinated release. Verify both staff roles against their own workspace, compare directory and order results with database aggregates, and check that a pickup operator cannot open the administrator directories. No schema changes are needed for these panels. The checkout recovery candidate has a separate release gate. The previously recorded VPS-local Restic rehearsal does not establish a fresh independent recovery point, and the offsite repository has not been confirmed.
