# Deployment register

| Component | Proposed | Status |
| --- | --- | --- |
| Webmail | https://mail.shopsure.co.zw | HTTP 404 |
| Worker | shopsure-mail | Pending |
| D1 | shopsure-mail-db, binding DB | Pending |
| R2 | shopsure-mail-attachments | Pending, check R2 subscription |
| OpenInbox version | v1.0.0, 380a9f8b6656379a07b35f416625ba726b96b597 | Review baseline |

1. Use a dedicated version-controlled deployment project, an isolated synthetic test environment and separately scoped secrets. Record the approved SHA, lockfile, Worker version, D1/R2 IDs and environment variable names before promotion.
2. Protect setup and admin pages with identity access, require individual MFA and enable HTTP noindex. Preserve the MIT attribution. Keep all production mail bindings and private data outside the flagship website.
3. Disable automatic apex configuration and catch-all. Verify Resend sending records in the provider dashboard, preserve legacy senders, and create exact recipient routes only after isolated acceptance and legacy MX migration planning.
4. If cutover fails, restore only changed DNS and routes from the restricted snapshot and restore the previous Worker version independently. Keep the legacy service available through DNS propagation, preserve messages accepted by both systems, and reconcile pending sends against provider events.
5. Publish approved website contacts after actual external receipt and reply verification. Keep the managerial mailbox out of public navigation and retain closed public registration.

## Flagship interest capture, 21 December 2026

This is independent of corporate mail. The previous flagship Worker version prefix was e241f5e7. Its existing POST /api/interest validates origin, JSON, consent, rate and field sizes. Its campaign-only REGISTRATION flag controls interest submissions, not ShopSure user creation. Keep the deployed assets, limiter, indexing and both routes intact.

The account now has a dedicated D1 database named shopsure-flagship-interests. The schema is in infra/flagship/interests.sql. Bind it to shopsure-flagship as DB and preserve REGISTRATION=open in future Wrangler deploys. Obtain the database ID in the company dashboard. Never bind this table to an unauthorised preview or to the application account store.

Authorised staff can review the interests table in Cloudflare D1 Studio. Filter status=new, sort created_at descending and handle contact and investor requests separately from the customer and retailer waitlists. Mark reviewed or closed only after handling. Keep access restricted, honour withdrawal requests and do not export personal data into Git. The handler stores requests only. It does not send notifications, enrol users or subscribe enquirers to marketing.

For rollback set the flagship variable REGISTRATION to closed, verify /api/registration-status and preserve the database. The earlier deployment can be restored independently. Do not delete submitted records or edit API settings during site rollback.
