#!/usr/bin/env bash
set -euo pipefail

[[ "${GITHUB_ACTIONS:-}" == true && "${PILOT_PG_PORT:-}" =~ ^[0-9]+$ && "${PILOT_PG_CONTAINER:-}" =~ ^[a-f0-9]+$ ]]
scratch="$RUNNER_TEMP/shopsure-pilot"
adb="$ANDROID_HOME/platform-tools/adb"
package=com.shopsure.pilotci
component="$package/.MainActivity"
psql() {
  docker exec -i "$PILOT_PG_CONTAINER" psql -X -v ON_ERROR_STOP=1 -U postgres -d shopsure_test "$@"
}

export NODE_ENV=test PAYNOW_MODE=disabled AUTH_ALLOW_SIGNUP=false
studio=${PILOT_STUDIO_SMOKE:-0}
export PILOT_CHECKOUT_ENABLED=true PILOT_RETAILER_ENABLED=true PILOT_CATALOGUE_ENABLED=true
export BETTER_AUTH_URL=http://127.0.0.1:38417 UPLOAD_ROOT="$scratch"
if [[ "$1" == "--prepare" ]]; then
  mkdir -m 700 "$scratch"
  export BETTER_AUTH_SECRET="$(openssl rand -hex 48)"
  export DATABASE_URL="postgres://postgres:fixture-only@127.0.0.1:$PILOT_PG_PORT/shopsure_test"
  [[ "$(psql -Atc 'show server_version_num')" == 180007 ]]
  node apps/api/src/migrate.js
  SHOPSURE_DEMO_SEED=true node apps/api/src/seed.js
  for schema in runtime-role pilot-checkout pilot-fulfilment pilot-retailer pilot-catalogue; do
    psql -q -f - < "apps/api/tools/$schema.sql"
  done
  if [[ "$studio" == 1 ]]; then
    psql -q -f - < apps/api/tools/pilot-product-details.sql
  fi
  psql -qc "create role shopsure_pilot_ci login in role shopsure_runtime password 'fixture-only'"
  centre="$(psql -Atc 'select id from shopsure.pickup_sites order by id limit 1')"
  export PROVISION_PASSWORD="$(openssl rand -hex 20)"
  roles=(customer deliverer pickup_operator)
  if [[ "$studio" == 1 ]]; then roles+=(admin); fi
  for role in "${roles[@]}"; do
    (
      unset PROVISION_PICKUP_SITE_ID
      if [[ "$role" == pickup_operator ]]; then export PROVISION_PICKUP_SITE_ID="$centre"; fi
      PROVISION_NAME="CI $role" PROVISION_ROLE="$role" \
        PROVISION_EMAIL="$role@example.invalid" node apps/api/src/provision.js
    )
  done
  [[ "$(psql -Atc "select count(*) from shopsure.memberships m
    join shopsure_auth.\"user\" u on u.id=m.user_id
    where (u.email='customer@example.invalid' and m.role='customer' and m.pickup_site_id is null)
       or (u.email='deliverer@example.invalid' and m.role='deliverer' and m.pickup_site_id is null)
       or (u.email='pickup_operator@example.invalid' and m.role='pickup_operator' and m.pickup_site_id='$centre')")" == 3 ]]
  (
    umask 077
    printf '%s\n%s\n' "$BETTER_AUTH_SECRET" "$PROVISION_PASSWORD" > "$scratch/credentials"
  )
  echo "Verified three pilot fixture memberships on PostgreSQL 18.7."
  exit 0
fi

apk=$1
aapt="$(find "$ANDROID_HOME/build-tools" -type f -name aapt | sort -V | tail -n 1)"
test -x "$aapt"
manifest="$("$aapt" dump xmltree "$apk" AndroidManifest.xml)"
if grep -E 'android:scheme.*"shopsure-pilotci"' <<< "$manifest" >/dev/null; then
  export PILOT_NATIVE_SCHEME=shopsure-pilotci
elif grep -E 'android:scheme.*"shopsure"' <<< "$manifest" >/dev/null; then
  export PILOT_NATIVE_SCHEME=shopsure
