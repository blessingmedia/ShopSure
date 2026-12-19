---
name: shopsure-identity-comms
description: "Maintain Better Auth sign-in, Resend notifications, signup OTP, and customer and staff password recovery."
---

# shopsure identity comms

Read root `AGENTS.md` and `docs/engineering-loop.md`. ShopSure's release and role contracts govern the work.

1. Trace route origin, workspace role, contact verification and committed outcomes through `identity.js`, `email-access.js`, `owner-mail.js` and the mobile or staff form.
2. Preserve generic request responses, scoped sender settings, expiry, resend cooldown and single-use codes. Keep credentials and codes out of evidence. Keep Google OAuth in approved Testing mode and Apple deferred.
3. Test wrong or expired codes, duplicate signup, old-password rejection, workspace denial, provider failure and session invalidation. Separately record synthetic mail transport and confirmed inbox delivery.
