# Security and recovery

In the reviewed source, inbound processing can continue after raw-object storage fails. The upstream README also documents attachment retention only for messages under 950 KB when running without R2. Require durable quarantine or an explicit rejection when required attachment data cannot be retained. Isolate and verify those paths before routing critical mail. Resend's adapter does not send a provider idempotency key. Prove ambiguous timeout reconciliation and stable per-message retry handling before auto-retrying.

Require individual MFA, scoped mailbox permissions, short revocable sessions, and audited admin grants. Verify cross-mailbox denials for messages, attachments, search and send operations. Keep HTML sanitised and sandboxed, block remote images by default and require authenticated attachment downloads. Verify bounce and failure visibility with synthetic mail. Store credentials and recovery material in the company vault and designate authorised custodians. On offboarding revoke sessions, MFA credentials, mailbox grants and scoped API keys, and review forwarding.

For recovery, take a consistent D1 snapshot and copy R2 objects using service identities with appropriate scopes. Encrypt the exports, save object counts and digests, and store them off the active account. Restore into a clean isolated D1/R2 pair with inbound routes and outbound delivery disabled. Compare counts, sample attachment digests and access grants, and record RPO/RTO. D1 Time Travel does not restore R2.

### Qualification branch changes

Treat the upstream observations above as the pre-patch baseline. The Sprint 02 patch now requires raw storage and adds a frozen outbox payload with a 23-hour retry window. See the focused component checks in acceptance-report.md. Confirm real attachment retrieval and reconcile provider outcomes in isolation before deploying.

For the sole management inbox, verify the owner in person or via a known independent channel, grant only that individual read/send access, enrol MFA and store one-time recovery codes in the owner’s password manager. Test private access from an unrelated staff account, record only the outcome, revoke the bootstrap session and check audit history. No shared password, recovery link or identity document belongs in this repository. Use a separate company recovery channel that remains available during mail outages. Provisioning is outstanding.
