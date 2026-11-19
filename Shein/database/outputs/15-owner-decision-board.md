# Owner decision board

**Status:** Open proposals. **Owner / approver:** ShopSure owner with finance, operations, product and privacy. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Shein decisions, prior owner decision brief and new design. **Dependencies:** Live discovery and sandbox. **Open questions:** All decisions below.

| Order | Decision | Recommended default and impact |
|---|---|---|
| 1 | Named offsite operator, RPO/RTO and test budget | 15 min / 4 h initial target; prove isolated encrypted restore and access from clean host. Blocks migration. |
| 2 | Launch currencies, provider account mode, refund and reconciliation | USD pilot only after sandbox; consider distinct ZWG integration. Finance owns mismatches, paid-after-expiry and manual refund fallback. Blocks charge activation and backfill. |
| 3 | Q-06-01 markup and discount funding, D-06-01 order projection | Seal the server quote and order on approved expiration/rounding basis, with stored base/markup and split funding. No inferred historical policy. |
| 4 | Single/multiple retailer cart and partial fulfilment | Keep one retailer per checkout and multiple parcels only after packing tests. Approve split shipping/discount/refund rules before parent checkout. |
| 5 | D-06-03 credentials, support override and custody | One-time site-scoped QR with supervised recovery. Approve courier recipient proof, exceptions, evidence and device availability. |
| 6 | Q-06-04 returns, earning and settlements | Owner/finance set returns window and payable release moment, payout approval and tax treatment. Approve how losses after settlement are handled. |
| 7 | D-ARCH-03 access and privacy | Approve private server SQL, capability split and access review. Inventory active Supabase usage. Confirm Apple/Google provisioning, staff recovery/MFA and deletion. |
| 8 | Q-04-01 analytics/Lens, evidence and data retention | Privacy owner approves expiry, processor regions, purpose, holds and lawful retention before enabling real users and uploads. |
| 9 | ADR-11–14 mapping/search/cache/jobs | Server queues and database-first catalogue are proposals. Require workload evidence before dedicated services. |

Record owner, effective date, scope, accepted trade-off and reversal condition against each existing ADR. Prior approvals for a local demo do not grant approval for live money or migrations.
