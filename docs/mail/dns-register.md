# DNS and existing service register

Read-only baseline, 21 December 2026. The active ShopSure zone has two Worker routes, apex and www, both on shopsure-flagship. The account API listed no Worker custom domains. The apex has a priority-0 legacy mail-host MX, one legacy SPF record, and DMARC p=none. No production corporate Resend verification was established. The QA return-path hostname send.qa-mail.shopsure.co.zw publishes an Amazon SES feedback MX and SPF include. That proves DNS configuration only.

The existing CLI identity returned HTTP 403 for authoritative DNS, Email Routing and rulesets. Obtain the full restricted zone export and redirect/routing inventory before changes. Confirm the current production and QA endpoints against ../easypanel-map.md and ../staff-live-continuation.md. Inventory mailboxes and forwards at the legacy provider and identify all senders.

Do not combine Resend inbound MX and Cloudflare Email Routing at the apex. Record the exact generated Resend DKIM and return-path details from the ShopSure team. Do not publish a second SPF policy at the same hostname. Keep DMARC in monitoring until all legitimate sources pass received-header alignment checks.
