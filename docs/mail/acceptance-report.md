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
