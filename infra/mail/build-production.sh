#!/usr/bin/env bash
set -euo pipefail
mail_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
build_dir="$mail_dir/.openinbox-build"
if [[ "${1:-check}" == publish ]]; then
  cd "$build_dir"
  exec ./node_modules/.bin/wrangler deploy --config dist/shopsure_mail/wrangler.json
fi
mkdir -- "$build_dir"
pinned_commit=380a9f8b6656379a07b35f416625ba726b96b597
git -C "$build_dir" init -q
git -C "$build_dir" fetch --depth=1 https://github.com/sums001/OpenInbox.git "$pinned_commit"
git -C "$build_dir" checkout -q --detach FETCH_HEAD
test "$(git -C "$build_dir" rev-parse HEAD)" = "$pinned_commit"
for patch in openinbox-sprint02 large-message request-type; do
  git -C "$build_dir" apply --check "$mail_dir/$patch.patch"
  git -C "$build_dir" apply "$mail_dir/$patch.patch"
done
cd "$build_dir"
node "$mail_dir/brand.mjs"
cat > wrangler.shopsure-production.json <<'CONFIG'
{
  "name": "shopsure-mail",
  "account_id": "4b766e7c13ee1192f8a72128b3177390",
  "main": "src/worker/index.ts",
  "compatibility_date": "2026-10-01",
  "compatibility_flags": ["nodejs_compat"],
  "workers_dev": false,
  "preview_urls": false,
  "assets": {
    "binding": "ASSETS",
    "not_found_handling": "single-page-application",
    "run_worker_first": ["/api/*"]
  },
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "shopsure-mail-db",
      "database_id": "5eaadc47-81fb-42ee-b40a-1ff024d41f8e",
      "migrations_dir": "src/worker/db/migrations"
    }
  ],
  "vars": {"WORKER_NAME": "shopsure-mail"},
  "observability": {"enabled": false}
}
CONFIG
npm ci --ignore-scripts --no-audit --no-fund
if [[ "${1:-check}" == check ]]; then
  npm run typecheck
fi
CLOUDFLARE_VITE_WRANGLER_CONFIG_PATH=wrangler.shopsure-production.json npm run build
case "${1:-check}" in
  check) ./node_modules/.bin/wrangler deploy --dry-run --config dist/shopsure_mail/wrangler.json ;;
  build) ;;
  *) exit 2 ;;
esac
