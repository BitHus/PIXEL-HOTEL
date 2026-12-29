#!/usr/bin/env bash
# Quick check for a builder, before a branch is merged: typecheck + the tests that belong to the changed files + the data and budget
# guards (furniture heights, icons, free/grid counts, triangle budgets, save ids, texts) that used to turn red only at the full check.
# It does NOT replace the one full `npm run check` per bundle.
# Usage: tools/quick-check.sh [--list] [base]    base = where your branch started (default: the bundle in pixel-hotel-team/bundel.conf)
#   --list = only show which tests would run.    VITEST_MAX_WORKERS = workers (default 4).
set -uo pipefail
cd "$(dirname "$0")/.." || exit 2
TEAM=/c/Users/ajren/pixel-hotel-team
LIST=0; BASE=
for a in "$@"; do if [ "$a" = "--list" ]; then LIST=1; else BASE=$a; fi; done
[ -z "$BASE" ] && [ -f "$TEAM/bundel.conf" ] && BASE=$(sed -n 's/^BUNDEL_TAK=\([^[:space:]]*\).*/\1/p' "$TEAM/bundel.conf")
BASE=${BASE:-origin/main}
FROM=$(git merge-base "$BASE" HEAD) || { echo "unknown base: $BASE"; exit 2; }
TESTS=$(node tools/quick-check-pick.mjs "$FROM") || exit 2
[ $LIST = 1 ] && { echo "$TESTS"; exit 0; }
# On the owner's PC: wait for our turn in the shared queue, then come back here.
if [ -z "${MAG_TESTEN_BEURT:-}" ] && [ -f "$TEAM/mag-testen.sh" ]; then exec bash "$TEAM/mag-testen.sh" --wacht -- bash tools/quick-check.sh "$BASE"; fi

T0=$SECONDS; RED=0
for p in shared server client tools; do node node_modules/typescript/bin/tsc -p "$p/tsconfig.json" || RED=1; done
echo "typecheck $((SECONDS - T0)) s: $([ $RED = 0 ] && echo green || echo RED)"
mapfile -t FILES <<<"$TESTS"
VITEST_MAX_WORKERS=${VITEST_MAX_WORKERS:-4} node node_modules/vitest/vitest.mjs run --reporter=dot "${FILES[@]}" || RED=1
echo "quick check $((SECONDS - T0)) s: $([ $RED = 0 ] && echo GREEN || echo RED)"
exit $RED
