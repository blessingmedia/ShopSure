# Mail acceptance report

21 December 2026. Qualification not complete. ShopSure production zone and routes were verified read-only. Flagship returned HTTPS 200 and registration reported closed. The aiDo webmail reference returned HTTPS 200. ShopSure Mail returned 404. No real messages, provisioning or provider writes were performed.

| Test group | Evidence required |
| --- | --- |
| Browser and security | Desktop and mobile login, MFA, recovery and revocation, PWA, protected administration, blocked unsigned access |
| Delivery | Real receipt of unique synthetic fixtures across 17 departments, private managerial inbox and five aliases, then replies in both directions using approved Gmail and Outlook accounts |
| Identity | Sender and Reply-To match allowed identity. Save redacted received Authentication-Results for SPF, DKIM and DMARC |
| Mailbox operations | Threading, attachments and digests, search, folders, archive and trash |
| Isolation and abuse | Read/send boundaries, rejection across mailboxes, invalid recipient, no catch-all, spam and tracking image handling |
| Reliability | Storage failure, over-limit attachments, simulated quota/provider interruptions, duplicate-free send retry and durable pending state |
| Recovery and regressions | Isolated backup restoration, preserved flagship and registration status, existing production and QA email canaries |

## Follow-up on 21 December 2026

Applied the 13-file Sprint 02 patch from the qualification branch to the touched files fetched at the pinned upstream version. Both git apply --check and git apply succeeded. From this repository, run `node infra/mail/qualification.mjs /path/to/patched/openinbox` with Node 24. Five focused component tests passed with synthetic inputs. The harness runs extracted TypeScript functions with injected storage and HTTP doubles and applies the actual migration to a minimal SQLite fixture.

- A different transit header did not change the fingerprint. Different senders and changed content under a reused Message-ID stayed distinct.
- An injected R2 write failure propagated before parsing.
- The index separated recipients and rejected repeats. The queued content trigger blocked changes.
- The Resend adapter reused the supplied key and payload after a simulated lost response.
- Missing and modified outbox data blocked retries.

This does not exercise provider-side deduplication, the full scheduler, real D1/R2, attachment download after restoration or the complete upstream suite. They remain open. No hosted OpenInbox service has passed acceptance.

The ShopSure Resend account showed eight delivered messages, all from the QA sender. Both sending domains were verified. No corresponding production message was found. Existing delivery history is insufficient proof of OTP consumption or password reset. No credentials were changed.
