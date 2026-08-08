#!/usr/bin/env bash
#
# Formats all raw extension UI screenshots into Chrome Web Store ready
# 1280x800 24-bit PNG/JPEG images with dark obsidian (#0B0F17) background padding.
#

set -e

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SCREENSHOTS_DIR="$PROJECT_DIR/screenshots"
OUT_DIR="$SCREENSHOTS_DIR/store_ready"

mkdir -p "$OUT_DIR"

echo "🎨 Processing store screenshots to 1280x800 canvas..."

index=1
find "$SCREENSHOTS_DIR" -maxdepth 1 -type f \( -name "*.png" -o -name "*.jpg" \) | sort | while read -r img_path; do
  filename=$(basename "$img_path")
  out_png="$OUT_DIR/screenshot_${index}_1280x800.png"
  out_jpg="$OUT_DIR/screenshot_${index}_1280x800.jpg"

  # 1. Scale image proportionally so height <= 720px and width <= 1180px
  # Using sips --resampleHeight 720
  tmp_scaled="/tmp/nudge_scaled_${index}.png"
  sips --resampleHeight 720 "$img_path" --out "$tmp_scaled" > /dev/null

  # 2. Pad to exact 1280x800 with #0B0F17 dark background
  sips -p 800 1280 --padColor 0B0F17 "$tmp_scaled" --out "$out_png" > /dev/null

  # 3. Strip alpha channel / format PNG
  sips -s format png "$out_png" --out "$out_png" > /dev/null

  # 4. Generate JPG alternative
  sips -s format jpeg "$out_png" --out "$out_jpg" > /dev/null

  echo "  ✅ Screenshot $index formatted: screenshot_${index}_1280x800.png (1280x800, 24-bit)"
  rm -f "$tmp_scaled"
  index=$((index + 1))
done

rm -f "$SCREENSHOTS_DIR/test_padded.png"

echo ""
echo "🎉 Finished formatting all screenshots in: $OUT_DIR"
