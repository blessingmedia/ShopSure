# Proposed migration sequence

**Status:** Review proposals. **Owner / approver:** Database engineering / owner. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Repo migrations 001–005, catalog audit and target ADRs. **Dependencies:** Approved policies and verified restore. **Open questions:** Actual table sizes, legacy source classifications and production role names.

| File | Scope and locks | Compatibility and failure recovery |
|---|---|---|
| 000 | Read-only short catalog statements, optional ledger via explicit grant | Save redacted output. Audit auth metadata only and review effective role inheritance separately. |
| 010 | Shadow schema, identity, catalogue. New object self-locks plus a referenced auth key lock. | Existing API and Better Auth objects untouched. Abort on lock timeout; retry in next approved window. |
| 020 | Shadow price, cart, order and stock structures. Only new tables. | Legacy writes continue. No SKU or stock authoritativeness change. |
| 030 | Shadow provider, cash, custody and return structures. | Provider toggles remain disabled. Safe abort before new writes exist. |
| 040 | Shadow discovery, support and jobs. | Backfill only approved cohorts. Scope projections and job activation independently. |
| 050 | Proposal integrity triggers and invoker kernels. | Install in shadow before admitting data. API command support, exhaustive grants and full finance paths require separate reviewed implementation. |
| 055 | Privileged DBA bootstrap for dedicated payment posting capability. | Role creation is cluster-wide. Check role names and ownership, then rehearse grants and denial under intended login. No production runtime uses bootstrap privilege. |
| 060 | Bounded, rerunnable identity bridge. Inserts and FK checks, no auth writes. | Private cursor, pause/rewind and final anti-join. Ensure signup changes captured before switching. |
| 070 | Read-only reconciliation of stock, receipt and legacy order invariants. | Run on restored staging first. Investigate any discrepancy by provenance; do not patch historical amounts automatically. |
| 080 | Concurrent index example for a verified legacy customer order keyset query. | Standalone and monitored. Cancellation may leave invalid artifact. Inspect definition, validate, and use a separately reviewed repair if needed. |

Backfill merchants, sites, SKUs, verified price versions and opening stock only from reconciled mapping cohorts. Keep unattributable legacy payments/orders in historical legacy views until finance resolves currency and known basis. Backfill stock after resolving pending checkout debits and physical counts, then post a starting movement for each accepted balance. Carry forward existing identifiers where possible, save a mapping hash, and record any unresolved values without alternate defaults. New authority requires staged writer fencing and read replay. The [deployment runbook](../11-backup-restore-deployment-runbook.md) specifies validation, compatibility and approval.
