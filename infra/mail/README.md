# Sprint 02 implementation checkpoint

This patch applies to OpenInbox v1.0.0 at commit 380a9f8b6656379a07b35f416625ba726b96b597. Clone that repository into a disposable worktree, check out the exact commit, run git apply --check followed by git apply with the absolute path to openinbox-sprint02.patch, and install the pinned npm lockfile with npm ci --ignore-scripts.

Run npm run typecheck and npm test. Set SHOPSURE_CHROME=1 to run the local browser tests using installed Chrome. Set CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH=wrangler.shopsure-qa.json to build the isolated hosted configuration. Hosted QA denies access without a Worker secret named QA_GATE_TOKEN and disables external SMTP and provider sending. No production routing should be applied with this config.

The first full test run recorded 57 passes, one skip and two fixture failures. The fixtures were updated for deterministic redelivery and explicit oversized-MIME rejection. The updated full suite and browser journey are pending confirmation. No hosted QA instance was deployed. The existing CLI account session lacks database access and browser work was interrupted. The DNS export is stored outside Git.
