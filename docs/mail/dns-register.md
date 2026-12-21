# DNS and existing service register

Read-only baseline, 21 December 2026. The active ShopSure zone has two Worker routes, apex and www, both on shopsure-flagship. The account API listed no Worker custom domains. The apex has a priority-0 legacy mail-host MX, one legacy SPF record, and DMARC p=none. No production corporate Resend verification was established. The QA return-path hostname send.qa-mail.shopsure.co.zw publishes an Amazon SES feedback MX and SPF include. That proves DNS configuration only.

The existing CLI identity returned HTTP 403 for authoritative DNS, Email Routing and rulesets. Obtain the full restricted zone export and redirect/routing inventory before changes. Confirm the current production and QA endpoints against ../easypanel-map.md and ../staff-live-continuation.md. Inventory mailboxes and forwards at the legacy provider and identify all senders.

Do not combine Resend inbound MX and Cloudflare Email Routing at the apex. Record the exact generated Resend DKIM and return-path details from the ShopSure team. Do not publish a second SPF policy at the same hostname. Keep DMARC in monitoring until all legitimate sources pass received-header alignment checks.

## Subsequent change, 21 December 2026

The owner reported that the registrar offered a paid mail package and did not list a mailbox. They explicitly directed removal of the legacy apex MX. The ShopSure browser displayed 35 records before the change. The BIND zone export triggered a confirmed download in the company browser. Keep the snapshot restricted and verify its contents locally before relying on a full restore.

Removed only the DNS-only MX at @, priority 0, mail server shopsure.co.zw, TTL Auto. No DNS records were added. A filtered dashboard read-back showed that row gone and the priority 10 send.qa-mail MX still present. To roll back this specific change, create that same @ MX with priority 0 and Auto TTL. Restoring it does not guarantee inbox service because the apex web record is proxied. Check for new receiving routes before any restoration.

Unchanged: apex and www, API, staff dashboard records, the QA feedback MX, rsend and send aliases, all TXT records, SPF, DKIM, DMARC, verification and nameservers. Legacy autoconfig, autodiscover, cpanel, cpcalendars, cpcontacts, webdisk, webmail, whm, mail and FTP references plus calendar, contacts and autodiscovery SRV records remain. Confirm dependencies before any additional removal. No cPanel provisioning was found in the available repository searches. The hosting vendor, original purchase and historical forwards remain unconfirmed.

No inbound MX replacement is active. Before new routing, verify exact recipient mappings, restore tests, private storage, authenticated access and real delivery. Reconcile the existing apex SPF policy with Cloudflare's generated settings instead of creating a second SPF record. Test each exact recipient. Keep catch-all off.
