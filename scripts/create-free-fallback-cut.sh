#!/usr/bin/env bash
# Create a free fallback cut of "Last Fare" using stills + FFmpeg motion
# Usage: bash scripts/create-free-fallback-cut.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  echo "Creates a fallback vertical film using still images or generated placeholders + FFmpeg."
  exit 1
fi

IMPORTS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports"
OUTPUT_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/fallback_free"
CAPTIONS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/captions/caption_plan.srt"
OUTPUT="$OUTPUT_DIR/fallback_cut.mp4"
REPORT="/Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native/docs/FREE_FALLBACK_CUT_REPORT.md"
SCRATCH="/tmp/cinemaos_fallback"

mkdir -p "$OUTPUT_DIR" "$SCRATCH"

W=1080
H=1920
FPS=24

echo "=== CinemaOS Free Fallback Cut ==="
echo "This creates a cinematic still/motion fallback — NOT real AI-generated video."
echo ""

# ── Shot metadata ─────────────────────────────────────────────────────────────
declare -a SHOT_NUMS=(01 02 03 04 05 06 07 08 09 10 11 12)
declare -a SHOT_NAMES=(
  "Mara's Decision"
  "Dorne Enters"
  "Journey to the Pier"
  "Mara's Suspicion"
  "Dorne's Presence"
  "Pier 9 Arrival"
  "The Departure"
  "The Unattended Duffel"
  "Mara's Internal Battle"
  "Zipper Focus"
  "The Hesitant Reach"
  "A Glimpse Inside"
)
declare -a SHOT_DURATIONS=(7 8 9 6 7 9 8 6 7 5 6 4)

CLIP_LIST="$SCRATCH/clip_list.txt"
> "$CLIP_LIST"

echo "Building 12 scene cards..."

for idx in "${!SHOT_NUMS[@]}"; do
  num="${SHOT_NUMS[$idx]}"
  name="${SHOT_NAMES[$idx]}"
  dur="${SHOT_DURATIONS[$idx]}"
  src_img="$IMPORTS/frame_${num}.png"
  src_jpg="$IMPORTS/frame_${num}.jpg"
  src_webp="$IMPORTS/frame_${num}.webp"
  clip_out="$SCRATCH/clip_${num}.mp4"

  echo "  shot_${num}: $name (${dur}s)"

  if [[ -f "$src_img" || -f "$src_jpg" || -f "$src_webp" ]]; then
    # Use provided image with zoompan motion
    if [[ -f "$src_img" ]]; then img="$src_img"
    elif [[ -f "$src_jpg" ]]; then img="$src_jpg"
    else img="$src_webp"; fi

    ffmpeg -y -loop 1 -i "$img" \
      -vf "scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black,zoompan=z='min(zoom+0.0015,1.3)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=$((dur*FPS)):s=${W}x${H}:fps=$FPS,format=yuv420p" \
      -t "$dur" -an -c:v libx264 -preset fast -crf 23 "$clip_out" \
      2>/dev/null
    echo "    [OK] from image: $img"
  else
    # Generate title-card placeholder via Python/Pillow (drawtext not available)
    SCENE_NUM=$((idx+1))
    SHOT_SAFE=$(echo "$name" | tr "'" " " | tr '"' ' ')
    card_png="$SCRATCH/card_${num}.png"

    python3 - << PYEOF
from PIL import Image, ImageDraw
import sys

W, H = ${W}, ${H}
img = Image.new("RGB", (W, H), (6, 8, 14))
draw = ImageDraw.Draw(img)

