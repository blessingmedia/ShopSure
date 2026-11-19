# Adversarial review and second-pass findings

**Status:** Design review and synthetic evidence. **Owner / approver:** Engineering / independent production reviewers. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Lines of authority in 01 and the SQL proposals. **Dependencies:** External review and restored staging. **Open questions:** Runtime privileges and finance rules.

Five discipline-specific passes were performed within this assignment. They are engineering lenses from a single author. Independent reviewer sign-off remains a release gate.

| Lens / finding | Severity and counterexample | Change and second-pass verification | Residual exposure |
|---|---|---|---|
| DBA QA-01 | Critical. Two transactions can see stock before either reserves it. Bulk reservation can deadlock if variant order differs. | Atomic guarded row update and canonical sort. Two psql connections raced for one unit, yielding exactly one success. | Integrated multi-line lock contention and held-stock expiry race still required. |
| DBA QA-02 | High. Sparse stock yields 10,001 SKU probes for 40 cards. | Documented plan and rerun with both dimension tables analysed. Use keyset plus candidate budget when needed. | Distribution, cold cache and concurrency on VPS unknown. |
| Payments QA-03 | Critical. One paid observation can be delivered concurrently; a paid event may arrive after expiry. | Parent lock plus unique receipt and paired transfer, record suspense and job without allocation. Concurrent receipt retry and late funds tested. | Sandbox loss of initiation response, provider ref/currency mismatch, partial and overpayment reconciliation pending. |
| Payments QA-04 | Critical. Two finance operators can over-refund or pay same payable twice. | Design receipt/account locking, caps, two actors and stable external reference. One unique order contribution. | Refund/settlement command implementation and race tests required. |
| Security QA-05 | Critical. Site operator can scan a different site or retry after revocation. A parcel row could otherwise appear releasable without a confirmed parent. | Grant and confirmed order locked before parcel. Cross-site, revoke, repeated key and new-key replay exercises. | Actual identity→API→SQL privilege proof and simultaneous scan test required. |
| Security QA-06 | High. Account deletion and case photos can expose or remove legally required records. | Detachable pseudonymous subjects, separate encrypted PII class and retention holds. | Better Auth deletion, court holds and object/version erasure pending staging. |
| Reliability QA-07 | Critical. Host loss loses live bind and local snapshot. Restore then retry can double-pay externally. | Encrypted offsite base/WAL and side-effect fencing runbook. Local logical dump/restore matched synthetic stock, receipt, ledger and custody. | Offsite/PITR, controlled restore and provider statement comparison require owners. |
| Mobile QA-08 | High. App process death loses request key. Variant removed while in cart. | Persist subject-bound key and read outcome after restart, confirm quote/cart generation and availability. | Android process-death and legacy/client compatibility tests pending. |
| Mobile QA-09 | High. Import dies on row 68 or exchanges photos between retailers. | Job/source row idempotency and tenant-consistent image FK, publish gated by approval. | Worker implementation plus crash/restart and concurrent import tests pending. |
| Reliability QA-10 | High. WAL archive backlog fills 100 GB, disabling payment writes. | Alerts, admission control and replay-based recovery; preserve durable reconciliation through outage. | Limited-volume load and replica/slot fault drill pending. |

Keep status at proposed until release evidence addresses each residual risk. PostgreSQL state vocabulary, foreign keys and tested kernels are different from complete production API invariants.
