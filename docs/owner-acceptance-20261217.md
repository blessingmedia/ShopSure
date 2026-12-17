# ShopSure | Owner decisions and release checks

17 December 2026 • DR-217 • Target Monday 21 December • Private Android QA

## Release rule

This supplements the original PRD, TRD and flows. Preserve prior behaviour unless a dated owner decision explicitly changes it. Each item below is a requirement awaiting proof on the same build. Record issue, owner decision, changed screens/API, test result, commit, APK hash, API origin, migration version, screenshots and rollback before marking passed. Never store credentials, real documents or OTPs here.

The engineering baseline is blessingmedia/ShopSure integration/pilot-recovery-20261214, observed at 3d66262f. Compare later QA 55 branches and device evidence before choosing the build. Keep feat/mobile-ui-refinement for presentation. Bring tested changes back through review. Preserve Investor V2 and all unique work. No automatic promotion to main.

## 01  Company email and access

Purchase shopsure.co.zw first. Use the planned separate Cloudflare account. Verify nameservers, configure a monitored support inbox and dedicated sending subdomain, publish provider DKIM and return-path SPF, check DMARC alignment and preserve inbound MX. Use a scoped server secret and separate QA allowlist. Check delivery, bounce, throttling, retry and duplicate suppression with controlled addresses. Never mark provider acceptance as inbox delivery.

Guest browses, saves a Bag, signs up with first name, surname, email (test Gmail), residential address and phone. Two meeting versions conflict on mandatory national ID/passport number and photo. Preserve the expanded version for review. Do not collect real identity data until necessity, lawful processing, consent, access, deletion, retention, cross-border transfers and manual fallback have been reviewed. Use synthetic QA fixtures only.

Next screen screens the face for customer and retailer. Then enter six digits from email. Bind each code to email, purpose and challenge. Expire, limit attempts, throttle resend, invalidate the old code and consume once. Verify expired, replayed and incorrect codes fail, including after app restart. Preserve Bag after verification. Keep Google OAuth in Testing and defer Apple sign-in.

Customer, Operations and Control each need Forgot Password. Return a neutral response, use a scoped single-use reset, revoke old sessions and test wrong-role links. Control configures off, 30 days or two calendar months. Owner requested supervisors change now and every 30 days. Confirm supervisor role mapping before enforcing. Expired accounts can reach password change and sign-out only.

## 02  Retailer Studio and moderation

Autofill existing verified details, allow corrections with reverification, capture missing documents privately and show submission status. Copy: “Application received. We’ll email you an update within 24–48 hours. Check your inbox and spam folder.” Show pending after restart. Operations reviews, requests corrections, approves or rejects. Send one company email per transition. Only approved retailers may publish.

Require three distinct accurate views, description, colours, sizes, stock, price and linked size guide where applicable. Default Enhance Product Background on. Preview original and result, allow revert and retry. Reject changed colours, missing straps, damaged lace, altered logos or fabricated details. Preserve originals. Show upload status and inbox reminder.

New direction replaces blanket manual review with automatic publication for eligible products. Keep a manual-review switch pending rollout. Operations creates, edits, unpublishes, removes and restores with reason and audit. Removed items vanish from search and cannot be checked out. Keep historical order snapshots. Confirm both dashboards and app agree after refresh.

## 03  Shopping, Premium and fulfilment

Preserve fashion-first Home, hot deals in Discover your style, categories, wishlist, Shop with a Look, image gallery, size-guide drawer with text and image, Add to Bag changing to outlined View Bag, and accessible light/dark layouts. Increase launcher artwork within Android adaptive icon safe bounds. Check Samsung home screen and splash.

Replace unrestricted guest image search with Premium entitlement. Free customers retain ordinary search, browsing and checkout. Explain the lock before camera/gallery upload. Test API denial, active Premium, expiry, cancellation and restore. Hide upgrade icon while active. Use QA grants only. No paid subscription until pricing and billing are approved.

Delivery today with GPS is a demo target. Request permission in context, allow manual address, confirm pin and recipient, keep self as default and alternate recipient per order. Offer collection. Server quotes distance, fees, currency and delivery window. Operations controls zones, base fee, per-km rate, minimum and overrides with audit. Prior $0.029/km is an example. Require reconfirmation on price change. Premium priority depends on capacity. Test denial, no route and unavailable priority.

Staff invite deliverer and collection-centre accounts with scoped single-use links. Save synthetic credentials in a password manager. Verify wrong-centre and wrong-driver denial, assigned route, handover, one-use collection QR, duplicate prevention and customer order history. No direct customer–retailer contact. Keep real payments disabled.

## 04  Landing page and staff boundaries

Landing page explains guest access, customer registration, Premium eligibility, retailer onboarding, collection and delivery, support and privacy. Validate responsive navigation, download destination and company links. Never advertise an unverified launch, guaranteed delivery or published store listing. Keep staff sign-in separate.

Operations owns daily review, catalogue and fulfilment. Control governs permissions, policy, audit, rate oversight and service health. Check role denials via API, session isolation, empty/error/retry states, conflict handling and shared writes. Confirm authentic dated RBZ USD/ZiG rates and honest unavailable states. Protect identity data from logs and analytics.

## 05  Demonstration order

Friday 18 Dec: establish sender readiness, recovery and role tests. Saturday 19 Dec: retailer application to publication to moderation, Premium and shipping. Sunday 20 Dec: rehearse fresh install and signed in-place upgrade, negative tests and restore. Monday 21 Dec: deliver only verified scope with missing gates named. If DNS is pending, label email capture as simulation.

Use com.shopsure.pilotci, matching signer and increasing version. Record customer → retailer → Operations → customer order → deliverer or centre → customer receipt → Control audit on the same isolated backend. Never use a production account to fill a QA gap.

https://linear.app/docbennyt/issue/DR-217

https://github.com/blessingmedia/ShopSure/tree/integration/pilot-recovery-20261214