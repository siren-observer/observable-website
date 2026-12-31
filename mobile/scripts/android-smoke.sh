#!/usr/bin/env bash
# Opens every screen of the built APK on the running emulator, keeps pictures, and fails if the app crashed.
set -euo pipefail
apk=$1 out=$2 app=observer.srn.siren; mkdir -p "$out"
# The emulator is slow right after boot; its own "not responding" dialogs would cover the app.
adb shell settings put global hide_error_dialogs 1
adb install -r "$apk"; adb logcat -c
page() { adb shell am start -W -a android.intent.action.VIEW -d "'siren://$2'" $app >/dev/null; sleep "${3:-6}"; adb exec-out screencap -p > "$out/$1.png"; }
page now / 25
page alert alert/Re8chNodeInventoryNotReady
page incidents incidents
page incident incident/half
page settings settings
adb logcat -d > "$out/logcat.txt"
if grep -E 'FATAL EXCEPTION|ReactNativeJS.*(TypeError|ReferenceError|Invariant)' "$out/logcat.txt"; then
  grep -E 'AndroidRuntime|ReactNativeJS' "$out/logcat.txt" | head -80; exit 1
fi
adb shell pidof $app >/dev/null || { echo 'the app is not running'; adb logcat -d -b crash; exit 1; }