# Subtle gradient overlay: add slightly lighter band in center
for y in range(H // 3, 2 * H // 3):
    alpha = int(10 * (1 - abs(y - H/2) / (H/6)))
    if alpha > 0:
        for x in range(W):
            r, g, b = img.getpixel((x, y))
            img.putpixel((x, y), (min(r+alpha, 255), min(g+alpha, 255), min(b+alpha+2, 255)))

cyan  = (61, 214, 245)
white = (255, 255, 255)
amber = (255, 178, 61)
violet= (154, 139, 255)
red   = (255, 92, 107)

def centered_text(draw, text, y, color, size=36):
    # Estimate width using character count (no font metrics without font file)
    char_w = int(size * 0.55)
    text_w = len(text) * char_w
    x = max(0, (W - text_w) // 2)
    draw.text((x, y), text, fill=color)

centered_text(draw, "CinemaOS",        int(H * 0.30), cyan,   38)
centered_text(draw, "Last Fare",       int(H * 0.39), white,  64)
centered_text(draw, "Episode 1",       int(H * 0.49), violet, 34)
centered_text(draw, f"Scene {${SCENE_NUM}} of 12", int(H * 0.59), amber, 28)
centered_text(draw, "${SHOT_SAFE}",    int(H * 0.66), white,  30)
centered_text(draw, "[Free Fallback]", int(H * 0.86), red,    22)

img.save("${card_png}")
print("  card saved: ${card_png}")
PYEOF

    ffmpeg -y -loop 1 -i "$card_png" \
      -vf "scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black,fps=${FPS},format=yuv420p" \
      -t "$dur" -an -c:v libx264 -preset fast -crf 23 "$clip_out" \
      2>/dev/null
    echo "    [OK] generated title card"
  fi

  echo "file '$clip_out'" >> "$CLIP_LIST"
done

echo ""
echo "Concatenating clips..."

CONCAT_OUT="$SCRATCH/concat_raw.mp4"
ffmpeg -y -f concat -safe 0 -i "$CLIP_LIST" \
  -c:v libx264 -preset medium -crf 21 -movflags +faststart \
  "$CONCAT_OUT" 2>/dev/null

echo "  [OK] Concatenated"

# ── Copy concat to output (drawtext/subtitles not compiled in this ffmpeg) ────
echo "Finalizing output (watermark baked into title cards via Python)..."
# Watermark is already rendered into each title card image by the Pillow generator.
# Re-encode for consistent codec/bitrate.
ffmpeg -y -i "$CONCAT_OUT" \
  -c:v libx264 -preset medium -crf 20 -movflags +faststart \
  -an "$OUTPUT" 2>/dev/null

echo "  [OK] Output finalized"

# ── Verify output ─────────────────────────────────────────────────────────────
echo ""
echo "Verifying fallback_cut.mp4..."

if [[ ! -f "$OUTPUT" ]]; then
  echo "[FAIL] Output not created: $OUTPUT"
  STATUS="FAILED"
else
  probe=$(ffprobe -v error -select_streams v:0 \
    -show_entries stream=codec_name,width,height,duration \
    -of default=noprint_wrappers=1 "$OUTPUT" 2>/dev/null)
  codec=$(echo "$probe" | grep codec_name | cut -d= -f2)
  width=$(echo "$probe" | grep width | cut -d= -f2)
  height=$(echo "$probe" | grep height | cut -d= -f2)
  dur=$(echo "$probe" | grep duration | cut -d= -f2)
  fsize=$(du -sh "$OUTPUT" | cut -f1)
  sha=$(shasum -a 256 "$OUTPUT" | awk '{print $1}')

  echo "  codec:   $codec"
  echo "  size:    ${width}x${height}"
  echo "  dur:     ${dur}s"
  echo "  file:    $fsize"
  echo "  sha256:  $sha"

  if [[ "$codec" == "h264" && "$width" -ge 1080 ]]; then
    STATUS="FALLBACK_READY"
    echo ""
    echo "STATUS: FALLBACK_READY"
  else
    STATUS="VERIFY_FAILED"
    echo "[WARN] Unexpected codec or resolution — check output manually"
  fi
fi

# ── Write report ──────────────────────────────────────────────────────────────
cat > "$REPORT" << REPEOF
# Free Fallback Cut Report — Last Fare Episode 1

**Status:** $STATUS
**Date:** $(date '+%Y-%m-%d %H:%M')
**Output:** $OUTPUT

## What This Is

This is a **free fallback cut** — NOT a real AI-generated video film. It was created using:
- FFmpeg-generated title cards (scene cards with shot number, scene name, and branding)
- OR still images from manual_imports/ with zoompan/push motion

This cut proves the pipeline end-to-end but is NOT the intended deliverable. It should be:
- Clearly labeled as a fallback/proof-of-concept when uploaded
- Replaced with a real generated clip version once free AI video generation is available

## Files

| File | Status |
|------|--------|
| fallback_cut.mp4 | $STATUS |

## Verification

| Spec | Value |
|------|-------|
| Codec | ${codec:-unknown} |
| Resolution | ${width:-?}x${height:-?} |
| Duration | ${dur:-?}s |
| File size | ${fsize:-?} |
| SHA-256 | ${sha:-?} |

## Next Step

If you want the REAL film:
1. Generate clips using free AI video tools (see free_generation_pack/)
2. Place shot_01.mp4 ... shot_12.mp4 in manual_imports/
3. Run: npm run free-movie:import-clips
4. Run: npm run free-movie:render-final
REPEOF

echo ""
echo "[OK] Report: $REPORT"
echo "[OK] Fallback cut: $OUTPUT"
echo ""
echo "STATUS: $STATUS"
echo ""
echo "NEXT STEP: npm run free-movie:youtube-pack"