else
  echo "Expected an existing ShopSure pilot callback scheme" >&2
  exit 1
fi
export TRUSTED_ORIGINS="$PILOT_NATIVE_SCHEME://"
{
  read -r BETTER_AUTH_SECRET
  read -r PROVISION_PASSWORD
} < "$scratch/credentials"
export BETTER_AUTH_SECRET PROVISION_PASSWORD
export DATABASE_URL="postgres://shopsure_pilot_ci:fixture-only@127.0.0.1:$PILOT_PG_PORT/shopsure_test"
if [[ "${PILOT_REGISTRATION_SMOKE:-}" == 1 || "$studio" == 1 ]]; then
  export AUTH_ALLOW_SIGNUP=true AUTH_SIGNUP_PILOT_SECRET="$(openssl rand -hex 48)"
fi
if [[ "$studio" == 1 ]]; then
  export PILOT_CATALOGUE_DETAILS_ENABLED=true
  export TRUSTED_ORIGINS="$TRUSTED_ORIGINS,https://operator.example"
  export TURNSTILE_SECRET_KEY=isolated-studio-fixture
fi
node --input-type=module - > "$scratch/api.log" 2>&1 <<'JS' &
import { serve } from "@hono/node-server";
import { createApp } from "./apps/api/src/app.js";
import { readConfig } from "./apps/api/src/config.js";
import { openDatabase } from "./apps/api/src/db.js";
const config = readConfig();
if (process.env.PILOT_STUDIO_SMOKE === "1") {
  const fetch = globalThis.fetch;
  globalThis.fetch = (url, options) => {
    if (String(url) !== "https://challenges.cloudflare.com/turnstile/v0/siteverify") return fetch(url, options);
    const { secret, response } = JSON.parse(options.body);
    return Response.json({ success: secret === config.TURNSTILE_SECRET_KEY && response === "studio-fixture-token", hostname: "operator.example", action: "staff-login" });
  };
}
const app = createApp({ config, pool: openDatabase(config), log: (line) => {
  const { method, route, status } = JSON.parse(line);
  if (method && route && status) console.log(new Date().toISOString(), method, route, status);
} });
serve({ fetch: app.fetch, hostname: "127.0.0.1", port: 38417 });
JS
api_pid=$!
emulator_pid=
trap 'kill "$api_pid" ${emulator_pid:+"$emulator_pid"} 2>/dev/null || true' EXIT
curl -fsS --retry 10 --retry-connrefused http://127.0.0.1:38417/health/ready >/dev/null

test -e /dev/kvm
sudo chmod a+rw /dev/kvm
emulator="$ANDROID_HOME/emulator/emulator"
"$emulator" -accel-check
export ANDROID_SDK_HOME="$scratch"
export ANDROID_USER_HOME="$scratch/.android"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
"$ANDROID_AVDMANAGER" create avd -n shopsure-pilot \
  -k 'system-images;android-35;google_apis;x86_64' <<< no
test -s "$ANDROID_AVD_HOME/shopsure-pilot.ini"
"$emulator" -list-avds | grep -Fx shopsure-pilot
"$emulator" @shopsure-pilot -no-window -no-audio -no-snapshot -no-boot-anim -gpu swiftshader > "$scratch/emulator.log" 2>&1 &
emulator_pid=$!
echo 'Waiting for Android to finish booting.'
if ! timeout 300 bash -c '
  while kill -0 "$2" 2>/dev/null; do
    if [[ "$(timeout 5 "$1" shell getprop sys.boot_completed 2>/dev/null | tr -d "\r")" == 1 ]]; then exit 0; fi
    sleep 2
  done
  exit 1
' _ "$adb" "$emulator_pid"; then
  "$adb" devices
  tail -n 60 "$scratch/emulator.log"
  exit 1
fi
"$adb" shell input keyevent 82
# This fresh CI emulator uses no Google account. Keep its first-run setup out of the smoke test.
"$adb" shell am force-stop com.google.android.googlesdksetup
"$adb" reverse tcp:38417 tcp:38417
"$adb" install "$apk"
if [[ "${PILOT_REGISTRATION_SMOKE:-}" == 1 || "$studio" == 1 ]]; then
  # The disposable emulator does not need its launcher running under load.
  "$adb" shell am force-stop com.google.android.apps.nexuslauncher
