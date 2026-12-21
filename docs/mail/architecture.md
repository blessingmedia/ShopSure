# ShopSure Mail architecture

Qualification checkpoint, 21 December 2026. The target is Cloudflare Email Routing to a dedicated OpenInbox Worker, D1 mailbox data, private R2 attachments, and outbound Resend through a separate production credential. Corporate mail, app notifications, and QA mail retain independent sender identities and credentials.

Upstream is [sums001/OpenInbox](https://github.com/sums001/OpenInbox), MIT and beta. Tagged baseline [v1.0.0](https://github.com/sums001/OpenInbox/tree/380a9f8b6656379a07b35f416625ba726b96b597). Reviewed source snapshot [d17801d](https://github.com/sums001/OpenInbox/tree/d17801db0de3c1ddd17a932656f7947134048568) has later PWA and setup fixes. Neither has passed runtime acceptance. Preserve the MIT licence, pin the selected commit and lockfile, and apply small ShopSure branding patches after qualification.

The public aiDo reference served HTTPS and its apex uses Cloudflare Email Routing MX. The deployed source, settings and internal operating history were unavailable. No account bindings, keys or correspondence were accessed. OpenInbox source requires membership to read mail and a separate permission to send. Administrators can grant themselves membership with an audit entry. Private managerial mail requires tightly restricted and audited administrative access.

## Verified boundaries on 21 December

The flagship Worker writes shopper and retailer interest and contact and investor enquiries to its own D1 database. This flow does not create account identities, send notifications or depend on MX. The four form types each persisted one synthetic submission in a live read-back.

Keep the approved QA sender on qa-mail and do not infer production delivery from the verified updates domain. The QA service explicitly limits recipients. No corresponding production sender was visible in the EasyPanel api environment. Verify the actual app origin, signed build, provider event, arrival and code redemption before claiming production readiness.

The legacy cPanel family shares an origin with the apex A record, distinct from the API origin. Do not delete the apex A or infer server installation from DNS. The available EasyPanel applications and databases did not include cPanel. This inventory does not establish historical system package installation.
