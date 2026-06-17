#!/usr/bin/env bash
# Render final film from imported free clips for "Last Fare — Episode 1"
# Usage: bash scripts/render-final-from-free-clips.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  echo "Assembles final_real/final.mp4 from 12 imported clips."
  exit 1
fi

CLIPS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/clips"
CAPTIONS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/captions/caption_plan.srt"
QA_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/qa"
IMPORT_JSON="$QA_DIR/free_clip_import_report.json"
OUTPUT_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/final_real"
OUTPUT="$OUTPUT_DIR/final.mp4"
REPORT="/Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native/docs/REAL_FINAL_RENDER_REPORT.md"
SCRATCH="/tmp/cinemaos_final_render"

W=1080
H=1920
FPS=24

echo "=== CinemaOS Final Render from Free Imported Clips ==="

# ── Gate: require IMPORT_READY ────────────────────────────────────────────────
if [[ ! -f "$IMPORT_JSON" ]]; then
  echo "[FAIL] $IMPORT_JSON not found."
  echo "Run: npm run free-movie:import-clips first."
  exit 1
fi

import_status=$(python3 -c "import json; d=json.load(open('$IMPORT_JSON')); print(d.get('status','UNKNOWN'))")
if [[ "$import_status" != "IMPORT_READY" ]]; then
  echo "[FAIL] Import status is '$import_status' — must be IMPORT_READY."
  echo "Not all 12 clips have been imported and verified."
  echo "Run: npm run free-movie:import-clips"
  exit 1
fi

echo "  Import status: IMPORT_READY"
echo ""

# ── Gate: verify all 12 clips present in clips/ ───────────────────────────────
FALLBACK_CUT_FOR_RENDER="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/fallback_free/fallback_cut.mp4"
FALLBACK_RENDER_SHA=""
if [[ -f "$FALLBACK_CUT_FOR_RENDER" ]]; then
  FALLBACK_RENDER_SHA=$(shasum -a 256 "$FALLBACK_CUT_FOR_RENDER" | awk '{print $1}')
fi

echo "Verifying 12 clips in assets/clips/ ..."
for i in 01 02 03 04 05 06 07 08 09 10 11 12; do
  clip="$CLIPS/shot_${i}.mp4"
  if [[ ! -f "$clip" ]]; then
    echo "[FAIL] Missing: $clip"
    exit 1
  fi
  size=$(stat -f%z "$clip" 2>/dev/null || stat -c%s "$clip" 2>/dev/null || echo 0)
  if [[ "$size" -eq 0 ]]; then
    echo "[FAIL] Empty: $clip"
    exit 1
  fi
  # ffprobe re-verification — must be a valid H.264 or compatible video
  clip_probe=$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_name,width,height \
    -of default=noprint_wrappers=1 "$clip" 2>/dev/null || true)
  if [[ -z "$clip_probe" ]]; then
    echo "[FAIL] shot_${i}.mp4 ffprobe found no video stream"
    exit 1
  fi
  # Guard: this clip must not be a copy of the fallback title-card cut
  clip_sha=$(shasum -a 256 "$clip" | awk '{print $1}')
  if [[ -n "$FALLBACK_RENDER_SHA" && "$clip_sha" == "$FALLBACK_RENDER_SHA" ]]; then
    echo "[FAIL] shot_${i}.mp4 is identical to fallback_cut.mp4 — real generated clips only"
    exit 1
  fi
  echo "  [OK] shot_${i}.mp4 (${size} bytes)"
done

mkdir -p "$OUTPUT_DIR" "$SCRATCH"

# ── Build clip list with normalization ────────────────────────────────────────
CLIP_LIST="$SCRATCH/clip_list.txt"
> "$CLIP_LIST"

echo ""
echo "Normalizing clips to ${W}x${H} @ ${FPS}fps..."

for i in 01 02 03 04 05 06 07 08 09 10 11 12; do
  src="$CLIPS/shot_${i}.mp4"
  norm="$SCRATCH/norm_${i}.mp4"

  ffmpeg -y -i "$src" \
    -vf "scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black,fps=${FPS},format=yuv420p" \
    -c:v libx264 -preset fast -crf 20 \
    -an \
    "$norm" 2>/dev/null

  echo "  [OK] norm_${i}.mp4"
  echo "file '$norm'" >> "$CLIP_LIST"
done

echo ""
echo "Concatenating 12 normalized clips..."
CONCAT_RAW="$SCRATCH/concat_raw.mp4"
ffmpeg -y -f concat -safe 0 -i "$CLIP_LIST" \
  -c:v libx264 -preset medium -crf 19 -movflags +faststart \
  "$CONCAT_RAW" 2>/dev/null
echo "  [OK] Concatenated"

# ── Finalize render (drawtext/subtitles not compiled in this ffmpeg build) ────
# Captions will be applied via SRT file at YouTube upload time (YouTube supports .srt).
# Real clips from free generators should have watermark-free footage; CinemaOS branding
# is documented in the submission note.
echo "Finalizing render..."
ffmpeg -y -i "$CONCAT_RAW" \
  -c:v libx264 -preset medium -crf 19 -movflags +faststart \
  -an "$OUTPUT" 2>/dev/null

# ── Verify output ─────────────────────────────────────────────────────────────
echo ""
echo "Verifying final.mp4..."

if [[ ! -f "$OUTPUT" ]]; then
  echo "[FAIL] Output not created: $OUTPUT"
  STATUS="RENDER_FAILED"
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

  echo "  codec:    $codec"
  echo "  size:     ${width}x${height}"
  echo "  duration: ${dur}s"
  echo "  file:     $fsize"
  echo "  sha256:   $sha"
  echo "  path:     $OUTPUT"

  if [[ "$codec" == "h264" && "${width:-0}" -ge 1000 ]]; then
    STATUS="READY"
    echo ""
    echo "STATUS: READY"
    echo ""
    echo "The real final.mp4 is verified and ready."
  else
    STATUS="VERIFY_FAILED"
    echo "[WARN] Unexpected output — verify manually"
  fi
fi

# ── Write report ──────────────────────────────────────────────────────────────
cat > "$REPORT" << REPEOF
# Real Final Render Report — Last Fare Episode 1

**Status:** $STATUS
**Date:** $(date '+%Y-%m-%d %H:%M')
**Output:** $OUTPUT

## Clips Used

All 12 manually imported clips from assets/clips/ (verified by import script).

## Render Configuration

| Spec | Value |
|------|-------|
| Resolution | ${W}x${H} (9:16 vertical) |
| FPS | $FPS |
| Codec | H.264 (libx264) |
| CRF | 19 |
| Audio | None (silent render) |
| Watermark | None (drawtext filter not compiled in this FFmpeg build) |
| Captions | None (subtitles filter not compiled; upload SRT to YouTube manually) |

## Output Verification

| Spec | Value |
|------|-------|
| Codec | ${codec:-unknown} |
| Resolution | ${width:-?}x${height:-?} |
| Duration | ${dur:-?}s |
| File size | ${fsize:-?} |
| SHA-256 | ${sha:-?} |
| Status | **$STATUS** |

## Next Step

$(if [[ "$STATUS" == "READY" ]]; then echo "Run: npm run free-movie:youtube-pack"; else echo "Investigate render failure."; fi)
REPEOF

echo "[OK] Report: $REPORT"
echo ""

if [[ "$STATUS" != "READY" ]]; then
  exit 1
fi

echo "NEXT STEP: npm run free-movie:youtube-pack"
