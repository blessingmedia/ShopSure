# Operations browser evidence

Captured from the actual React application in Chrome via Playwright at normal browser scale. Records are fictional demo data. The before image was captured by serving the untouched original commit `732772b` in a temporary detached worktree, which was subsequently removed.

| View | Desktop | Mobile |
| --- | --- | --- |
| Original Admin portal | [Before](before-admin-portal.png) | — |
| Operations overview | [1440 × 900](overview-1440.png) | [390 × 844](overview-390.png), [320 × 720](overview-320.png) |
| Orders | [Desktop](orders-1440.png) | [Mobile](orders-390.png) |
| Retailer applications | [Desktop](retailers-1440.png) | [Mobile list](retailers-390.png) |
| Active review | [Desktop](partner-approvals-desktop.png) | [Full-screen detail](partner-approvals-mobile.png) |
| Shipments | [Desktop](shipments-1440.png) | [Mobile](shipments-390.png) |
| Pickup centres | [Desktop](centres-1440.png) | [Mobile](centres-390.png) |
| Invitations | [Desktop](invitations-1440.png) | [Mobile](invitations-390.png) |
| Support | [Desktop](support-1440.png) | [Mobile](support-390.png) |
| Reports | [Desktop](reports-1440.png) | [Mobile](reports-390.png) |
| Settings | [Desktop](settings-1440.png) | [Mobile](settings-390.png) |
| Shared storage | [Admin edit persisted to Collect records](shared-centre-storage.png) | — |

Additional Overview captures cover 360, 375, 412, 768, 1024, 1280 and 1920px widths. [Filtered CSV download](filtered-report.csv) is the real report file produced during the acceptance journey.

The reference images show more sample activity than the repository's initial fixture. Empty shipment/case/invitation lists and smaller dashboard totals in these captures reflect the actual initial shared state. Populated workflows are exercised separately in the acceptance tests.
