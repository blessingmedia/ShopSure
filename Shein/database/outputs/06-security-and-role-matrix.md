# Identity, authorisation and threat model

**Status:** Proposed. **Owner / approver:** Security lead / engineering and owner. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** API identity/config, Better Auth and PostgreSQL docs. **Dependencies:** Runtime grants and adapter verification. **Open questions:** Staff MFA and privacy ownership.

| Principal | Read scope | Command scope |
|---|---|---|
| Guest | Eligible public catalogue DTO | Local bag and session handshake |
| Customer | Own account, cart, orders and support | Confirm quote, payment status, QR issuance, consent and returns |
| Retailer staff | Own SKUs, stock and redacted pack work | Draft imports, scoped stock request and pack |
| Retailer manager | Own retailer and approved payout summary | Draft changes, submit reviews and lower-privilege invites |
| Courier | Active assignment and necessary route hint | Accept/transfer custody and report exception |
| Pickup operator | Assigned site queue | Receive, bin and redeem on that site |
| Control | Redacted marketplace and exception queues | Retailer/catalogue review and logistics allocation |
| Support | Assigned case and relevant customer data | Cases, return coordination and refund request |
| Finance | Receipts, journal and settlement evidence | Reconcile, dual-control approve and post corrections |
| Admin / superadmin | Purposeful policy and operational projections | Pricing/policy or scoped grants via separate capability; sensitive changes require MFA and audit |

Use separate restricted login credentials for auth, commerce API, callback intake, verified poll evidence, payment posting, fulfilment, jobs and metadata operations. Own objects through NOLOGIN roles. Migration owner has narrowly version-reviewed REFERENCES on Better Auth ID. Only auth runtime has CRUD over plugin-required auth tables. Checkout may insert orders and operate reviewed lifecycle commands. Sealed-line writes are guarded in SQL. Proposal 055 grants the posting capability EXECUTE on two bounded routines owned by a minimal NOLOGIN role, with a fixed search path and no underlying direct writes or helper access for the caller. Before staging, implement callback-only evidence insertion via an execute-only entry point that fixes source; a shared evidence-table INSERT grant would let callback intake impersonate verified evidence. Audit grants are insert-only from trusted writers. Prove remaining roles, including fulfilment/checkout wrappers, with negative tests before release.

Verify Better Auth session server-side, resolve subject internally and join or lock authoritative grant in the business transaction. Role selection only narrows a valid scope. Clients have no SQL access. Never treat client headers or a freely settable PostgreSQL session value as verified identity. RLS deferred on self-hosted private SQL initially. If an interim Supabase bridge exists, separately verify issuer, audience, signature, expiry, subject mapping and policy with forced RLS, minimal JWT scope and bypass tests. Scope predicates always apply to detail, list, mutation, media and export.

Use private ingress, restrictive pg_hba, TLS with peer verification across networks, separate stored secrets, trusted proxy header allowlist, fixed search paths and timeouts. Better Auth 1.7.26 is present locally; compare plugin introspection and generated migration before any auth change. Verify Google and Apple linkage and staff MFA/recovery on isolated staging. Logout and revocation invalidate or bound effective sessions, while locked grants fence protected writes.

| Threat / severity | Control | Verification |
|---|---|---|
| Persona escalation or racing revocation / critical | Server grant and aggregate locking | App switch bypass, mid-command revoke, expired token |
| Cross-tenant/customer/site query / critical | Scoped SQL joins and safe DTO | Two buyers/retailers/sites, including counts and exports |
| Forged or replayed payment / critical | Signature, allowlisted polling, unique evidence and amount/account match | Sandbox wrong hash, mismatch and repeated delivery |
| QR reuse or misroute / high | Keyed digest, expiry, site/parcel binding, scoped staff, rate limiting | Concurrent redemption, rotated token and wrong site |
| PII exposure / high | Encrypted fields, signed private access, short-lived logs and holds | Object access, erasure and restore tests |
| Insider payout / critical | Two-person approval, retained references and statement proof | Same actor denied, uncertain payout stays fenced |
| Audit tampering / high | Insert-only trust boundary, independent checksummed export | Attempt update/delete and compare immutable archive |

[Better Auth database](https://better-auth.com/docs/concepts/database) · [PostgreSQL 18 row security](https://www.postgresql.org/docs/18/ddl-rowsecurity.html).
