#!/usr/bin/env bash
set -euo pipefail

apk=$1
evidence="$RUNNER_TEMP/shopsure-android-evidence"
mkdir -p "$evidence"
exec > >(tee "$evidence/profile.txt") 2>&1

adb="$ANDROID_HOME/platform-tools/adb"
emulator="$ANDROID_HOME/emulator/emulator"
package=com.shopsure.demo
component="$package/.MainActivity"

test -e /dev/kvm
sudo chmod a+rw /dev/kvm
echo no | "$ANDROID_AVDMANAGER" create avd -n shopsure-release -k 'system-images;android-35;google_apis;x86_64'
"$emulator" @shopsure-release -no-window -no-audio -no-snapshot -gpu swiftshader_indirect >"$evidence/emulator.log" 2>&1 &
emulator_pid=$!
trap 'kill "$emulator_pid" 2>/dev/null || true' EXIT
timeout 150 "$adb" wait-for-device
timeout 150 bash -c 'until [ "$("$1" shell getprop sys.boot_completed | tr -d "\r")" = 1 ]; do sleep 2; done' _ "$adb"
"$adb" shell input keyevent 82
if "$adb" shell pm path "$package" | grep -q '^package:'; then
  echo "Unexpected pre-existing ShopSure package on test emulator" >&2
  exit 1
fi
"$adb" install "$apk"
"$adb" shell getprop ro.build.version.release
"$adb" shell getprop ro.product.cpu.abi

for sample in 1 2 3; do
  echo "Cold activity start $sample"
  "$adb" shell am force-stop "$package"
  "$adb" shell am start -W -n "$component"
  echo "Activity return $sample"
  "$adb" shell input keyevent KEYCODE_HOME
  "$adb" shell am start -W -n "$component"
done

# A fresh release has no test credentials. Confirm the screen that is actually reachable.
for attempt in {1..12}; do
  "$adb" shell uiautomator dump /sdcard/shopsure-screen.xml >/dev/null
  "$adb" exec-out cat /sdcard/shopsure-screen.xml >"$evidence/signed-out.xml"
  if grep -q 'Sign in' "$evidence/signed-out.xml"; then break; fi
  sleep 2
done
grep -q 'Sign in' "$evidence/signed-out.xml"
"$adb" shell dumpsys gfxinfo "$package" >"$evidence/gfxinfo.txt"
"$adb" shell dumpsys meminfo "$package" >"$evidence/meminfo.txt"
"$adb" exec-out screencap -p >"$evidence/signed-out.png"
