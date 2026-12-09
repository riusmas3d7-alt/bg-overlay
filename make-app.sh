#!/bin/bash
# Builds "BG Overlay.app" in ~/Applications so the overlay starts like a normal app (Spotlight, Launchpad, Dock).
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
ELECTRON="$DIR/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"
if [ ! -x "$ELECTRON" ]; then echo "Electron not found in $DIR (node_modules missing). Run the install steps first."; exit 1; fi
mkdir -p "$HOME/Applications"
OUT="$HOME/Applications/BG Overlay.app"
rm -rf "$OUT"
osacompile -o "$OUT" -e "do shell script \"'$ELECTRON' '$DIR' >/dev/null 2>&1 &\""
echo "Done: $OUT"
echo "Open it from Spotlight (BG Overlay) or drag it to your Dock. If you move this folder, run this script again."
