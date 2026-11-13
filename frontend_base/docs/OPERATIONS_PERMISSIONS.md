# Operations permissions

The workspace admits only the provisioned `admin-demo` profile with role `admin` and an active entry in the existing Admin registry. Customer, retailer, courier, pickup and Superadmin sessions are denied. Every Operations mutation rechecks the current demo session and registry before committing. This is a client/demo safeguard; server authorization is required in production.

| Capability | Admin scope / restriction |
| --- | --- |
| Search and read | Operational order references, fulfillment groups, retailer reviews, shipment progress, centres and cases. Customer contacts, collection secrets and raw identity data are omitted. |
| Retailer review | All mandatory checks plus mock document, identity and adult evidence before approval. Reasons required for rejection/information requests. Only the application customer's approved retailer scope is unlocked. |
| Product moderation | Submitted listings only. Shared catalog publication state and retailer notice updated. Rejection needs a reason. |
| Courier assignment | Pending, unverified pickups only; approved active organization, authorized active courier, supported origin and pickup capability. Reassignment requires a reason. No custody transition. |
| Centre/storage | Shared Collect layout; capacity, type compatibility and occupied-location protections retained. New centres start in SETUP. No automatic production activation. |
| Invitations | Courier staff for an approved organization, operators for an active centre, retailer staff for an approved retailer. No Admin or Superadmin provisioning. Pending/expired lifecycle only; no email/account activation claimed. |
| Cases | Assign to self, add internal notes, request information and update case state. Resolution needs a note and never releases a parcel or clears a physical custody block. |
| Reports | Operational datasets and filters only. CSV export is audited; no credential or private identity columns. |
| Settings | Display name, spacing, notification categories and delegated centre hours/configuration. No root roles, secrets, billing or security-policy changes. |

Operations events include actor ID, target, timestamp, action, result and relevant prior state/reason. SmartHandoff and Collect retain their own custody/storage events. Demo audit arrays are mutable and must not be represented as immutable evidence. Notes are internal; applicant notices contain the decision/reason, not the whole internal review history.
