# Sprint 02 implementation checkpoint

This patch applies to OpenInbox v1.0.0 at commit 380a9f8b6656379a07b35f416625ba726b96b597. Clone that repository into a disposable worktree, check out the exact commit, run git apply --check followed by git apply with the absolute path to openinbox-sprint02.patch, and install the pinned npm lockfile with npm ci --ignore-scripts.

Run npm run typecheck and npm test. Set SHOPSURE_CHROME=1 to run the local browser tests using installed Chrome. Set CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH=wrangler.shopsure-qa.json to build the isolated hosted configuration. Hosted QA denies access without a Worker secret named QA_GATE_TOKEN and disables external SMTP and provider sending. No production routing should be applied with this config.

The first full test run recorded 57 passes, one skip and two fixture failures. The fixtures were updated for deterministic redelivery and explicit oversized-MIME rejection. The updated full suite and browser journey are pending confirmation. No hosted QA instance was deployed. The existing CLI account session lacks database access and browser work was interrupted. The DNS export is stored outside Git.

## Updated build procedure

Work in an isolated checkout of the pinned upstream commit. Set SHOPSURE to the absolute ShopSure checkout containing this branch. Use Node 24. From the upstream root run:

```sh
git apply --check "$SHOPSURE/infra/mail/openinbox-sprint02.patch"
git apply "$SHOPSURE/infra/mail/openinbox-sprint02.patch"
git apply "$SHOPSURE/infra/mail/large-message.patch"
git apply "$SHOPSURE/infra/mail/request-type.patch"
node "$SHOPSURE/infra/mail/brand.mjs"
node "$SHOPSURE/infra/mail/qualification.mjs" .
npm ci --ignore-scripts
npm run typecheck
npm run fixtures
npm test -- --testTimeout=120000
CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH=wrangler.shopsure-qa.json npm run build
SHOPSURE_CHROME=1 npm run test:e2e
```

The large-message test exercises explicit rejection with no partial inbox entry when D1 cannot retain the full message. Do not enable a catch-all or route external mail into QA. A hosted test requires a company-owned synthetic fixture, private gate secret and encryption key, plus an explicit private testing route. The QA build deliberately refuses remote setup. Do not use these settings on the public mail host.

The flagship interest forms are separate from this Worker. See docs/mail/deployment.md before the next website release.