else
  "$adb" shell am start -W -n "$component"
fi

locate() {
  local result x y
  for attempt in {1..12}; do
    if "$adb" shell uiautomator dump /sdcard/shopsure-pilot-ci.xml > "$scratch/ui-dump.log" 2>&1 &&
       "$adb" exec-out cat /sdcard/shopsure-pilot-ci.xml > "$scratch/ui.xml"; then
      if result=$(python - "$scratch/ui.xml" "$1" "${2:-}" <<'PY'
import re
import sys
from xml.etree import ElementTree
try:
    tree = ElementTree.parse(sys.argv[1])
except ElementTree.ParseError:
    sys.exit(1)
nodes = list(tree.iter("node"))

def center(node):
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
    return (x1 + x2) // 2, (y1 + y2) // 2

dialogs = {
    "Viewing full screen": "Got it",
    "Pixel Launcher isn't responding": "Close app",
}
for title, button in dialogs.items():
    if any(node.get("text") == title for node in nodes):
        for node in nodes:
            if node.get("text") == button and node.get("class") == "android.widget.Button":
                print("dismiss", *center(node))
                sys.exit(0)

for node in nodes:
    if sys.argv[3] and node.get("class") != sys.argv[3]:
        continue
    if node.get("enabled") == "false":
        continue
    if sys.argv[2] in (node.get("text"), node.get("content-desc")):
        print(*center(node))
        sys.exit(0)
sys.exit(1)
PY
      ); then
        if [[ "$result" == dismiss\ * ]]; then
          read -r x y <<< "${result#dismiss }"
          "$adb" shell input tap "$x" "$y"
        else
          printf '%s\n' "$result"
          return 0
        fi
      fi
    fi
    if [[ "${3:-}" == down ]]; then
      "$adb" shell input swipe "$((screen_width/2))" "$((screen_height*3/4))" "$((screen_width/2))" "$((screen_height/3))" 400
    fi
    sleep 2
  done
  echo "Android screen did not show expected label: $1" >&2
  cat "$scratch/ui-dump.log" >&2
  "$adb" shell dumpsys window | grep -m 1 mCurrentFocus >&2 || true
  "$adb" logcat -d -t 100 -s AndroidRuntime:E ReactNativeJS:E | tail -n 20 >&2 || true
  tail -n 12 "$scratch/api.log" >&2
  if [[ -s "$scratch/ui.xml" ]]; then
    python - "$scratch/ui.xml" >&2 <<'PY'
import re
import sys
from xml.etree import ElementTree

try:
    tree = ElementTree.parse(sys.argv[1])
except ElementTree.ParseError:
    sys.exit(0)
for node in list(tree.iter("node"))[:45]:
    kind = node.get("class", "")
    if kind == "android.widget.EditText":
        print(kind, node.get("content-desc", ""))
    else:
        label = node.get("content-desc") or node.get("text")
        if label:
            label = re.sub(r"\b[0-9a-f]{40}\b|\S+@example\.invalid|(?<![\w-])[A-Za-z0-9_-]{43}(?![\w-])", "[fixture credential]", label)
            print(kind, label[:100])
PY
  fi
  return 1
}
tap() {
  local position x y
  position=$(locate "$@")
  read -r x y <<< "$position"
  "$adb" shell input tap "$x" "$y"
}
open_customer_screen() {
  "$adb" shell am start -W -a android.intent.action.VIEW -d "$PILOT_NATIVE_SCHEME://$1" "$package" >/dev/null
}

