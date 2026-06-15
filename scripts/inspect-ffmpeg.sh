#!/usr/bin/env bash
set -euo pipefail

OUT_DIR="${CINEMAOS_FFMPEG_OUT:-output/ffmpeg}"
OUT_FILE="$OUT_DIR/smoke-1080x1920.mp4"
LOG_FILE="$OUT_DIR/smoke.log"
mkdir -p "$OUT_DIR"

FFMPEG="$(command -v ffmpeg)"
FFPROBE="$(command -v ffprobe)"
echo "ffmpeg: $FFMPEG"
echo "ffprobe: $FFPROBE"
"$FFMPEG" -version | head -n 1
"$FFPROBE" -version | head -n 1

"$FFMPEG" -hide_banner -loglevel info -y \
  -f lavfi -i "color=c=0x08101f:s=1080x1920:r=24:d=1" \
  -f lavfi -i "sine=frequency=440:sample_rate=48000:duration=1" \
  -c:v libx264 -pix_fmt yuv420p -c:a aac -shortest "$OUT_FILE" \
  >"$LOG_FILE" 2>&1

PROBE="$("$FFPROBE" -v error -select_streams v:0 \
  -show_entries stream=width,height,codec_name \
  -show_entries format=duration -of json "$OUT_FILE")"
echo "$PROBE"
echo "$PROBE" | grep -q '"width": 1080'
echo "$PROBE" | grep -q '"height": 1920'
test -s "$LOG_FILE"
test -s "$OUT_FILE"
echo "Synthetic render verified: $OUT_FILE"
