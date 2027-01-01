#!/bin/sh
# Start openDJ with these controller scripts. The installed app is not changed.
# Quit openDJ first. --cue-rev keeps CUE and REV on the X1 MK3.
set -e
if pgrep -f '/openDJ[^/]*\.app/Contents/MacOS/' >/dev/null; then
  echo "openDJ is already running. Quit it, then try again." >&2
  exit 1
fi
here="$(cd "$(dirname "$0")" && pwd)/mappings"
cue_rev=
[ -f "$here/cue-rev" ] && cue_rev=1
[ "${1:-}" = "--cue-rev" ] && cue_rev=1
app="${OPENDJ_APP:-$(ls -d /Applications/openDJ*.app 2>/dev/null | head -1)}"
if [ -z "$app" ]; then
  echo "openDJ was not found in the Applications folder." >&2
  exit 1
fi
out="${OPENDJ_SCRIPTS_OUT:-/tmp/opendj-kontrol-mappings/controllers}"
echo "openDJ $(defaults read "$app/Contents/Info" CFBundleShortVersionString)"
rm -rf "$out"
mkdir -p "$(dirname "$out")"
cp -R "$app/Contents/Resources/controllers" "$out"
cat "$here/Traktor-Kontrol-X1-MK3.js" "$here/lights.js" "$here/font.js" "$here/screens.js" "$here/x1-screens.js" > "$out/Traktor-Kontrol-X1-MK3.js"
if [ -n "$cue_rev" ]; then
  echo "TraktorX1MK3.CUE_REV = true;" >> "$out/Traktor-Kontrol-X1-MK3.js"
fi
cat "$here/lights.js" "$here/font.js" "$here/screens.js" "$here/z1-screens.js" >> "$out/Traktor-Kontrol-Z1-MK2.js"
for unit in X1-MK3 Z1-MK2; do
  cat "$here/splash-art.js" "$here/splash.js" >> "$out/Traktor-Kontrol-$unit.js"
done
cp "$here/Traktor-Kontrol-X1-MK2.js" "$here/Traktor Kontrol X1 MK2.opendj-mapping" "$out/"
cp "$here/Maschine MK3.opendj-mapping" "$here/Maschine MK3.opendj-device" "$out/"
open -n --env "OPENDJ_CONTROLLERS=$out" "$app"
