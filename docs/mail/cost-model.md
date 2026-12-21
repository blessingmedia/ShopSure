# Engineering cost model

Public prices checked 21 December 2026. No incremental purchases were made. The actual ShopSure bill remains unverified. Recheck provider prices and invoices when making the investor brief.

| Total emails/month | Illustrative Resend USD/month |
| ---: | ---: |
| 1,000 | $0 Free within daily limit |
| 3,000 | $0 Free within daily limit |
| 10,000 | $20 Pro |
| 50,000 | $20 Pro |
| 100,000 | $90 Scale without overage |
| 150,000 | $135 Scale including 50,000 approved overage emails at $0.90 per thousand. Obtain a fixed allowance if overage is disabled |

Free allows 100/day and 3,000/month. Corporate, QA and application mail count together when on the same team. OpenInbox is MIT-licensed with no per-seat subscription. Add Cloudflare costs based on actual measured plan, storage and operation usage. Excludes tax, domain renewal and maintenance.

R2 Standard includes 10 GB-month with separate operation allowances. The standard storage rate rises from $0.015 to $0.0185 per GB-month on 1 January 2027 for new/restarted pay-as-you-go subscriptions and 15 March 2027 for existing ones. Verify the account billing status and payment method.

Target alert thresholds at 70%, 85% and 95% for email quotas, Worker requests and CPU headroom, D1 rows/storage, and R2 storage/operations. Monitor billing, delivery failures and bounces. During quota exhaustion preserve pending drafts, reconcile ambiguous outcomes via provider records, then resume in order. Disable automatic overages and provider switching.

Sources: [Resend pricing](https://resend.com/pricing), [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Email Routing limits](https://developers.cloudflare.com/email-service/platform/limits/).
