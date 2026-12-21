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

## Follow-up build and live verification

Fetched the pinned upstream code and locked dependencies. The isolated Worker and client built successfully. Worker, web and Node type checks passed. The test client initially failed on the Workers incoming request generic and passed its type check after the test-only request-type patch. For the local Vite fixture, inspectorPort was disabled because this workspace cannot enumerate network interfaces.

The first full run with generated fixtures passed 61 out of 64. Three large MIME scans hit their 30-second limit. All five tests in the heavy suite passed separately with 120 seconds per test, including explicit rejection of the largest message in text-only mode. No single 64-test green run is claimed. The five offline component checks also passed. The staged package passed Wrangler dry run with the QA database, QA flag and 31 assets. No public mail deployment. Local browser acceptance failed before the first page because the Chromium wrapper had no executable and the vendor download returned 403. No remote Actions success is assumed.

The live flagship returned success for a customer, retailer, investor and contact fixture. D1 showed exactly one entry for each type and the test entries were marked closed. The FAQ button opened the contact form. The retailer page linked to the retailer form. The www redirect, Operations login and production API live and ready checks passed. Control loaded. No Android hardware was available.

QA Operations and Control recovery requests with the exact approved base inbox reached the generic code screen but generated no new provider entry. The historic staff recovery recipient used a tagged address outside the exact current list. Do not add it without authorisation. No password changed and no recovery flow passed. The provider still listed eight QA deliveries with both sending domains verified following the MX removal. Fresh customer, retailer, order and staff acceptance is pending. Never treat this as a successful before/after OTP test.
