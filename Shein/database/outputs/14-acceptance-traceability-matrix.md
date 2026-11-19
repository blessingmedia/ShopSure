# Acceptance and traceability

**Status:** Proposed design and synthetic evidence. **Owner / approver:** QA / owners and engineering. **Updated:** 2026-11-19 Africa/Harare.
**Sources:** [Research matrix](../../outputs/10-acceptance-matrix.md), repository and SQL lab. **Dependencies:** API and restored staging. **Open questions:** Decision board.

| Failure | Constraint or command | Scope | Evidence |
|---|---|---|---|
| Two buyers claim last unit | Conditional stock reserve and movement | Trusted checkout with owner scoped cart | Synthetic two connections passed |
| Replay or implementation misreads callback | One receipt and applied order path, trusted poll evidence | Payment worker | Synthetic concurrent receipts and callback-only denial |
| Payment arrives after expiry | Suspense and durable exception | Payment and finance | Synthetic unapplied receipt after expiry |
| Two or wrong-site redeems | Scoped grant, parcel lock and unique challenge consumption | Pickup operator | Synthetic serial replay and wrong-site denial, two-scanner race pending |
| Loss of database files | Offsite base + WAL, restore, reconcile | Ops and finance | Local logical restore passed; offsite and PITR unverified |
| Account crosses scopes | Server validation and independent DB lanes | Auth and API | Default database deny and site checks synthetic; API pending |

## Research requirement crosswalk

Each research requirement keeps its original proposed status. Mapping identifies the owning database capability, access rule and failure test. Exact journeys, analytics event names and external acceptance tests remain in the linked source matrix. Synthetic evidence above does not satisfy downstream provider, device or application acceptance criteria.

