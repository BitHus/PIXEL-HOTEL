#!/bin/bash
# usage: sheet.sh <dir-of-128-pngs named id.png or charms names> <out> <bg> [ids...]
cd /c/Users/ajren/PIXEL-HOTEL
SRC=$1; OUT=$2; BG=$3; shift 3
args=()
for id in "$@"; do
  f="$SRC/$id.png"; [ -f "$f" ] || f="$SRC/sprites__icons__$id-128.png"
  args+=( "(" "$f" -resize 96x96 -background "$BG" -alpha remove -bordercolor "$BG" -border 6 ")" )
done
magick montage "${args[@]}" -tile 12x -geometry +2+2 -background "#0e0d18" "$OUT"
