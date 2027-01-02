#!/bin/sh
# Build openDJ with the Maschine MK3 screen views and sampler recording, and start it. Your installed
# openDJ apps are not changed. The first build takes a long time.
#
#   sh opendj/build-mk3.sh [--cue-rev]
set -e
commit=a2a9b6a6   # openDJ main, 2027-01-01
here="$(cd "$(dirname "$0")" && pwd)"
src="${OPENDJ_SOURCE:-$HOME/Developer/opendj-mk3}"
for tool in git cargo cmake; do
  command -v "$tool" >/dev/null || { echo "$tool is missing. Run: brew install $tool" >&2; exit 1; }
done
[ -d "$src" ] || git clone https://github.com/openwave-studio/opendj.git "$src"
cd "$src"
# Patch again only when a patch or the commit changed: touching the sources
# makes the build compile them again, so a change to a script alone is quick.
stamp="$commit $(cat "$here"/*.patch | cksum)"
if [ "$(cat .git/patched 2>/dev/null)" != "$stamp" ]; then
git cat-file -e "$commit" 2>/dev/null || git fetch origin
# This clone only holds the patched build: reset it and apply the patches again.
git checkout -q -f "$commit"
rm -f .git/patched crates/screens/src/mk3.rs crates/app/src/mk3_mirror.rs \
    crates/screens/src/panel.rs crates/controllers/src/session.rs crates/app/src/session_script.rs
git apply "$here/mk3-screens.patch"
git apply "$here/sampler-record.patch"
git apply "$here/mk3-session.patch"
git apply "$here/mk3-panel.patch"
echo "$stamp" > .git/patched
fi
# The plugin helper (VST3, CLAP, Audio Units) is a program of its own, which
# openDJ looks for next to itself.
cargo build --release -p opendj -p opendj-plugin-host
OPENDJ_SMART_CUES=1 OPENDJ_SOURCE="$src" OPENDJ_BIN="$src/target/release/opendj" exec sh "$here/../run.sh" "$@"
