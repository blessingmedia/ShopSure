# ShopSure SPEC — Per-feature production specification template

> Duplicate per feature; this is a template, not implementation proof.

- **Feature / ID:**
- **Owner / approver:**
- **Status:** Proposed | Reviewed | Approved | Implemented | Tested | Deployed
- **Document updated:**
- **User/customer problem and quantified evidence:**
- **Scope:** MVP, out-of-scope, dependencies
- **Source register references and evidence confidence:**
- **User stories:** guest, returning, new, retailer, admin etc as applicable
- **Role-permission matrix:**
- **State diagrams and transitions:**
- **UX/navigation:** screens, information hierarchy, components, text, motion, accessibility, loading/empty/error/offline states
- **Domain invariants:** approval, prices, stock, tenant boundaries, no contact, fulfilment
- **Proposed entities and relationships:** keys, constraints, indexes, retention, migration
- **Request/response contracts:** JSON, versioning, auth, idempotency, errors, pagination
- **Business rule enforcement point:** client vs server vs RLS; explicit threat model
- **Observability:** event schemas, diagnostic logs, metrics and alerts
- **Nonfunctional:** latency targets to measure, scalability, availability, storage, data cost, battery and device support
- **Privacy and legal review:** consent, deletion, pseudonyms, photo rights, advertising disclosure
- **Progressive rollout:** feature flag, cohort, fallback, rollback, data backfill
- **Acceptance criteria:** numbered and testable positive/negative cases
- **Test plan:** unit, property-based, integration, auth/RLS, contract, device, performance, load, accessibility, security, privacy
- **Open assumptions / owner decisions:**
- **Go/no-go checklist:**

## Test matrix pattern

| ID | Condition | Expected UI | Expected server/data | Telemetry | Status |
|---|---|---|---|---|---|
| TEST-001 | ... | ... | ... | ... | Untested |
