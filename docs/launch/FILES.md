# Changed paths to build 106

Reproduce with git diff --name-status f10b403b4909fd372fff5fe4ea2dae3945ee246a 036d5fdb05153599f9a62e972502847d8d2b961e. This comparison covers the 103–106 sprint including tests. A means added and M modified. It does not imply deployment. The diff from 036d5fdb to 5d77e394 is docs/staff-live-continuation.md only.

```text
M	apps/api/src/app.js
M	apps/api/src/commerce.js
M	apps/api/src/pilot-catalogue.js
A	apps/api/src/promotions.js
M	apps/api/src/trends-editor.js
M	apps/api/src/trends.js
M	apps/api/test/fresh-marketplace.integration.test.js
A	apps/api/test/promotions.integration.test.js
A	apps/api/test/promotions.test.js
A	apps/api/tools/pilot-promotions.sql
A	apps/mobile/app.config.js
M	apps/mobile/app/(tabs)/index.tsx
M	apps/mobile/app/(tabs)/profile.tsx
M	apps/mobile/app/index.tsx
A	apps/mobile/app/outfit/[id].tsx
M	apps/mobile/app/pilot-retailer.tsx
M	apps/mobile/app/pilot-studio.tsx
A	apps/mobile/app/welcome.tsx
A	apps/mobile/assets/first-welcome.webp
A	apps/mobile/assets/studio/create-outfit.webp
M	apps/mobile/eas.json
M	apps/mobile/src/appearance.tsx
A	apps/mobile/src/discovery-order.ts
A	apps/mobile/src/first-visit-state.ts
A	apps/mobile/src/first-visit.tsx
A	apps/mobile/src/first-welcome.tsx
M	apps/mobile/src/live-delivery.tsx
M	apps/mobile/src/live-email-access.tsx
M	apps/mobile/src/live-notifications.tsx
M	apps/mobile/src/live-retailer-application.tsx
M	apps/mobile/src/live-retailer-studio.tsx
M	apps/mobile/src/live-screens.tsx
M	apps/mobile/src/live-shop.tsx
M	apps/mobile/src/live-studio-outfits.tsx
M	apps/mobile/src/live-trends.tsx
A	apps/mobile/src/look-shopping.tsx
A	apps/mobile/src/shop-location.ts
A	apps/mobile/src/studio-look.ts
M	apps/mobile/src/studio-photo-picker.ts
A	apps/mobile/src/studio-promotions.tsx
M	apps/mobile/src/studio-session.ts
M	apps/mobile/src/studio-wizard.tsx
M	apps/mobile/src/trend-feed.ts
M	apps/mobile/src/trend-presentation.tsx
M	apps/mobile/src/ui.tsx
A	apps/mobile/src/workspace-mode.ts
A	apps/mobile/tests/discovery-order.test.tsx
A	apps/mobile/tests/first-visit.test.tsx
A	apps/mobile/tests/first-welcome.test.tsx
M	apps/mobile/tests/live-shop.test.tsx
A	apps/mobile/tests/store-profile.test.tsx
A	apps/mobile/tests/studio-look.test.tsx
A	apps/mobile/tests/studio-outfit-flow.test.tsx
A	apps/mobile/tests/studio-promotions.test.tsx
M	apps/mobile/tests/studio-session.test.tsx
```

For earlier Studio work run git diff --stat 75de6639 0ce98b68. For changes after this document run git log --oneline 5d77e394..HEAD then git diff --stat 5d77e394 HEAD. Check uncommitted changes separately in each worktree.
