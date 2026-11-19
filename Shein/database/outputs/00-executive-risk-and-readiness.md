# Executive risk and readiness

**Status:** No-go for production migration under this assignment. **Owner / approver:** Engineering and operations / ShopSure owner. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Repository, architecture kit, public health and isolated PostgreSQL evidence. **Dependencies:** Live catalog and recovery, policy and integrated staging. **Open questions:** [Owner decision board](15-owner-decision-board.md).

| Priority | What the evidence supports | Acceptance gate |
|---|---|---|
| Critical | Existing checkout locks stock correctly for the simple last-unit case, but a missing Paynow initiation result can strand stock. Evidence is tracked API source. | Durable attempt, atomic expiring reservations, late-money reconciliation, verified Paynow end-to-end |
| Critical | Existing order total and line amount have no explicit currency or full pricing components. Existing amounts are bounded integers. | Finance-approved currency provenance, immutable snapshots, reconciliation and no fabricated legacy currency |
| High | Single-role memberships and one shared auth/commerce SQL pool are tracked. Live effective privileges remain unknown. | Classified live catalog, separate credentials, API tenant-isolation and revocation tests |
| High | Prior docs cite a local encrypted restore and offsite deferral. Public health responded. | Current encrypted offsite restore, PITR drill, active monitoring and named operator |
| High | Several ZIP defects were corrected in tracked migrations, including nullable-size uniqueness, amount/quantity checks and auth provider identity uniqueness. | Independently compare live catalog, ledger checksums and image digest before any migration |
| High | SQL proposals exercised on synthetic PostgreSQL 18.7. Production checkout requires integrated API, actual provider, fulfilment, refund and settlement proof. | Restored staging report and separate owner authorisation per slice |

Advance in small compatible slices. Keep the existing application writer authoritative until the staged switch. A complete order leaves reconcilable stock, a verified charge in the right currency, one authorised parcel custody chain, and truthful return/refund and seller settlement evidence.
