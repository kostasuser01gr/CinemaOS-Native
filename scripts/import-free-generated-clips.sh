#!/usr/bin/env bash
# Import manually generated free clips for "Last Fare — Episode 1"
# Usage: bash scripts/import-free-generated-clips.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  echo "Verifies and imports manually generated clips from manual_imports/ to assets/clips/."
  exit 1
fi

SRC="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports"
DST="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/clips"
QA_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/qa"
REPORT_MD="$QA_DIR/free_clip_import_report.md"
REPORT_JSON="$QA_DIR/free_clip_import_report.json"

mkdir -p "$SRC" "$DST" "$QA_DIR"

PASS=0
FAIL=0
MISSING=0
declare -a PASSED_SHOTS=()
declare -a FAILED_SHOTS=()
declare -a MISSING_SHOTS=()

FALLBACK_CUT="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/fallback_free/fallback_cut.mp4"
FALLBACK_SHA=""
if [[ -f "$FALLBACK_CUT" ]]; then
  FALLBACK_SHA=$(shasum -a 256 "$FALLBACK_CUT" | awk '{print $1}')
fi

HASH_REGISTRY="/tmp/cinemaos_import_hashes_$$"
> "$HASH_REGISTRY"

echo "=== CinemaOS Free Clip Import ==="
echo "Source:  $SRC"
echo "Target:  $DST"
echo ""

