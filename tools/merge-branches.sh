#!/usr/bin/env bash
# Merge several branches into the current one. Documents (*.md) that conflict keep BOTH sides
# (conflict markers removed); a conflict in any other file stops the run so a human looks.
# Usage: tools/merge-branches.sh branch1 branch2 ...
set -uo pipefail
G=(git -c user.name=Claude -c user.email=noreply@anthropic.com)
for b in "$@"; do
  echo "== $b"
  "${G[@]}" merge --no-edit "$b" 2>&1 | tail -1
  U=$(git diff --name-only --diff-filter=U)
  [ -z "$U" ] && continue
  if echo "$U" | grep -qv '\.md$'; then echo "CODE CONFLICT in: $(echo "$U" | grep -v '\.md$' | tr '\n' ' ')"; exit 1; fi
  for f in $U; do sed -i -e '/^<<<<<<< /d' -e '/^=======\r\?$/d' -e '/^>>>>>>> /d' "$f"; git add "$f"; done
  "${G[@]}" commit -q --no-edit
done
if grep -rln '^<<<<<<< \|^>>>>>>> ' docs shared client/src 2>/dev/null | head -1 | grep -q .; then echo "MARKERS LEFT"; exit 1; fi
echo "merged: $*"
