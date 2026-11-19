# First five implementation slices

**Status:** Proposed sequence. **Owner / approver:** Engineering / ShopSure owner. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Baseline, risk register and migration plan. **Dependencies:** Scope and backup. **Open questions:** Owner gates.

| Slice | Value / risk / effort | Exit proof |
|---|---|---|
| 1. Live metadata and recovery | Highest unblocker; low application risk; medium operations effort | Classified inventory, effective permissions, backup manifest, offsite restore plus application/currency/stock checks |
| 2. Identity lane and roles | High security value; medium compatibility/verification burden | Scoped new grants in shadow, unchanged Better Auth plugin tables, two-scope and revocation proof on restored staging |
| 3. SKU, price and bounded inventory | High commerce value; medium-to-high data adjudication | Resolve legacy duplicates/provenance, approve pricing, validate 100+ import resumption, release and last-unit invariants |
| 4. Idempotent Paynow and audit accounting | Highest money risk; high integration evidence burden | Existing order/resume compatibility, actual merchant sandbox initiation/ambiguity, verified callback, late charge, refund and finance statement |
| 5. Parcel custody, returns and settlement | High operational impact; high device/permissions burden | Real Android checkout to properly scoped site release, failed scan and retries, return/refund and payout reconciliation |

Do the smallest end-to-end cohort per slice. Freeze any rollout with nonzero unexplained stock, ledger or custody differences, a tenant isolation failure, missing backup/WAL or unsupported client breakage. Resume after forward repair and owner review.
