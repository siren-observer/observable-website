#!/usr/bin/env bash
# Opens every screen of the built APK on the running emulator, keeps pictures, and fails if the app crashed.
set -euo pipefail
apk=$1 out=$2 app=observer.srn.siren; mkdir -p "$out"
adb install -r "$apk"; adb logcat -c
page() { adb shell am start -W -a android.intent.action.VIEW -d "'siren://$2'" $app >/dev/null; sleep "${3:-6}"; adb exec-out screencap -p > "$out/$1.png"; }
page now / 25
page alert alert/Re8chNodeInventoryNotReady
page incidents incidents
page incident incident/half
page settings settings
adb shell pidof $app >/dev/null || { echo 'the app is not running'; adb logcat -d -b crash; exit 1; }
adb logcat -d > "$out/logcat.txt"
if grep -E 'FATAL EXCEPTION|ReactNativeJS.*(TypeError|ReferenceError|Invariant)' "$out/logcat.txt"; then exit 1; fi
