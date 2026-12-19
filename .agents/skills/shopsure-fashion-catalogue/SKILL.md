---
name: shopsure-fashion-catalogue
description: "Maintain retailer product variants and accurate product imagery, moderation, size guides and availability."
---

# shopsure fashion catalogue

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

1. Trace an edit from Studio through `pilot-catalogue.js` to Operations review and public catalogue. Use the actual retailer and approval policy, and keep unpublished or disputed listings private.
2. Require at least three distinct valid images at publication. Keep variant IDs stable, offer only real colours and sizes, validate stock, and use seller size measurements in the guide.
3. Test retaking an image after an upload timeout, minimum photo rules, cross-retailer denial, review revision conflicts and the customer detail screen after approval.
