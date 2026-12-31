#!/bin/zsh
set -eu
cd "${0:A:h:h}"
app="雾港夜局.app/Contents"
mkdir -p "$app/MacOS" "$app/Resources/game"
cp game/* "$app/Resources/game/"
# Avoid opaque, per-file image origins in the app's isolated WKWebView.
python3 - "$app/Resources/game" <<'PYMAC'
from pathlib import Path
from base64 import b64encode
import sys
folder=Path(sys.argv[1])
script=folder/'game.js'
data=script.read_text()
for photo in [*folder.glob('asset*.jpg'),folder/'badge.png',folder/'faces.png',folder/'plates.png']:
    data=data.replace('"'+photo.name+'"','"data:image/'+('jpeg' if photo.suffix=='.jpg' else 'png')+';base64,'+b64encode(photo.read_bytes()).decode()+'"')
script.write_text(data)
page=folder/'index.html'
page.write_text(page.read_text().replace("img-src 'self';","img-src 'self' data:;"))
PYMAC
cp OP-Nova-LICENSE.txt "$app/Resources/"
cat > "$app/Info.plist" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>雾港夜局</string>
<key>CFBundleDisplayName</key><string>雾港夜局</string>
<key>CFBundleIdentifier</key><string>cn.zseven.nova.fogharbour</string>
<key>CFBundleVersion</key><string>4</string>
<key>CFBundleShortVersionString</key><string>1.2.0</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleExecutable</key><string>Harbour</string>
<key>CFBundleIconFile</key><string>Harbour</string>
<key>NSHighResolutionCapable</key><true/>
<key>LSMinimumSystemVersion</key><string>14.0</string>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
EOF
if [[ -f tools/Harbour.icns ]]; then cp tools/Harbour.icns "$app/Resources/"; fi
if [[ ! -f "$app/MacOS/Harbour" || bridge/Mac.swift -nt "$app/MacOS/Harbour" ]]; then
  xcrun swiftc -swift-version 5 -target arm64-apple-macos14 -module-cache-path "$TMPDIR/fog-swift-cache" -O bridge/Mac.swift -o "$app/MacOS/Harbour"
fi
codesign --force --sign - "雾港夜局.app"
codesign --verify --deep --strict "雾港夜局.app"
