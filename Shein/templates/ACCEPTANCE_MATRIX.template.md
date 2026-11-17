# Traceability and acceptance matrix template

**Every row is a requirement. Tests cannot pass just because the agent omitted the feature.**

| Req ID | User story / surface | Data/API dependency | Security invariant | Telemetry | Test case | Release | Docs | Verified code evidence | Status |
|---|---|---|---|---|---|---|---|---|---|
| SS-DISC-001 | Home feed only eligible items | Catalog approval + inventory + fulfillment | No suspended/unapproved/undeliverable SKU | feed_eligibility_dropped | API and RLS eligibility test | P0 | feed spec | Unknown | Spec pending |
| SS-DISC-002 | Anonymous launch | non-personalized feed endpoint | No user history inferred | feed_page_loaded | Guest fresh install / no consent | P0 | feed spec | Unknown | Spec pending |
| SS-DISC-004 | Returning customer feed | user controlled preference profile | Respect opt-out | feed_page_loaded | Opt-out reset regression | P1 | feed spec | Unknown | Spec pending |
| SS-LOOK-001 | Browse lookbook | approved product associations | No unpublished SKU or stolen images | look_viewed | Multi-slot partial OOS | P1 | outfit spec | Unknown | Spec pending |
| SS-VIS-001 | Search by photo | private temporary upload + similar catalog lookup | Consent, retention, delete | image_search_started | Upload/delete/abuse/no results | P2 | image spec | Unknown | Spec pending |
| SS-COM-001 | Checkout correct amount | server-authoritative cart/order pricing | Client cannot choose amount | checkout_started / order_created | Tampered price + concurrent stock | P0 | commerce spec | Unknown | Spec pending |
| SS-SEC-001 | No seller-customer contact | API response field validation | All retailer direct contacts stripped | governance_audit | Response/email/deep link leak test | P0 | commerce spec | Unknown | Spec pending |

Status vocabulary: Not investigated / Proposed / Review needed / Approved / Implemented (path) / Tested (test evidence) / Production verified (real environment evidence) / Blocked. Do not leap states. Add owner, test evidence date, test environment and issue ID for real work.
