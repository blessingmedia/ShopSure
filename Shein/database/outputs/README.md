# ShopSure PostgreSQL production architecture

**Status:** Proposed architecture, synthetic PostgreSQL 18.7 evidence and production no-go gates. **Owner / approver:** ShopSure engineering / owner, finance, security and operations. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** Architecture Kit, current source commit, prior release evidence and official references in the documents. **Dependencies:** Classified live SQL, encrypted offsite recovery, approved policies and integrated staging. **Open questions:** [Decision board](15-owner-decision-board.md).

| Deliverable | Scope |
|---|---|
| [00 Readiness](00-executive-risk-and-readiness.md) | Release blockers and highest risks |
| [01 Evidence](01-evidence-and-schema-inventory.md) | Kit inventory, 15-table baseline, source reconciliation and risks |
| [02 Requirements](02-domain-requirements-and-invariants.md), [03 ADRs](03-decisions-and-alternatives.md) | Journeys, invariants and design trade-offs |
| [04 ERDs](04-conceptual-logical-physical-ERD.md), [05 dictionary](05-schema-data-dictionary.md) | Conceptual, logical and physical model |
| [06 Security](06-security-and-role-matrix.md), [07 Integrity](07-orders-payments-inventory-proofs.md) | Scope, threat model, money, stock and custody |
| [08 Operations](08-100gb-capacity-observability-retention.md) | Capacity, performance, PII, logging and media |
| [09 SQL proposals](09-proposed-migrations/) | Read-only audit, ordered proposed DDL, bounded backfill and verification |
| [10 Verification](10-staging-test-suite/) | Synthetic fixtures, SQL concurrency, restore and plan, plus staging protocol |
| [11 Runbook](11-backup-restore-deployment-runbook.md), [12 Review](12-adversarial-review.md) | Recovery, change control and challenge findings |
| [13 Contracts](13-mobile-web-contract-and-demo-removal-map.md), [14 Traceability](14-acceptance-traceability-matrix.md) | Mobile/workspace migration and requirements |
| [15 Owner decisions](15-owner-decision-board.md), [16 Sequence](16-executive-next-five-slices.md) | Product/operations gates, risk-based rollout |

## Reproduce the evidence

The intake used PowerShell `Expand-Archive`, `Get-FileHash`, `git rev-parse HEAD`, `git log`, `git ls-files`, `rg` and `Get-Content` over the kit, repository and npm lock. Global Codex installation was `npx --yes skills add supabase/agent-skills --skill supabase-postgres-best-practices -a codex -g -y`. Live observation used `curl.exe -fsS --max-time 12` against the documented `/health/live` and `/health/ready` URLs. The installed dependency manifest reported Better Auth 1.7.26.

Synthetic verification used PostgreSQL 18.7 PGDG binaries unpacked in Ubuntu WSL, with package hashes compared to PGDG metadata. The runner invoked initdb, pg_ctl, createdb, psql, pg_dump and pg_restore on private local socket only. See [test commands and pending checks](10-staging-test-suite/README.md). The existing API integration test and Paynow provider flow are separate verification lanes. The PostgreSQL test dataset is synthetic.

Evidence states are tracked as supplied, in repository, prior deployment record, observed live HTTP and tested synthetic. The complete design remains proposed. No production DDL ran and there was no access to live SQL rows, credentials, role settings, storage metrics or offsite recovery. The proposals live outside the deployed migration directory.