| Research ID | Problem / requirement | Proposed data/API lane | Authorisation | Failure verification | Status |
|---|---|---|---|---|---|
| SS-DISC-001 | Guest launch returns eligible feed | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-002 | Eligibility is hard-filtered | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-003 | No duplicate product in session | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-004 | Stable pagination | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-005 | Cold start non-empty | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-006 | Interests optional and reversible | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-007 | Personalisation pause | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-008 | Reason chips explained | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-009 | Retailer diversity | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-010 | Category diversity | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-011 | New-retailer exposure | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-012 | Offline honesty | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-013 | Actionable empty state | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-014 | Data-saver mode | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-015 | Hide feedback | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-016 | Impression honesty | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-017 | No suspended retailer leakage | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-018 | Price shown = price charged | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-019 | Accessibility of cards | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-DISC-020 | Degraded dependency behaviour | products / variants / stock | public eligibility and scoped maintenance | feed eligibility, sparse-page and revoked retailer tests | Proposed |
| SS-LOOK-001 | Browse published looks | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-002 | No unapproved product in look | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-003 | Hotspots align to cover | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-004 | Variant selection per slot | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-005 | Add one item | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-006 | Add all available | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-007 | Live server total | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-008 | Unavailable explained | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-009 | Not a bundle | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-010 | Cover rights recorded | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-011 | Separation of duties | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-012 | Expiry | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-013 | Explicit substitution | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-014 | One anchor | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-015 | Cross-retailer disclosure | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-016 | Accessible item list | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-017 | Offline look | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-018 | Report a look | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-019 | Look analytics | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-020 | Auto-withdrawal | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-021 | Complement anchor required | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-022 | Slot coverage | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-023 | Only eligible complements | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-024 | Size-aware outfits | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-025 | Colour reason real | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-026 | Occasion/formality | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-027 | Price band | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-028 | Diversity | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-029 | No sensitive inference | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-030 | Deterministic outfits | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-031 | Honest empty state | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-032 | Server-authoritative total | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-033 | Cross-retailer clarity | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-LOOK-034 | Complement performance | outfits / outfit_items | owner or approved-public DTO | private look, stale SKU, concurrent save | Proposed |
| SS-VIS-001 | Lens opt-in consent | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-002 | Decline leaves shopping intact | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-003 | No photo leaves device by default | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-004 | Strip EXIF | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-005 | Size/type bounds | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-006 | Retention enforced | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-007 | Immediate deletion | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-008 | Eligible results only | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-009 | No exact-match claim | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-010 | Honest no-match | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-011 | Face-dominant not matched | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-012 | Refinable results | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-013 | Normal product interaction | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-014 | Offline/failure states | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-015 | Accessible without camera | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-016 | Report bad match | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-017 | Data cost bounded | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-VIS-018 | Withdrawal purges | lens_requests / assets / lens_matches | consenting subject only | photo/consent expiry and source-object denial | Proposed |
| SS-COM-001 | Server-computed amount | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-002 | Client cannot choose amount | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-003 | Price change disclosed | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-004 | Atomic reservation | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-005 | Reservation expires | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-006 | Idempotent order creation | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-007 | One status authority | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-008 | Partial availability explicit | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-009 | Cancellation compensates | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-010 | Accurate immutable receipt | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-011 | Complete audit | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-012 | Notifications never block | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-013 | Offline scan never consumes | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-014 | Delivery eligibility checked | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-015 | Refund ≤ capture | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-016 | Custody single-use | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-017 | Exception queue actionable | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-018 | Retailer sees own group | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-019 | No PII to retailers | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-COM-020 | Order history survives reinstall | carts / orders / parcels / returns | own buyer, seller or scoped custody | checkout retry, parcel status and returned units | Proposed |
| SS-PAY-001 | Server-verified payment | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-002 | Callback replay safe | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-003 | Callback authenticity | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-004 | Amount mismatch caught | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-005 | Pending honest | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-006 | No duplicate initiation | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-007 | Expiry enforced | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-008 | Refund verified | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-009 | Currency/minor units | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-010 | No card data stored | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-011 | Sandbox/prod separated | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-012 | Reconciliation report | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-013 | Failure recoverable | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-014 | Customer sees true state | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-PAY-015 | Refund states visible | payment_attempts / receipts / journal / refunds | payment worker and dual-control finance | sandbox mismatch, replay and reconciliation | Proposed |
| SS-SEC-001 | No retailer contact to customer | subjects / role_grants / audit_events | verified identity, exact capability and scope | cross-tenant, revocation and credentials | Proposed |
| SS-SEC-002 | No customer contact to retailer | subjects / role_grants / audit_events | verified identity, exact capability and scope | cross-tenant, revocation and credentials | Proposed |
| SS-SEC-003 | Free-text contact blocked | subjects / role_grants / audit_events | verified identity, exact capability and scope | cross-tenant, revocation and credentials | Proposed |
| SS-SEC-004 | Minimal QR payload | subjects / role_grants / audit_events | verified identity, exact capability and scope | cross-tenant, revocation and credentials | Proposed |
| SS-SEC-005 | Deep links cannot embed contact | subjects / role_grants / audit_events | verified identity, exact capability and scope | cross-tenant, revocation and credentials | Proposed |
| SS-SEC-006 | Support ShopSure-mediated | subjects / role_grants / audit_events | verified identity, exact capability and scope | cross-tenant, revocation and credentials | Proposed |
| SS-SEC-007 | Cross-tenant reads fail | subjects / role_grants / audit_events | verified identity, exact capability and scope | cross-tenant, revocation and credentials | Proposed |
| SS-SEC-008 | PII access audited | subjects / role_grants / audit_events | verified identity, exact capability and scope | cross-tenant, revocation and credentials | Proposed |
| SS-SEC-009 | Credentials not derivable | subjects / role_grants / audit_events | verified identity, exact capability and scope | cross-tenant, revocation and credentials | Proposed |
| SS-SEC-010 | Credential brute force limited | subjects / role_grants / audit_events | verified identity, exact capability and scope | cross-tenant, revocation and credentials | Proposed |
| SS-AN-001 | Event envelope complete | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-002 | Client vs server distinguishable | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-003 | Money facts server-only | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-004 | Impression meaningful/deduped | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-005 | Cart requested vs succeeded | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-006 | Payment truth authoritative | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-007 | No prohibited property | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-008 | Consent gates collection | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-009 | Stitching consented/reversible | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-010 | Events idempotent | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-011 | Version/channel/correlation | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-012 | Order ids pseudonymised | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-013 | Funnels reproducible | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-014 | Guardrail dashboards | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-015 | Alerts owned/actionable | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-016 | Stratified experiments | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-017 | Thresholds labelled proposed | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-018 | Retention enforced | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-019 | GlitchTip scrubs routes | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
| SS-AN-020 | No engagement theatre | consent_events / preferences + external telemetry | consent and safe coarse events | opt-out, PII redaction and event replay | Proposed |
