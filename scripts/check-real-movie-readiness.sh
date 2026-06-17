#!/usr/bin/env bash
# CinemaOS — Check Real Movie Readiness
# Usage: bash scripts/check-real-movie-readiness.sh --confirm
# Reports exact clip count, missing files, fallback/final status, and readiness.
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  echo ""
  echo "Counts real clips in manual_imports/, checks final render and fallback."
  echo "Does NOT generate or render anything."
  exit 1
fi

MANUAL_IMPORTS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports"
FINAL_REAL="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/final_real/final.mp4"
FALLBACK_CUT="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/fallback_free/fallback_cut.mp4"
YT_PACK="/Users/user/CinemaOS/projects/last_fare_ep1/youtube_delivery_pack"
TODO_DOC="/Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native/docs/REAL_CLIP_GENERATION_TODO.md"

echo "=== CinemaOS Real Movie Readiness Check ==="
echo ""
echo "Manual imports folder: $MANUAL_IMPORTS"
echo ""

# ── Count clips ───────────────────────────────────────────────────────────────
FOUND=0
MISSING=()

for i in 01 02 03 04 05 06 07 08 09 10 11 12; do
  clip="$MANUAL_IMPORTS/shot_${i}.mp4"
  if [[ -f "$clip" ]]; then
    SIZE=$(ls -lh "$clip" | awk '{print $5}')
    echo "  [FOUND]   shot_${i}.mp4 ($SIZE)"
    FOUND=$((FOUND + 1))
  else
    echo "  [MISSING] shot_${i}.mp4"
    MISSING+=("shot_${i}.mp4")
  fi
done

echo ""
echo "Real clips: $FOUND / 12"
echo ""

# ── Fallback ──────────────────────────────────────────────────────────────────
if [[ -f "$FALLBACK_CUT" ]]; then
  FALLBACK_SIZE=$(ls -lh "$FALLBACK_CUT" | awk '{print $5}')
  echo "Fallback cut: EXISTS ($FALLBACK_SIZE) — proof-of-concept title-card only"
else
  echo "Fallback cut: NOT FOUND"
fi

# ── Final real ────────────────────────────────────────────────────────────────
FINAL_EXISTS=false
if [[ -f "$FINAL_REAL" ]]; then
  FINAL_SIZE=$(ls -lh "$FINAL_REAL" | awk '{print $5}')
  echo "final_real/final.mp4: EXISTS ($FINAL_SIZE)"
  # ffprobe it
  probe=$(ffprobe -v error -select_streams v:0 \
    -show_entries stream=codec_name,width,height \
    -show_entries format=duration \
    -of default=noprint_wrappers=1 "$FINAL_REAL" 2>/dev/null || echo "")
  codec=$(echo "$probe" | grep codec_name= | cut -d= -f2)
  width=$(echo "$probe" | grep "^width=" | cut -d= -f2)
  duration=$(echo "$probe" | grep "^duration=" | cut -d= -f2)
  echo "  codec: $codec | width: $width | duration: ${duration}s"
  if [[ "$codec" == "h264" && "${width:-0}" -ge 1000 ]]; then
    echo "  ffprobe: PASS"
    FINAL_EXISTS=true
  else
    echo "  ffprobe: FAIL (bad codec or dimensions)"
  fi
else
  echo "final_real/final.mp4: NOT FOUND"
fi

# ── YouTube pack ──────────────────────────────────────────────────────────────
echo ""
if [[ -f "$YT_PACK/Last_Fare_Episode_1_FINAL.mp4" ]]; then
  echo "YouTube pack: REAL_FINAL (Last_Fare_Episode_1_FINAL.mp4 exists)"
  PACK_TYPE="REAL_FINAL"
elif [[ -f "$YT_PACK/Last_Fare_Episode_1_FALLBACK_PROOF_OF_CONCEPT.mp4" ]]; then
  echo "YouTube pack: FALLBACK_PROOF (proof-of-concept only — NOT for final upload)"
  PACK_TYPE="FALLBACK_PROOF"
else
  echo "YouTube pack: NONE"
  PACK_TYPE="NONE"
fi

# ── Status ────────────────────────────────────────────────────────────────────
echo ""
echo "─────────────────────────────────────────"
if $FINAL_EXISTS; then
  STATUS="READY"
elif [[ "$FOUND" -eq 12 ]]; then
  STATUS="READY_CANDIDATE"
elif [[ "$FOUND" -gt 0 ]]; then
  STATUS="PARTIAL_IMPORT"
else
  STATUS="NOT_READY_FOR_FINAL_UPLOAD"
fi

echo "STATUS: $STATUS"
echo "─────────────────────────────────────────"
echo ""

case "$STATUS" in
  READY)
    echo "The real final film is complete and verified."
    echo "Upload: $YT_PACK/Last_Fare_Episode_1_FINAL.mp4"
    ;;
  READY_CANDIDATE)
    echo "All 12 clips found. Run finalization:"
    echo "  npm run free-movie:finalize-real-only -- --confirm"
    ;;
  PARTIAL_IMPORT)
    echo "Missing ${#MISSING[@]} clips:"
    for m in "${MISSING[@]}"; do echo "  - $m"; done
    echo ""
    echo "Generate missing clips and place in:"
    echo "  $MANUAL_IMPORTS"
    ;;
  NOT_READY_FOR_FINAL_UPLOAD)
    echo "No real clips found."
    echo ""
    echo "Options:"
    echo "  A) Local generation: npm run local-video:generate-all"
    echo "  B) Manual generation: open ~/Desktop/Last_Fare_Generation_Pack/00_START_HERE.md"
    echo ""
    echo "All 12 clips needed: shot_01.mp4 through shot_12.mp4"
    ;;
esac

echo ""
echo "See: $TODO_DOC"
