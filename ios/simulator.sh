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
  data=$(xcrun simctl get_app_container "$device" "$id" data)
  shot() {
    rm -f "$data/tmp/shown"
    SIMCTL_CHILD_DEMO="$2" xcrun simctl launch --terminate-running-process "$device" "$id" >/dev/null
    for i in $(seq 1 90); do [ -f "$data/tmp/shown" ] && break; sleep 1; done
    echo "$name $1: $(cat "$data/tmp/shown") after ${i}s"
    sleep 6
    xcrun simctl io "$device" screenshot "shots/$name-$1.png"
  }
  shot home "1"
  shot fall "Attune.state.pref.theme='t1';Attune.state.pref.mode='B';Attune.open('ode');Attune.seek(8)"
  shot sheet "Attune.state.pref.theme='t2';Attune.state.pref.mode='C';Attune.open('elise');Attune.seek(3)"
  shot glass "Attune.state.pref.theme='t2';Attune.state.pref.mode='B';Attune.open('ode');Attune.seek(8)"
  shot letters "Attune.state.pref.theme='t1';Attune.state.pref.mode='A';Attune.open('ode');Attune.seek(8)"
  shot keys "Attune.state.pref.theme='t1';Attune.open('keys');Attune.press(60)"
  shot playing "Attune.state.pref.theme='t1';Attune.state.pref.mode='B';Attune.open('ode');Attune.seek(0);Attune.setDemo(true)"
  xcrun simctl shutdown "$device"
done
