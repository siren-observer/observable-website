#!/usr/bin/env bash
# Opens every screen of the built APK on the running emulator, keeps pictures, and fails if the app crashed
# or a screen never showed its own words.
set -uo pipefail
apk=$1 out=$2 app=observer.srn.siren bad=0; mkdir -p "$out"
# The emulator is slow right after boot; its own "not responding" dialogs would cover the app.
adb shell settings put global hide_error_dialogs 1
adb shell svc power stayon true
for _ in $(seq 30); do adb shell dumpsys window 2>/dev/null | grep -q 'mCurrentFocus.*[Ll]auncher' && break; sleep 3; done
adb install -r "$apk" || exit 1
adb logcat -c
words() { adb shell 'rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; cat /sdcard/ui.xml 2>/dev/null' | grep -oE '(text|content-desc)="[^"]+"' | cut -d'"' -f2; }
page() { # picture, link, words that must be on the screen
  adb shell am start -W -a android.intent.action.VIEW -d "'siren://$2'" $app >/dev/null
  local seen=no from=$SECONDS
  while [ $((SECONDS - from)) -lt 60 ]; do words > "$out/$1.txt"; grep -qF -- "$3" "$out/$1.txt" && { seen=yes; break; }; sleep 2; done
  sleep 2; adb exec-out screencap -p > "$out/$1.png"
  echo "$1: words seen=$seen after $((SECONDS - from)) s, focus: $(adb shell dumpsys window | grep -m1 mCurrentFocus | xargs)"
  [ $seen = yes ] || { bad=1; echo "  expected: $3"; head -c 600 "$out/$1.txt" | tr '\n' '|'; echo; }
}
page now / 'Example cluster'
page alert alert/Re8chNodeInventoryNotReady '-hour record'
page incidents incidents 'These incidents are made up'
page incident incident/half 'Checks by place'
page settings settings 'Your Siren server'
adb logcat -d > "$out/logcat.txt"
if grep -E 'FATAL EXCEPTION|ReactNativeJS.*(TypeError|ReferenceError|Invariant)' "$out/logcat.txt"; then bad=1; fi
adb shell pidof $app >/dev/null || { echo 'the app is not running'; bad=1; }
[ $bad = 0 ] || grep -E "AndroidRuntime|ReactNativeJS|ANR in|Force finishing" "$out/logcat.txt" | grep -vE "uiautomator|AccessibilityNode|RuntimeInit|boot image|lock profiling|Shutting down" | tail -60
exit $bad
