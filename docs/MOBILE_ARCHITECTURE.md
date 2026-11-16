# Mobile architecture

The tracked `frontend_base` application moved to `apps/web`; Git rename detection
preserves its history. Vite configuration, deployment behavior, public assets,
ReUI components, Operations, Control and existing tests remain. Old untracked
dependencies/runtime files are not source. Run installation at the repository root.

`packages/core` owns existing catalog, currency, discovery, commerce, inventory,
orders, SmartHandoff, courier, Collect credentials/storage and listing rules.
Web re-exports preserve established import paths. Browser persistence and media
URL resolution stay in `apps/web`. Both apps use the same visual-ranking rules;
native decodes images through Expo ImageManipulator and a small JPEG decoder.

Native routes include onboarding, five customer tabs, search, visual search,
product detail/gallery/zoom/size guide, wishlist, look, auth, checkout, confirmation,
tracking, notifications, preferences, Studio, listing editor, store settings,
Courier, Collect, developer accounts and administrative workspace launchers.
There is no WebView. Authorized Operations/Control open in the external browser.

Native UI uses React Native primitives, safe areas, keyboard avoidance, native
alerts/modals, Expo Image and native stack/tab navigation. Semantic light/dark
tokens reflect the existing ReUI palette; Studio retains blue actions. DOM
components stay on web. Official branding and actual product assets are bundled.
Picker images are copied to app documents before a listing is saved.

`createRepository` serializes versioned state changes through an injected
`getItem`/`setItem` adapter. Native supplies `expo-sqlite/kv-store`. Changes publish
only after persistence succeeds. Restart restores the snapshot without reseeding.
Reset is explicit and development-only. Incompatible data shows a recoverable error.
This is one-device persistence, not multi-device synchronization.

Customer checkout reserves inventory through existing SmartHandoff rules. Studio
confirms availability/readiness; explicit local dispatch assigns a courier.
Courier verifies the exact manifest, and the retailer separately acknowledges
physical handoff. Labeled demo hub receiver acknowledgments prepare movement.
Assigned Collect staff identify incoming credentials, inspect goods, assign a
configured available shelf, verify a distinct customer credential and PIN, then
confirm physical release. These steps update the same canonical order and parcel.

The approved retailer fixture owns Emerald Boutique. Use its items for the complete
cross-role acceptance journey. Other sellers remain browsable/purchasable; their
staff must be provisioned before their fulfillment journey can be exercised. The
Boutique fixture does not receive their permissions.

Local signup creates a unique Customer ID and stores a salted, iterated demo
password verifier, never the entered password. Use fictional contacts and demo-only
passwords. Google/Apple actions honestly explain unavailable integrations. Baskets,
wishlists and preferences are keyed by account; staff switching never adopts
another account's bag. A customer sign-in may adopt the guest bag after validation.
Client checks and demo fixtures are not production security.

React 18 remains local to the web workspace. Root/native React follows Expo's
required React 19 version. Vite deduplicates React against its own workspace.

Official references: [Router](https://docs.expo.dev/router/installation/),
[Expo Go](https://expo.dev/go), [SQLite](https://docs.expo.dev/versions/latest/sdk/sqlite/),
[Camera](https://docs.expo.dev/versions/latest/sdk/camera/),
[Picker](https://docs.expo.dev/versions/latest/sdk/imagepicker/),
[Image manipulation](https://docs.expo.dev/versions/latest/sdk/imagemanipulator/),
[Files](https://docs.expo.dev/versions/latest/sdk/filesystem/).
