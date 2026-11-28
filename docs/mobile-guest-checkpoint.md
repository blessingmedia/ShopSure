# Checkpoint A — public guest shopping

Public catalogue and product detail are GET routes without identity checks; cart reads/writes require a customer identity. The catalogue does not provide category metadata, popularity, timestamps, wishlist or photo-search endpoints in this baseline. Discovery uses search keywords and in-stock picks, never a fabricated category assignment or trend ranking. Guest bag is read-only; adding an item requires sign-in. No second cart. Guest protected routes do not mount authenticated children or send account requests. Native session transport, staff access and checkout remain unchanged. Delivery town is a device preference, not a shipping quote or verified address. No backend files or dependencies changed.

Runtime verification pending on hosted CI; this is an incremental source checkpoint, not a certified release.
