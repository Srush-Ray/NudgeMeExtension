#!/usr/bin/env bash
#
# Package LoopBreaker Extension for Chrome Web Store Publishing
# Creates a clean .zip file containing only production extension assets.
#

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DIST_DIR="$PROJECT_DIR/dist"
MANIFEST_FILE="$PROJECT_DIR/manifest.json"

if [ ! -f "$MANIFEST_FILE" ]; then
  echo "❌ Error: manifest.json not found in $PROJECT_DIR"
  exit 1
fi

# Extract version from manifest.json
VERSION=$(node -e "console.log(require('$MANIFEST_FILE').version)")
ZIP_NAME="loopbreaker-v${VERSION}.zip"
ZIP_PATH="$DIST_DIR/$ZIP_NAME"

echo "📦 Packaging LoopBreaker Chrome Extension (v$VERSION)..."

mkdir -p "$DIST_DIR"
rm -f "$ZIP_PATH"

cd "$PROJECT_DIR"

zip -r "$ZIP_PATH" \
  manifest.json \
  background.js \
  popup.html \
  popup.js \
  styles.css \
  offscreen.html \
  offscreen.js \
  alert.html \
  alert.js \
  icons/ \
  LICENSE \
  -x "*.DS_Store" "*.git*"

echo ""
echo "✅ Packaging successful!"
echo "📁 Output Archive: $ZIP_PATH"
echo "ℹ️  Upload this .zip file directly to the Chrome Web Store Developer Dashboard."
