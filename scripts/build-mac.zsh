#!/bin/zsh
set -euo pipefail
cd "${0:A:h:h}"
[[ "$(uname -m)" = arm64 ]] || { echo "This package targets Apple Silicon only."; exit 1; }
cache="${PINCHY_CACHE:-$PWD/private/runtime-cache}"
mkdir -p "$cache" dist
version=v24.24.0
name=node-$version-darwin-arm64
archive="$cache/node.tar.gz"
if [[ ! -s "$archive" ]]; then
  curl -fsSL --retry 2 "https://nodejs.org/dist/$version/$name.tar.gz" -o "$archive.part"
  mv "$archive.part" "$archive"
fi
printf '%s  %s\n' a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14 "$archive" | shasum -a 256 -c -
work=$(mktemp -d "$PWD/dist/build.XXXXXX")
bundle="$work/Pinchy 小钳.app"
contents="$bundle/Contents"
res="$contents/Resources"
app="$res/app"
bin="$contents/MacOS"
icons="$work/AppIcon.iconset"
mkdir -p "$bin" "$app/mac" "$icons"
tar -xzf "$archive" -C "$work" --strip-components 1 "$name/bin/node" "$name/LICENSE"
cp "$work/bin/node" "$bin/node"
cp "$work/LICENSE" "$res/Node-LICENSE.txt"
cp -R public *.mjs catalog.json package*.json "$app/"
cp mac/iphone.mjs "$app/mac/"
(cd "$app" && npm ci --omit=dev --ignore-scripts --no-audit --no-fund)
cat mac/Input.swift mac/Menu.swift > "$work/main.swift"
swiftc -target arm64-apple-macosx14.0 -O -D PINCHY_MENU "$work/main.swift" -o "$bin/Pinchy"
swiftc -target arm64-apple-macosx14.0 -O mac/bridge.swift -o "$bin/bridge"
for n in 16 32 128 256 512; do
 sips -z "$n" "$n" public/icon-512.png --out "$icons/icon_${n}x${n}.png" >/dev/null
 sips -z "$((n*2))" "$((n*2))" public/icon-512.png --out "$icons/icon_${n}x${n}@2x.png" >/dev/null
done
iconutil -c icns "$icons" -o "$res/AppIcon.icns"
cp mac/Info.plist "$contents/Info.plist"
for file in node bridge; do codesign --force --sign - "$bin/$file"; done
codesign --force --sign - "$bundle"
codesign --verify --deep --strict "$bundle"
(cd "$app" && "$bin/node" --input-type=module -e "await import('./actions.mjs');await import('./mac/iphone.mjs');await import('./relay.mjs');await import('./secure.mjs');await import('./transfers.mjs');await import('./controls.mjs')")
if [[ -d "dist/Pinchy 小钳.app" ]];then mv "dist/Pinchy 小钳.app" "$work/previous.app";fi
mv "$bundle" dist/
ditto -c -k --keepParent --norsrc "dist/Pinchy 小钳.app" dist/Pinchy-macOS-arm64.zip
echo "Built dist/Pinchy 小钳.app and dist/Pinchy-macOS-arm64.zip"
