#!/bin/bash
# Opens the app in an iPad Pro and an iPhone simulator and saves screenshots to shots/.
set -eo pipefail
mkdir -p shots
xcodebuild -project ios/Attune.xcodeproj -scheme Attune -configuration Debug -destination 'generic/platform=iOS Simulator' -derivedDataPath build CODE_SIGNING_ALLOWED=NO build | grep -E 'error|BUILD' | sort -u
app=build/Build/Products/Debug-iphonesimulator/Attune.app
id=com.attune.piano
for want in 'iPad Pro' 'iPhone'; do
  list=$(xcrun simctl list devices available)
  device=$(grep -m1 "$want" <<<"$list" | grep -oE '[0-9A-F-]{36}')
  name=$(echo "$want" | tr -d ' ')
  xcrun simctl bootstatus "$device" -b
  xcrun simctl install "$device" "$app"
  xcrun simctl privacy "$device" grant microphone "$id"
  shot() { SIMCTL_CHILD_DEMO="$2" xcrun simctl launch --terminate-running-process "$device" "$id" >/dev/null; sleep "${3:-9}"; xcrun simctl io "$device" screenshot "shots/$name-$1.png"; }
  shot home "1" 15
  shot fall "Attune.state.pref.theme='t1';Attune.state.pref.mode='B';Attune.open('ode');Attune.seek(8)" 8
  shot sheet "Attune.state.pref.theme='t2';Attune.state.pref.mode='C';Attune.open('elise');Attune.seek(3)"
  shot letters "Attune.state.pref.theme='t1';Attune.state.pref.mode='A';Attune.open('ode');Attune.seek(8)"
  xcrun simctl shutdown "$device"
done
