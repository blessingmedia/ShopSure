# Order, payment, inventory and custody integrity

**Status:** Proposed; selected SQL kernels executed locally. **Owner / approver:** Commerce and finance / owner. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Code, proposal 020/030/050, Paynow docs. **Dependencies:** API command implementation and provider sandbox. **Open questions:** Earning moment, return policy and expiry grace.

| Command | Transaction and proof obligation |
|---|---|
| Quote and checkout | Lock effective grant and cart, promotion if applicable, then create order and lock stock rows in (variant, location) order. Reprice by verified revisions, validate currency/merchant/destination, cart version and expiry. Record canonical request digest. Copy immutable snapshots, fully cover every line with holds, create attempt and initiation job in one commit. Retry returns existing order after checking digest. |
| Last unit and adjustments | Guarded UPDATE rechecks available quantity after locks. Each insert/update and movement is atomic. Count adjustments and transfers use same balance locks, ordered across locations. Authoritative available is on_hand − reserved − allocated. |
| Promotions | Lock promotion and count held plus used, then insert. Expiry can move existing use to released without taking promotion after an order lock. Capacity edits lock promotion first. |
| Expiry versus capture | Lock order, payment attempt where needed, then reservations and stock in canonical order. Check wall-clock deadline after lock. Confirm only against fully held quantities. After expiry or insufficient holds, post verified money to suspense, enqueue resolution and never reclaim stock from another buyer. |
| Initiate Paynow | Commit durable attempt, account, trace and job. Call externally with fenced lease. Timeout becomes unknown. Reconcile via verified locator, supported merchant trace or finance statement before repeat. Public trace recovery docs specifically describe Express Checkout, so standard initiation behaviour needs sandbox confirmation. |
| Callback and polling | Validate signed form and merchant account; bound and deduplicate inbox. Poll approved HTTPS locator without redirects or check reconciled statement. Verified observation must match attempt account/currency, merchant and provider reference, and exact minor amount. Callback alone cannot post. Responses need a verified single-currency account binding when currency is absent. |
| Receipt | Lock order and attempt, preserve one receipt per capture attempt and one applied per order. Book money and allocation in same transaction. Additional verified money, late capture or unknown capture enters reconciliation. Amount/ref/account mismatches preserve discrepancy evidence and prohibit allocation. |
| Pack and ship | Lock grant, order, parcels, then stock. Cap parcel line totals by ordered quantity and allocation totals by reservation quantity. Each parcel allocation has a single dispatch timestamp and keyed stock movement in that transaction. Each dispatch consumes equal allocated and on-hand quantities. The reservation becomes shipped only when all its units dispatch. |
| Custody and QR | Lock grant, parent order, parcel and challenge. Grant site must match. Store keyed digest for short-lived 128-bit random token, revoke previous under parcel lock. Commit custody event and mark challenge consumed atomically. Same request key/digest can retrieve prior result; a fresh command cannot redeem a consumed token. |
| Return/refund | Lock order and lines to cap requested/authorised returns by delivered quantity. Record disposition before controlled restock. Lock receipt to cap approved/unknown/confirmed refunds by captured value. Book external proof once, keep ambiguous commitment reserved and use reversals. |
| Settlement | Lock payable account and eligible orders in ID order. Fold net payable less existing promises, verify contributions sum and match currency. Approved batch sends outside lock. Unknown pays out only after external reconciliation. A verified failed transfer retries the same batch, with fresh signed approval if required. |
| Consent/grants/jobs | Allocate consent version under subject lock. Grant revoke locks same grant rows used by commands. Jobs claim bounded work with SKIP LOCKED, recheck lease token on acknowledgment and require downstream deduplication. |

Keep transactions short and external calls outside locks. Retry deadlock/serialization only with bounded jitter and idempotency. Timeouts signal unknown outcome until status lookup. Explain state changes with version, reason, actor and correlation.

**States and accounting equations**

- Order pending_payment → confirmed → closed, or pending_payment → expired/cancelled. Paid cancellation is a separate compensating workflow. Terminal orders can have unapplied receipts.
- Attempt queued → pending/unknown/terminal_no_funds, then received on verified funds. Terminal assumptions can be corrected by financial evidence while order/customer state stays safe.
- Stock held → allocated → shipped, or held → released. Cancellation before dispatch needs an authorised compensating allocation release. Return restock needs inspection evidence.
- Parcel packing → handed_to_courier → at_site or out_for_delivery → released; exceptions can requeue or enter returning → returned. Pickup state does not imply payment truth.
- Refund requested → approved → confirmed/unknown, or rejected before funds leave. Settlement proposed → approved → confirmed/unknown, or rejected with external evidence. Unknown cases are worker/finance queues.
- Order total = delivery + sum(quantity × (base + markup) − line discounts + tax). Store one currency per order. Record promo funding policy before activation. Pilot positive-line/positive-total rules exclude free order flows.
- A paired transfer stores equal debit and credit in one currency. Receipt debits provider clearing and credits customer funds liability or suspense. Earning debits customer funds and credits approved retailer payable, platform fees, delivery and taxes. Confirmation debits retailer payable and credits cash. Use immutable external clearing/fee and reversal records. Approve post-settlement refunds and retailer recovery separately.

[PostgreSQL 18 locking](https://www.postgresql.org/docs/18/explicit-locking.html) · [Paynow status updates](https://developers.paynow.co.zw/docs/paynow/status_update/) · [Paynow polling and trace](https://developers.paynow.co.zw/docs/paynow/polling_status/).
