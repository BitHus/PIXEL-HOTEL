#!/usr/bin/env bash
# U2 ATOMIC CLIENT PUBLISH (docs/PLAN-ONLINE-UPDATES-14DEC.md): moves an unpacked client build (STAGE) into the web root (WEB) in an order
# that never shows a visitor a page whose files are not there yet:
#   1. every other file first (assets/, icons/, fonts ...): new hashed names nobody points at yet, so nothing changes for a visitor;
#   2. then the pages (index.html LAST of them), version.json and manifest.webmanifest;
#   3. sw.js last of all (its precache list names index.html and the assets, which are all in place by then).
# Each file is copied to a temp name in its own folder and renamed over the old one (a rename is atomic on one filesystem): a visitor
# gets the whole old file or the whole new one, never half. Old hashed assets stay (a running old version still loads them); those not
# part of any build for 7 days are pruned. STAGE is removed at the end.
# Usage (deploy.sh runs it on the VPS over ssh): bash publish-client.sh <stage-dir> <web-root>   (a local dry-run: two temp folders)
set -euo pipefail
S="${1:?usage: publish-client.sh <stage-dir> <web-root>}"
W="${2:?usage: publish-client.sh <stage-dir> <web-root>}"
[ -f "$S/index.html" ] || { echo "publish-client: no index.html in $S (refusing a half build)" >&2; exit 1; }
[ -d "$S/assets" ] || { echo "publish-client: no assets/ in $S (refusing a half build)" >&2; exit 1; }
mkdir -p "$W"
chmod -R a+rX "$S"

# Copy one file (path relative to S) into W through a temp name + rename.
put() {
  local rel="$1" dir tmp
  dir="$(dirname "$W/$rel")"
  mkdir -p "$dir"
  tmp="$dir/.pbnew.$$.$(basename "$rel")"
  cp -p "$S/$rel" "$tmp"
  mv -f "$tmp" "$W/$rel"
}

# The files of step 2 and 3 (only at the build root): every page, the two small JSON / manifest files, the worker.
is_last() {
  case "$1" in
    sw.js | manifest.webmanifest | version.json) return 0 ;;
    */*) return 1 ;;
    *.html) return 0 ;;
  esac
  return 1
}

# 1. Everything else, assets/ first.
n=0
while IFS= read -r -d '' f; do
  rel="${f#./}"
  is_last "$rel" && continue
  put "$rel"
  n=$((n + 1))
done < <(cd "$S" && { find ./assets -type f -print0; find . -path ./assets -prune -o -type f -print0; })
# 2. The pages (index.html last), then version.json and the manifest.
for f in "$S"/*.html; do
  rel="$(basename "$f")"
  [ "$rel" = index.html ] || put "$rel"
done
put index.html
for rel in version.json manifest.webmanifest; do [ -f "$S/$rel" ] && put "$rel"; done
# 3. The worker last.
[ -f "$S/sw.js" ] && put sw.js
echo "publish-client: $n files, then the pages, version.json, manifest and sw.js last"

# Old hashed assets not part of any build for 7 days (RUN 3D-5: deleting them at once broke open pages: icons and font gone).
[ ! -d "$W/assets" ] || find "$W/assets" -type f -mtime +7 -delete
rm -rf "$S"
# A stage folder left by a deploy that broke off (lost connection) more than a day ago.
find "$(dirname "$W")" -maxdepth 1 -type d -name '.pb-stage.*' -mtime +1 -exec rm -rf {} + 2>/dev/null || true
