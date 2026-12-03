#!/usr/bin/env bash
# GEM R1 sheet: before (row 1) / after (row 2); per row the gem + gems on a DARK pill (HUD) and a LIGHT pill (parchment price tag),
# each at 16 px, 24 px, 32 px (1x, nearest like image-rendering: pixelated) and 4x. bash art-src/ui-icons/gem-r1-sheet.sh (repo root)
set -e
OLD=art-src/ui-icons/old/gem-r1
NEW=client/src/assets/ui/icons
OUT=docs/art-sheets/gem-r1.png
cell() { # $1 png, $2 bg, $3 size -> a 140x140 tile
  magick -size 140x140 "xc:$2" \( "$1" -sample "$3x$3" \) -gravity center -composite PNG32:-
}
row() { # $1 gem, $2 gems
  local t=()
  for bg in '#2a2433' '#ead4aa'; do
    for f in "$1" "$2"; do
      for s in 16 24 32 128; do t+=("png:$(mktemp -u).png"); cell "$f" "$bg" "$s" > "${t[-1]#png:}"; done
    done
  done
  magick "${t[@]#png:}" +append PNG32:-
  rm -f "${t[@]#png:}"
}
TMP=$(mktemp -d)
row "$OLD/client_src_assets_ui_icons_gem.png" "$OLD/client_src_assets_ui_icons_gems.png" > "$TMP/a.png"
row "$NEW/gem.png" "$NEW/gems.png" > "$TMP/b.png"
magick "$TMP/a.png" "$TMP/b.png" -append +repage "$OUT"
rm -rf "$TMP"
echo "sheet -> $OUT"
