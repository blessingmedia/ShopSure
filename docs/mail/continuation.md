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
