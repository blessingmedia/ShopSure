# Backend integration readiness

Native and web share business rules, not live data or sessions. Native SQLite
records are local to one device. There is no production synchronization service.

| Area | Working demo | Required backend integration |
| --- | --- | --- |
| Identity | Local signup/sign-in and account separation | Verified contact, secure sessions, recovery and lifecycle |
| Google / Apple | Honest unavailable-provider actions and adapter boundary | Platform registration, token exchange and server verification |
| Access | Existing seller/courier/centre scope checks | Server grants, invitations, revocation and scoped reads |
| Catalog | Photos, variants, stock, drafts and review submission | Media storage, moderation and publication API |
| Inventory | Available/on-hand/reserved rules | Atomic reservations, expiry and reconciliation |
| Orders | Variant validation, integer cents, persisted demo confirmation | Authoritative pricing, payments and idempotent order create |
| Shipping | Configured pilot distances at approximately $0.029/km | Verified routes, coverage, tariff and estimated dates |
| Logistics | Manifest verification and independent acknowledgments | Signed expiring credentials and trusted custody events |
| Collect | Configured shelves, distinct credentials, PIN and release checks | Atomic capacity, identity verification and single-use release |
| Notifications | Scoped persisted local events | Delivery service and push integration |
| Admin / Control | Responsive dashboards and native launchers | Secure browser sessions and supported authentication handoff |

Replace the local repository at its adapter boundary. Do not make whole client
snapshots authoritative. Server commands must identify operation, entity,
expected version and idempotency key; revalidate permissions, prices, stock,
storage and custody transitions on the server.

Local bcrypt password verifiers and collector PIN fixtures are not production identity
security. Do not migrate demo passwords or trust a device's stored role.
Production signup grants only Customer. Retailer approval and staff invitations
remain separate workflows. Do not pass privileged credentials in public URLs.

No frontend action claims real payment, OAuth, verified route availability,
multi-device synchronization or production QR verification. Visual search uses
local color/texture features, not semantic AI recognition.
