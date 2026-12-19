---
name: shopsure-mobile-release
description: "Build and validate ShopSure signed Android QA and production release candidates and preserve user state."
---

# shopsure mobile release

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

1. Start from the canonical commit and current installed baseline. Verify Expo configuration, application ID, version, ABI, callback/deep link, signer and backend. Use the existing workflow and capture archive and APK hashes.
2. Run typecheck, native lint, tests and screen checks. Exercise offline/retry, slow device behavior, theme, keyboard, contrast, large fonts and reduced motion. Keep browser preview and native acceptance separate.
3. With approval and the actual Samsung available, upgrade in place without deleting app data. Repeat discovery, signup, reset, listing, checkout and fulfilment using the matching isolated API.
