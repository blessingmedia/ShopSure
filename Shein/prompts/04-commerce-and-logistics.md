# Prompt — Cross-workspace commerce, checkout, payouts and ShopSure fulfilment

First inspect actual app + backend and owner decisions. Create `outputs/06-commerce-journeys.md` with sequence diagrams, role matrix, state transitions and integration contracts for one legitimate product: retailer listing → ShopSure review/approval → discoverability → customer cart → order amount calculation (retailer base + admin markup + eligible fees) → Paynow sandbox payment initiation/status check → verified order → ShopSure pickup assignment → courier scan/photo/count → collection-centre verification → customer collection or delivery → refund/return/complaint.

The retailer-customer no-contact rule is absolute. Explicitly test info leakage in store profile, receipts, emails, QR payloads, metadata, social links, push notification, order comments, support flows and deep links. Propose secure alternatives such as masked ShopSure ticket messaging handled by ShopSure staff, not direct peer contact.

Specify idempotency keys, order/payment statuses, verified source for payment truth, duplicate callback replay handling, stock reservation/release timeouts, race conditions, cancellation compensation, journal/audit tables, refund states, postage/delivery eligibility, invoice/receipt records, superadmin configuration governance, RBAC and ownership rules, privacy retention, offline handover recovery, notification delivery failures and exception queue. Security tests must include wrong seller attempting fulfilment, forged payment success, reusing QR, modifying seller price, and concurrent buyers racing for last unit.

Use the selected technologies but never presume backend code is already complete. Include current gap assessment and P0 demo vs production quality gates. Do not implement.
