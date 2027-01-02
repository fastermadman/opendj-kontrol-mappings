#!/bin/sh
# Check the openDJ patches before anyone builds them: they apply, the whole app
# compiles, the screen and controller tests pass, and the scripts parse.
# Meant for Linux (GitHub Actions or a cloud machine): it takes many GB of disk
# and memory, too much for a nearly full Mac.
#
#   sh opendj/check.sh
set -e
here="$(cd "$(dirname "$0")" && pwd)"
src="${OPENDJ_CHECK_SOURCE:-${TMPDIR:-/tmp}/opendj-check}"
commit="$(sed -n 's/^commit=\([0-9a-f]*\).*/\1/p' "$here/build-mk3.sh")"
for f in "$here"/../mappings/*.js; do node --check "$f"; done
node --test "$here"/test/*.test.js
[ -d "$src" ] || git clone https://github.com/openwave-studio/opendj.git "$src"
cd "$src"
git cat-file -e "$commit" 2>/dev/null || git fetch origin
# A clone only for this check: reset it, then apply what build-mk3.sh applies.
git checkout -q -f "$commit"
git clean -qfd crates
for p in $(sed -n 's/^git apply "\$here\/\(.*\)"$/\1/p' "$here/build-mk3.sh"); do
  echo "Applying $p"
  git apply "$here/$p"
done
export CARGO_INCREMENTAL=0 CARGO_PROFILE_DEV_DEBUG=0 CARGO_PROFILE_TEST_DEBUG=0
cargo build -p opendj -p opendj-plugin-host
cargo test -p opendj-screens -p opendj-controllers
echo "Check passed."
