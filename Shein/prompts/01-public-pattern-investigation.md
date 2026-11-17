# Prompt — Evidence-based marketplace feature investigation

Operate only in `production-research/`; read its AGENTS.md and DECISIONS.md. Inspect public descriptions and public-facing screens of SHEIN (one reference), alongside two other relevant fashion/marketplace apps or open-source projects. Respect site terms and rate limits, and avoid authenticated/private access, proprietary binary analysis, copied images/brand elements and unsupported architecture claims.

Create `outputs/01-pattern-evidence-matrix.md`. For each of these categories, study the customer problem, user-visible behaviour and measurable outcome: home feed before search; navigation/category layout; new arrivals; trending/bestsellers; predictive search; visual search; editorial outfits/shop-the-look; product details/variants; wishlist; fit/size guidance; merchandising/promotion; reviews/trust; checkout; order tracking/returns; seller quality; low-bandwidth UX.

For each row include: (1) competitor/pattern, (2) URL and retrieval date (3) observation/citation, (4) observed vs inferred vs proposed, (5) customer job, (6) ShopSure adaptation with original naming, interface and business rules, (7) privacy/security risk, (8) impact/effort confidence, (9) P0/P1/P2/P3, (10) explicit rejection reason where inappropriate. Differentiate reusable UX principles from protected assets/trade dress and private internals. Show *at least three options* for ShopSure-original feed organization and explain trade-offs rather than declaring an untested winner. Cross-check with actual current ShopSure navigation before suggesting changes.

End with an actionable 10-feature shortlist, evidence gaps, and user decisions. Never say you've inspected a screen without actually observing it. Do not implement.
