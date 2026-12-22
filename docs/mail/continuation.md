# ShopSure mail and flagship handover

Updated 21 December 2026, Africa/Harare. Branch feat/mail-demo-qualification-20261221. Earlier notes in the register are historical.

## Live

- The four flagship interest and enquiry workflows are enabled and verified against D1. See deployment.md for access and rollback. Application account creation and credentials were untouched. Monitor the table directly while corporate delivery is unavailable.
- The owner directed removal of the single legacy MX after reporting no purchased mail package. See dns-register.md for the exact rollback values. No replacement MX or departmental routing is active. Do not advertise company inboxes yet. Keep QA and updates sending records unchanged.
- The API was live and ready. QA has a restricted sender. Production sender configuration is unconfirmed. The latest QA staff recovery checks produced no new email. Reconcile the intended test identity with the existing recipient policy, without widening it. Check actual Android and dashboard origins. Run new OTP, recovery, notification and redemption tests before pilot acceptance.

## Isolated work

- Dedicated empty D1 shopsure-mail-qa-db created. The pinned OpenInbox patch, brand overlay, test adjustments, QA build workflow and reproduction steps are under infra/mail and .github/workflows/mail-qualification.yml. See acceptance-report.md for the scoped test results. The webmail URL returned 404. No accounts, grants or credentials were created.
- The connected Cloudflare API identity lacked the company zone. Use the company Cloudflare account for deployment. Configure QA secrets through the vault and a protected synthetic fixture before testing. Prove private access, denial of unrelated mailbox access, recovery, attachment round trips, duplicate handling and backup restore. The QA package rejects external mail and disables public setup. Never promote it as production.
- R2 displays Activate R2. No subscription or overage was enabled. Resolve billing approval and private attachment storage before production. Confirm permissible corporate outbound provider and verified From domain. Keep Resend limited to permitted opt-in use. Provision exact departmental routes and private manager access only on the qualified instance. No unrestricted catch-all. Verify replies and SPF, DKIM and DMARC in real received headers.
- The private investor brief is an estimate using verified usage counters and public prices. Reconcile invoices, any business correspondence service and actual usage before presenting a confirmed recurring expense.

## Production update — 22 December 2026

OpenInbox is deployed at https://mail.shopsure.co.zw/ on the dedicated shopsure-mail Worker and shopsure-mail-db D1 database. The compiled release is pinned at 183518b9822e71a06884c358c1922d45f5429b4b alongside the source build command. The exact mail hostname has a Worker route. Alicia claimed the owner account. All 17 shared departmental inboxes are provisioned, with staff memberships and the five alias mappings still pending.

Cloudflare Email Routing is enabled. The apex SPF now includes Cloudflare's routing policy while retaining the existing mechanisms. The routing records otherwise remained in place. Resend shows shopsure.co.zw verified as a separate sending-only domain. Its DKIM and return-path records are distinct from the two existing app sending domains. A dedicated domain-scoped Sending access key must be entered in OpenInbox by the owner. Use shopsurezw@gmail.com for the approved corporate round-trip test. Keep the shared Resend plan quota in mind and use the staged webmail limits of 5 sends per day and 30 per month for the initial test. OTP configuration has not been changed.

### Owner overview follow-up

Alicia's fresh sign-in appears in the live OpenInbox audit log. Benedictus is provisioned and the owner reported his successful sign-in. Re-running the domain repair after the apex SPF merge cleared the stale setup result: OpenInbox now shows three Cloudflare MX records and Email Routing enabled and ready. This checks configuration. An external inbound message and a threaded reply are still required for delivery acceptance.

The verified corporate Resend domain is independent of the QA and app domains. The domain-scoped sending-only API key was connected successfully. OpenInbox's API adapter requires domain-read access to set provider domain status and blocks sending through a provider without that status. Resend SMTP supports the same scoped company-domain key on smtp.resend.com port 465 with TLS and the username resend. The secure form was prepared with initial caps of 5/day and 30/month. A company custodian must connect the password directly and test real delivery. Keep the existing OTP integration unchanged. The working webmail URL uses a Worker route, while the optional Overview item tracks the app's custom-domain provisioning action. R2 is optional and was left inactive.
