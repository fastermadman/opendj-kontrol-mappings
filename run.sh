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
# OPENDJ_BIN and OPENDJ_SOURCE: an openDJ built from source (opendj/build-mk3.sh).
if [ -z "${OPENDJ_BIN:-}" ]; then
  # The nightly when it is installed: screen titles and the MK3 need it.
  app="${OPENDJ_APP:-$(ls -d /Applications/openDJ*.app 2>/dev/null | grep -m1 nightly || ls -d /Applications/openDJ*.app 2>/dev/null | head -1)}"
  if [ -z "$app" ]; then
    echo "openDJ was not found in the Applications folder." >&2
    exit 1
  fi
fi
out="${OPENDJ_SCRIPTS_OUT:-/tmp/opendj-kontrol-mappings/controllers}"
if [ -n "${OPENDJ_BIN:-}" ]; then
  controllers="$OPENDJ_SOURCE/res/controllers"
else
  controllers="$app/Contents/Resources/controllers"
  echo "openDJ $(defaults read "$app/Contents/Info" CFBundleShortVersionString)"
fi
rm -rf "$out"
mkdir -p "$(dirname "$out")"
cp -R "$controllers" "$out"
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
cp "$here/Maschine-MK3.js" "$out/"
if [ -n "${OPENDJ_BIN:-}" ]; then
  # The new look replaces the test mapping; only this build knows its views,
  # and how to send only what changed on its screens.
  cp "$here/../opendj/Maschine MK3.opendj-mapping" "$here/../opendj/Maschine MK3.opendj-device" "$out/"
  OPENDJ_CONTROLLERS="$out" exec "$OPENDJ_BIN"
fi
open -n --env "OPENDJ_CONTROLLERS=$out" "$app"
