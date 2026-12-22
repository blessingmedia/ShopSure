#!/usr/bin/env bash
set -euo pipefail
publish_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
stage="$(mktemp -d)"
trap 'rm -rf -- "$stage"' EXIT
cat "$publish_dir"/part-*.b64 | base64 --decode > "$stage/worker.tar.gz"
printf '%s  %s\n' af8149a442eb5ab0e8803c0e612b4d8fdb6491797fafa20d1d5480643d35109e "$stage/worker.tar.gz" | sha256sum -c -
tar -xzf "$stage/worker.tar.gz" -C "$stage"
npx --yes wrangler@4.151.3 deploy --config "$stage/shopsure_mail/wrangler.json"
