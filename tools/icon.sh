#!/bin/zsh
set -eu
cd "${0:A:h:h}"
s=$(mktemp -d)
mkdir -p "$s/Harbour.iconset"
for n in 16 32 128 256 512; do
  for f in 1 2; do
    suffix=""
    if (( f==2 )); then suffix='@2x'; fi
    sips -Z $((n*f)) "品牌/白枭船长.png" --out "$s/Harbour.iconset/icon_${n}x${n}${suffix}.png" > /dev/null
  done
done
cp "$s/Harbour.iconset/icon_256x256.png" bridge/badge.png
iconutil -c icns "$s/Harbour.iconset" -o tools/Harbour.icns