sign_in() {
  echo "Signing in as fixture role $1."
  tap "Sign in" android.widget.Button down
  tap Email android.widget.EditText
  "$adb" shell input text "$1@example.invalid"
  tap Password android.widget.EditText
  "$adb" shell input text "$PROVISION_PASSWORD"
  "$adb" shell input keyevent KEYCODE_BACK
  tap "Sign in" android.widget.Button
}
sign_out() {
  tap "Sign out" android.widget.Button
  local sessions
  for _ in {1..12}; do
    sessions=$(psql -At -v email="$1@example.invalid" <<'SQL'
select count(*) from shopsure_auth.session s
join shopsure_auth."user" u on u.id=s."userId"
where u.email=:'email';
SQL
    )
    [[ "$sessions" != 0 ]] || break
    sleep 1
  done
  [[ "$sessions" == 0 ]]
  echo "Verified the fixture session was revoked for $1."
  "$adb" shell am force-stop "$package"
  "$adb" shell am start -W -n "$component" >/dev/null
}

if [[ "${PILOT_REGISTRATION_SMOKE:-}" == 1 ]]; then
  email=registration@example.invalid
  identity_count() {
    psql -At -v email="$email" <<'SQL'
select count(*) from shopsure_auth."user" where email=:'email';
SQL
  }
  sessions_for() {
    psql -At -v email="$1" <<'SQL'
select count(*) from shopsure_auth.session s
join shopsure_auth."user" u on u.id=s."userId"
where u.email=:'email';
SQL
  }
  [[ "$(identity_count)" == 0 ]]
  code=$(node --input-type=module -e '
    import { createHmac } from "node:crypto";
    process.stdout.write(createHmac("sha256", process.env.AUTH_SIGNUP_PILOT_SECRET).update(process.argv[1]).digest("base64url"));
  ' "$email")
  open_customer_screen bag
  tap "Sign in to view your bag" android.widget.Button
  tap "Create a pilot account" android.widget.Button
  tap Name android.widget.EditText
  "$adb" shell input text 'CI%sRegistration'
  "$adb" shell input keyevent KEYCODE_BACK
  tap Email android.widget.EditText
  "$adb" shell input text "$email"
  "$adb" shell input keyevent KEYCODE_BACK
  tap "Enrollment code" android.widget.EditText
  "$adb" shell input text "$code"
  "$adb" shell input keyevent KEYCODE_BACK
  tap Password android.widget.EditText
  "$adb" shell input text "$PROVISION_PASSWORD"
  "$adb" shell input keyevent KEYCODE_BACK
  tap "Create account" android.widget.Button
  locate "View orders" android.widget.Button >/dev/null
  [[ "$(identity_count)" == 1 ]]
  [[ "$(sessions_for "$email")" == 1 ]]
  [[ "$(psql -At -v email="$email" <<'SQL'
select count(*) from shopsure_auth."user" u
join shopsure_auth.account a on a."userId"=u.id and a."providerId"='credential'
join shopsure.memberships m on m.user_id=u.id
where u.email=:'email' and u.name='CI Registration' and not u."emailVerified"
  and m.role='customer' and m.retailer_id is null and m.pickup_site_id is null;
SQL
  )" == 1 ]]
  echo "Android created one new customer identity with a credential and an authenticated Bag."

  "$adb" shell am force-stop "$package"
  open_customer_screen profile
  locate "CI Registration" >/dev/null
  [[ "$(sessions_for "$email")" == 1 ]]
  echo "Android restored the new customer session after a cold start."
  tap "Account details" android.widget.Button
  tap "Sign out" android.widget.Button
  open_customer_screen bag
  locate "Sign in to view your bag" android.widget.Button >/dev/null
  [[ "$(sessions_for "$email")" == 0 ]]
  echo "Android signed out and PostgreSQL confirmed revocation."
  "$adb" shell am force-stop "$package"
  open_customer_screen bag
  tap "Sign in to view your bag" android.widget.Button
  tap Email android.widget.EditText
  "$adb" shell input text 'customer@example.invalid'
  "$adb" shell input keyevent KEYCODE_BACK
  tap Password android.widget.EditText
  "$adb" shell input text "$PROVISION_PASSWORD"
  "$adb" shell input keyevent KEYCODE_BACK
  tap "Sign in" android.widget.Button
  locate "View orders" android.widget.Button >/dev/null
  [[ "$(sessions_for customer@example.invalid)" == 1 ]]
  [[ "$(sessions_for "$email")" == 0 ]]
  echo "Android registration verified shopping continuation, restart, revocation and account switching on PostgreSQL 18.7."
  exit 0
fi

if [[ "$studio" == 1 ]]; then
  centre=$(psql -Atc 'select id from shopsure.pickup_sites order by id limit 1')
  node .github/scripts/android-studio-fixtures.mjs approve "$centre"
  dimensions=$("$adb" shell wm size | tr -d '\r' | tail -n 1)
  [[ "$dimensions" =~ ([0-9]+)x([0-9]+)$ ]]
  screen_width=${BASH_REMATCH[1]}
  screen_height=${BASH_REMATCH[2]}
  field() {
    tap "$1" android.widget.EditText "${3:-}"
    "$adb" shell input text "$2"
    "$adb" shell input keyevent KEYCODE_BACK
  }
  open_customer_screen pilot-studio
  tap "Sign in to continue" android.widget.Button down
  field Email stage3-retailer@example.invalid
  field Password "$PROVISION_PASSWORD"
  tap "Sign in" android.widget.Button
  tap "Create product draft" android.widget.Button
  field "Product name" 'CI%smarket%stote'
  field "Base price in US cents" 630
  tap Bags android.widget.Button down
  field "Product description" 'Synthetic%smarket%stote.' down
  field "Size (optional for one size)" M down
  field "Colour (optional)" Sand down
  field "Stock for option 1" 3 down
  tap "Save draft" android.widget.Button down
  locate "Customer-facing price" >/dev/null
  product=$(psql -At <<'SQL'
select p.id from shopsure.products p
join shopsure.retailer_applications a on a.retailer_id=p.retailer_id and a.status='approved'
join shopsure_auth."user" u on u.id=a.user_id
join shopsure.variants v on v.product_id=p.id
where u.email='stage3-retailer@example.invalid' and not p.active and p.name='CI market tote'
  and p.base_minor=630 and p.pilot_category='Bags' and p.pilot_description='Synthetic market tote.'
  and v.size='M' and v.colour='Sand' and v.stock=3;
SQL
  )
  [[ "$product" =~ ^[a-f0-9-]{36}$ ]]
  echo "Android Studio saved a new draft with a category, description and stock."
  node .github/scripts/android-studio-fixtures.mjs photos "$product"
  cover=$(psql -Atc "select key from shopsure.pilot_product_photos where product_id='$product' and position=2")
  [[ "$cover" =~ ^[a-f0-9-]{36}$ ]]
  "$adb" shell am force-stop "$package"
  open_customer_screen pilot-studio
  tap "Manage CI market tote" android.widget.Button
  tap "Move later" android.widget.Button down
  tap "Publish product" android.widget.Button down
  locate Unpublish android.widget.Button >/dev/null
  curl -fsS "http://127.0.0.1:38417/api/catalogue/$product" | python -c '
import json, sys
listing = json.load(sys.stdin)
assert listing["name"] == "CI market tote" and listing["price_minor"] == 630
assert listing["category"] == "Bags" and listing["description"] == "Synthetic market tote."
assert len(listing["photo_keys"]) == 2 and listing["image_key"] == listing["photo_keys"][0] == sys.argv[1]
' "$cover"
  echo "Android Studio reordered and published the new product. The public catalogue returned it."
  exit 0
fi

size=$("$adb" shell wm size | tail -n 1)
[[ "$size" =~ ([0-9]+)x([0-9]+) ]]
screen_width=${BASH_REMATCH[1]}
screen_height=${BASH_REMATCH[2]}
sign_in deliverer
locate "Courier" >/dev/null
"$adb" shell am force-stop "$package"
"$adb" shell am start -W -n "$component" >/dev/null
locate "Courier" >/dev/null
locate "No assigned deliveries" >/dev/null
sign_out deliverer
sign_in pickup_operator
locate "Collect" >/dev/null
locate "No parcels at this centre" >/dev/null
sign_out pickup_operator
sign_in customer
locate "Bag" >/dev/null
echo "Android verified courier restart, sign-out, pickup operator switch and customer navigation."
