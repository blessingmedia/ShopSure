# ShopSure demonstration risk register

Reviewed on 2026-11-19 Africa/Harare.

| Priority | Risk | Release condition or mitigation |
| --- | --- | --- |
| High | VPS-local encrypted snapshots share the host failure domain. Google Drive OAuth and offsite backup are deferred by the owner. | Before any real customer data or payments, initialize the dedicated encrypted offsite repository, inspect its first snapshot, run restic check, and complete an isolated full restore. Keep the password in a separate owner-controlled location. |
| High | Live financial and paid fulfillment paths are unverified. An ambiguous provider initiation can hold reserved stock. | Provide verified Paynow sandbox credentials through the Easypanel runtime environment. Verify signed status reconciliation, duplicate callbacks, stock correctness and exactly-once pickup before opening the production pull request. |
| Medium | Physical-device SecureStore persistence and payment return are unverified. | Install the signed Expo preview and test login, restart, payment return and logout on the target device. |
| Medium | The demonstration uses a loopback-only temporary registry for the verified image. A host restart can require restaging the image before a new pull. | Keep the verified image cached. For the next release, stage a pinned replacement or validate a Git Dockerfile build with runtime secrets isolated from the builder. |
| Medium | Auth rate limiting currently uses the socket peer. Clients behind the same proxy may share a rate-limit bucket. | Test and configure the exact trusted proxy addresses before broader traffic. |
| Medium | The workspace audit has 20 moderate findings in the Expo/Jest dependency chains. | Assess reachable paths and apply verified dependency updates. |
