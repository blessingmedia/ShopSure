# ShopSure shadow expansion revision 2

Candidate only. Production DDL is blocked on private access, an encrypted current backup and a successful isolated restore, restored-source rehearsal, and approval of the exact production change set.

| Order | Artifact | Change |
|---|---|---|
| 1 | 011-foundation-shadow.sql | Creates the inert shadow. Retains the unique indexed nullable Better Auth text ID and defers the foreign key. |
| 2 | 021-commerce-shadow.sql | Removes the unused checkout quote unique key on (id, subject_id). The subject/retailer/currency and retailer/currency FK targets remain. |
| 3 | 031-payments-and-fulfilment-shadow.sql | Removes the explicit parcel index on (order_id, id). The FK-backed unique index covers that lookup. |
| 4 | 040-discovery-and-operations.sql | Adds dormant discovery and operations structures. |

Use the [ordered LF blob checksums](shadow-v2-sha256.txt). The previous pinned manifests, migration proposals and applied API files 001–005 retain their original identities. This external shadow series must never be recorded as API migrations 001–005. The API runner rejects unrecognized names. Record each confirmed COMMIT and artifact hash in the release evidence. Before any subsequent API migration adapter can adopt the already committed state, it must verify exact definitions and hashes.

## Why the identity foreign key is delayed

PostgreSQL 18.7 installs two internal referential-integrity triggers on the Better Auth parent even when the child is empty. Revision 2 leaves parent writes, deletes and ownership alone. The shadow owner no longer needs auth schema USAGE or column REFERENCES for expansion. The unique constraint still indexes the link and rejects duplicate non-NULL IDs. PostgreSQL can temporarily accept an orphan and will neither clear the link after an auth delete nor block a referenced ID update.

Keep shadow data and runtime access closed during expansion. Before a later identity writer rollout, gate changes on the [two-way reconciliation](03-identity-reconciliation.sql), preserve any historical subject IDs and dependent records, and explicitly reconcile orphaned and unprovisioned IDs. Never infer grants from IDs. A future subject adapter must require a live Better Auth session and active scoped grant, and recheck and lock that grant inside protected writes. An anti-join is a point-in-time check and cannot substitute for live authorization or reference enforcement.

For an independently approved FK release, rehearse parent/child locking and auth sign-in, session, delete and ID-update behavior on the restored source. Inventory both parent RI triggers as intentional. Reconcile historical orphans by verified provenance, fence identity-link writers and coordinate account lifecycle writes for the change window. Add the approved FK NOT VALID in a short transaction with bounded lock timeouts and confirmed REFERENCES privilege. PostgreSQL takes SHARE ROW EXCLUSIVE locks on both tables to add the FK. After installation, repeat reconciliation, then VALIDATE CONSTRAINT separately. PostgreSQL takes SHARE UPDATE EXCLUSIVE on the child and ROW SHARE on the parent for validation. Verify convalidated, both directions of reconciliation and deletion tests before activation. If ON DELETE SET NULL is retained, record detachment timestamp and audit evidence in the approved lifecycle operation, since the FK only clears the link. [PostgreSQL 18 ALTER TABLE](https://www.postgresql.org/docs/18/sql-altertable.html)

## Rehearsal evidence and release gates

On PostgreSQL 18.7, the [synthetic regression](test-shadow-foundation.sh) reproduces the former two-trigger increase in a rolled-back transaction. The corrected expansion preserves the exact legacy object catalog rows, schema-only dump and all five seeded ledger rows. It creates 71 empty tables and 184 indexes. No invalid indexes, unvalidated constraints, user shadow triggers or shadow routines appear. The synthetic inherited API reader retains both existing readiness queries and cannot access shadow tables. A deliberately added out-of-scope table ACL fails the [scope verifier](02-DbGate-shadow-scope.sql). In PostgreSQL, default domain USAGE is gated here by the closed schema. The test interrupts the commerce transaction, checks that only the verified foundation prefix survived, confirms disconnection released the advisory lock and resumes the remaining files.

The [existing synthetic suite](../outputs/10-staging-test-suite/run.sh) uses the revised expansion and separately exercises proposed privileged kernels in its disposable cluster. Synthetic fixtures and role replicas cannot demonstrate live recovery, effective live ACLs, or authenticated API compatibility.

For the production rehearsal, capture the starting and expected post-file catalogs and ACLs from the restored source. Exclude mutable statistics from DDL fingerprints and preserve names and definitions of automatically generated objects. Under a verified session-held advisory lock, compare each live prefix with the corresponding reviewed catalog and ACLs. Treat failed checks, a connection change or unknown COMMIT as a stop until a fresh locked session reconciles the full prefix. `legacy-catalog.sql` includes raw mutable catalog fields for exact isolated comparisons. Use the legacy metadata digest, schema-only dump and targeted ACL checks for live comparison while writes are active. Determine all actual owners and inherited or assumable runtime privileges before release.

Independent reviews identified activation work that remains gated. Refunds need a receipt-locked cumulative cap, verified payment ingestion needs a distinct restricted path, and site reassignment requires a decision on preserving historical issuance site while revoking challenges. Taxonomy writes need cycle prevention. The broad synthetic feed and index checks leave tenant-specific query selectivity and actual VPS monitoring thresholds to the restored-source rehearsal.