for i in 01 02 03 04 05 06 07 08 09 10 11 12; do
  src_file="$SRC/shot_${i}.mp4"
  dst_file="$DST/shot_${i}.mp4"

  echo "--- shot_${i}.mp4 ---"

  # Check exists
  if [[ ! -f "$src_file" ]]; then
    echo "  [MISSING] shot_${i}.mp4 not found in manual_imports/"
    MISSING=$((MISSING + 1))
    MISSING_SHOTS+=("shot_${i}.mp4")
    continue
  fi

  # Check size > 0
  size=$(stat -f%z "$src_file" 2>/dev/null || stat -c%s "$src_file" 2>/dev/null || echo 0)
  if [[ "$size" -eq 0 ]]; then
    echo "  [FAIL] shot_${i}.mp4 is empty (0 bytes)"
    FAIL=$((FAIL + 1))
    FAILED_SHOTS+=("shot_${i}.mp4:EMPTY")
    continue
  fi

  # ffprobe check
  if ! ffprobe -v error -show_entries stream=codec_type,codec_name,width,height,duration -of json "$src_file" > /tmp/cinemaos_probe_${i}.json 2>/tmp/cinemaos_probe_${i}.err; then
    echo "  [FAIL] shot_${i}.mp4 ffprobe failed"
    cat /tmp/cinemaos_probe_${i}.err
    FAIL=$((FAIL + 1))
    FAILED_SHOTS+=("shot_${i}.mp4:FFPROBE_FAILED")
    continue
  fi

  probe_json=$(cat /tmp/cinemaos_probe_${i}.json)

  # Has video stream
  if ! echo "$probe_json" | python3 -c "import json,sys; d=json.load(sys.stdin); assert any(s.get('codec_type')=='video' for s in d.get('streams',[])), 'no video stream'"; then
    echo "  [FAIL] shot_${i}.mp4 has no video stream"
    FAIL=$((FAIL + 1))
    FAILED_SHOTS+=("shot_${i}.mp4:NO_VIDEO_STREAM")
    continue
  fi

  # Extract video info
  video_info=$(echo "$probe_json" | python3 -c "
import json,sys
d=json.load(sys.stdin)
v=[s for s in d.get('streams',[]) if s.get('codec_type')=='video']
if v:
    s=v[0]
    print(s.get('codec_name','unknown'), s.get('width',0), s.get('height',0), s.get('duration','unknown'))
else:
    print('none 0 0 unknown')
")
  codec=$(echo "$video_info" | awk '{print $1}')
  width=$(echo "$video_info" | awk '{print $2}')
  height=$(echo "$video_info" | awk '{print $3}')
  dur=$(echo "$video_info" | awk '{print $4}')

  echo "  codec=$codec  ${width}x${height}  dur=${dur}s"

  # Duration check (2–15 seconds — reject too-short or excessively long clips)
  dur_int=$(python3 -c "
try:
    v=float('${dur}')
    print(int(v))
except Exception:
    print(0)
" 2>/dev/null || echo 0)
  if [[ "$dur_int" -lt 2 || "$dur_int" -gt 15 ]]; then
    echo "  [FAIL] shot_${i}.mp4 duration ${dur}s out of accepted range (must be 2–15s)"
    FAIL=$((FAIL + 1))
    FAILED_SHOTS+=("shot_${i}.mp4:DURATION_OUT_OF_RANGE:${dur}s")
    continue
  fi

  # Width > 0
  if [[ "$width" -eq 0 ]]; then
    echo "  [FAIL] shot_${i}.mp4 width=0"
    FAIL=$((FAIL + 1))
    FAILED_SHOTS+=("shot_${i}.mp4:ZERO_WIDTH")
    continue
  fi

  # Vertical aspect check (height >= width)
  if [[ "$height" -lt "$width" ]]; then
    echo "  [WARN] shot_${i}.mp4 appears landscape (${width}x${height}) — expected vertical 9:16"
    echo "  [WARN] Importing anyway — verify after render"
  fi

  sha=$(shasum -a 256 "$src_file" | awk '{print $1}')
  echo "  sha256=$sha"

  # Duplicate hash check across shots
  if grep -q "^$sha " "$HASH_REGISTRY" 2>/dev/null; then
    prev_shot=$(grep "^$sha " "$HASH_REGISTRY" | awk '{print $2}')
    echo "  [FAIL] shot_${i}.mp4 is identical to $prev_shot (DUPLICATE_HASH — same file placed twice)"
    FAIL=$((FAIL + 1))
    FAILED_SHOTS+=("shot_${i}.mp4:DUPLICATE_HASH:${prev_shot}")
    continue
  fi
  echo "$sha shot_${i}.mp4" >> "$HASH_REGISTRY"

  # Not identical to the fallback title-card cut (real generated clips only)
  if [[ -n "$FALLBACK_SHA" && "$sha" == "$FALLBACK_SHA" ]]; then
    echo "  [FAIL] shot_${i}.mp4 is identical to fallback_cut.mp4 — real AI-generated clips only"
    FAIL=$((FAIL + 1))
    FAILED_SHOTS+=("shot_${i}.mp4:IS_FALLBACK_CUT")
    continue
  fi

  # Copy to clips/
  cp "$src_file" "$dst_file"

  # Verify copy
  if [[ ! -f "$dst_file" ]]; then
    echo "  [FAIL] Copy failed — $dst_file not found after copy"
    FAIL=$((FAIL + 1))
    FAILED_SHOTS+=("shot_${i}.mp4:COPY_FAILED")
    continue
  fi

  dst_size=$(stat -f%z "$dst_file" 2>/dev/null || stat -c%s "$dst_file" 2>/dev/null || echo 0)
  if [[ "$dst_size" -eq 0 ]]; then
    echo "  [FAIL] Copy produced empty file at $dst_file"
    FAIL=$((FAIL + 1))
    FAILED_SHOTS+=("shot_${i}.mp4:COPY_EMPTY")
    continue
  fi

  echo "  [OK] Imported shot_${i}.mp4 (${size} bytes → clips/)"
  PASS=$((PASS + 1))
  PASSED_SHOTS+=("shot_${i}.mp4")
done

echo ""
echo "=== Import Summary ==="
echo "  Passed: $PASS / 12"
echo "  Failed: $FAIL"
echo "  Missing: $MISSING"
echo ""

# Determine status
if [[ $PASS -eq 12 && $FAIL -eq 0 && $MISSING -eq 0 ]]; then
  STATUS="IMPORT_READY"
  echo "STATUS: IMPORT_READY — all 12 clips verified. Ready to render."
elif [[ $PASS -gt 0 ]]; then
  STATUS="PARTIAL_IMPORT"
  echo "STATUS: PARTIAL_IMPORT — $PASS of 12 clips imported."
  echo "Missing clips:"
  for m in "${MISSING_SHOTS[@]:-}"; do [[ -n "$m" ]] && echo "  - $m"; done
  echo "Failed clips:"
  for f in "${FAILED_SHOTS[@]:-}"; do [[ -n "$f" ]] && echo "  - $f"; done
  echo ""
  echo "Final render is NOT allowed until all 12 clips pass."
else
  STATUS="NO_CLIPS"
  echo "STATUS: NO_CLIPS — no clips imported."
fi

# Write markdown report
cat > "$REPORT_MD" << REPEOF
# Free Clip Import Report

**Status:** $STATUS
**Passed:** $PASS / 12
**Failed:** $FAIL
**Missing:** $MISSING
**Date:** $(date '+%Y-%m-%d %H:%M')

## Passed Clips

$(for f in "${PASSED_SHOTS[@]:-}"; do [[ -n "$f" ]] && echo "- $f" || true; done)

## Missing Clips

$(for f in "${MISSING_SHOTS[@]:-}"; do [[ -n "$f" ]] && echo "- $f" || true; done)

## Failed Clips

$(for f in "${FAILED_SHOTS[@]:-}"; do [[ -n "$f" ]] && echo "- $f" || true; done)
REPEOF

# Write JSON report
python3 - << PYEOF
import json
passed = [x for x in "${PASSED_SHOTS[*]:-}".split() if x]
failed = [x for x in "${FAILED_SHOTS[*]:-}".split() if x]
missing = [x for x in "${MISSING_SHOTS[*]:-}".split() if x]
result = {
    "status": "$STATUS",
    "passed": $PASS,
    "failed": $FAIL,
    "missing": $MISSING,
    "passed_clips": passed,
    "failed_clips": failed,
    "missing_clips": missing
}
with open("$REPORT_JSON", "w") as f:
    json.dump(result, f, indent=2)
print("  [OK] Report written: $REPORT_JSON")
PYEOF

echo "  [OK] Report written: $REPORT_MD"
echo ""

if [[ "$STATUS" == "IMPORT_READY" ]]; then
  echo "NEXT STEP: npm run free-movie:render-final"
elif [[ "$STATUS" == "PARTIAL_IMPORT" || "$STATUS" == "NO_CLIPS" ]]; then
  echo "NEXT STEP: Generate missing clips, place in manual_imports/, re-run this script."
  echo "OR run: npm run free-movie:fallback-cut (for stills-based fallback)"
  exit 1
fi
