---
name: shopsure-recommendation-ranking
description: "Build ShopSure discovery, privacy-aware first-party events, deterministic ranking, and later recommendation evaluation."
---

# shopsure recommendation ranking

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

1. Start from eligible published, available catalogue items. Use stable cold-start sorting and catalogue category diversity. Distinguish the discovery interface from the Shop grid and avoid claiming popularity without observed signals.
2. Before event collection agree on purpose, consent, retention and access. Record schema version and stable event ID, bound the payload, deduplicate retries and keep raw contact data, identity documents and collection codes out. Record impressions only after actual visibility.
3. Evaluate eligible coverage, category diversity, latency, and funnel events before personalized retrieval. Incorporate consented interactions and negative feedback. Do not fabricate behavior or promote unavailable inventory.
