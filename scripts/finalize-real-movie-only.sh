#!/usr/bin/env bash
# Finalize the real Last Fare — Episode 1 final film.
# Usage: bash scripts/finalize-real-movie-only.sh --confirm
# GATES: requires all 12 real manually generated clips in manual_imports/.
# Will NOT produce a final if clips are missing or import fails.
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  echo ""
  echo "This script finalizes the real Last Fare movie."
  echo "It requires all 12 real AI-generated clips in:"
  echo "  /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports/"
  echo ""
  echo "If clips are missing, status is NOT_READY_FOR_FINAL_UPLOAD."
  exit 1
fi

MANUAL_IMPORTS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports"
FINAL_REAL="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/final_real/final.mp4"
FALLBACK_CUT="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/fallback_free/fallback_cut.mp4"
IMPORT_JSON="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/qa/free_clip_import_report.json"

echo "=== CinemaOS Real Movie Finalization ==="
echo ""

# ── Gate 1: All 12 clips must exist in manual_imports/ ───────────────────────
echo "Checking for 12 real clips in manual_imports/ ..."
MISSING_CLIPS=()
FOUND=0

for i in 01 02 03 04 05 06 07 08 09 10 11 12; do
  clip="$MANUAL_IMPORTS/shot_${i}.mp4"
  if [[ -f "$clip" ]]; then
    FOUND=$((FOUND + 1))
    echo "  [FOUND] shot_${i}.mp4"
  else
    MISSING_CLIPS+=("shot_${i}.mp4")
    echo "  [MISSING] shot_${i}.mp4"
  fi
done

echo ""
echo "  Found: $FOUND / 12"

if [[ ${#MISSING_CLIPS[@]} -gt 0 ]]; then
  echo ""
  echo "STATUS: NOT_READY_FOR_FINAL_UPLOAD"
  echo ""
  echo "Missing clips (${#MISSING_CLIPS[@]}):"
  for m in "${MISSING_CLIPS[@]}"; do echo "  - $m"; done
  echo ""
  echo "Generate the missing clips using free AI video tools:"
  echo "  Kling:   klingai.com"
  echo "  Hailuo:  hailuoai.com"
  echo "  Runway:  runwayml.com"
  echo "  Pika:    pika.art"
  echo ""
  echo "Prompts: free_generation_pack/ultra_prompts/MASTER_COPY_PASTE_SHEET.md"
  echo "QA:      free_generation_pack/ultra_prompts/SHOT_QA_CHECKLIST.md"
  echo "See:     docs/REAL_CLIP_GENERATION_TODO.md"
  exit 1
fi

echo "  All 12 clips found. Proceeding to import verification."
echo ""

# ── Gate 2: import verification ───────────────────────────────────────────────
echo "Running import verification..."
npm run free-movie:import-clips -- --confirm

if [[ ! -f "$IMPORT_JSON" ]]; then
  echo "[FAIL] Import JSON report not found: $IMPORT_JSON"
  exit 1
fi

import_status=$(python3 -c "import json; d=json.load(open('$IMPORT_JSON')); print(d.get('status','UNKNOWN'))")
echo ""
echo "  Import status: $import_status"

if [[ "$import_status" != "IMPORT_READY" ]]; then
  echo ""
  echo "STATUS: NOT_READY_FOR_FINAL_UPLOAD"
  echo ""
  echo "Import failed — status is '$import_status', not IMPORT_READY."
  echo "Check the report for which clips failed:"
  echo "  cat /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/qa/free_clip_import_report.md"
  exit 1
fi

echo ""
echo "  Import: IMPORT_READY. Proceeding to render."
echo ""

# ── Gate 3: render final ──────────────────────────────────────────────────────
echo "Rendering final_real/final.mp4..."
npm run free-movie:render-final -- --confirm

# ── Gate 4: verify final output ───────────────────────────────────────────────
echo ""
echo "Verifying final_real/final.mp4..."

if [[ ! -f "$FINAL_REAL" ]]; then
  echo "[FAIL] final_real/final.mp4 was not created."
  exit 1
fi

if [[ ! -s "$FINAL_REAL" ]]; then
  echo "[FAIL] final_real/final.mp4 exists but is empty."
  exit 1
fi

probe=$(ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,width,height \
  -of default=noprint_wrappers=1 "$FINAL_REAL" 2>/dev/null)
codec=$(echo "$probe" | grep codec_name | cut -d= -f2)
width=$(echo "$probe" | grep "^width=" | cut -d= -f2)
height=$(echo "$probe" | grep "^height=" | cut -d= -f2)

if [[ "$codec" != "h264" ]]; then
  echo "[FAIL] final_real/final.mp4 codec is '$codec', expected h264."
  exit 1
fi

if [[ "${width:-0}" -lt 1000 ]]; then
  echo "[FAIL] final_real/final.mp4 width=$width — too small or unreadable."
  exit 1
fi

# Guard: must not be identical to the fallback cut
final_sha=$(shasum -a 256 "$FINAL_REAL" | awk '{print $1}')
if [[ -f "$FALLBACK_CUT" ]]; then
  fallback_sha=$(shasum -a 256 "$FALLBACK_CUT" | awk '{print $1}')
  if [[ "$final_sha" == "$fallback_sha" ]]; then
    echo "[FAIL] final_real/final.mp4 is identical to fallback_cut.mp4 — not a real render."
    exit 1
  fi
fi

fsize=$(du -sh "$FINAL_REAL" | cut -f1)
dur_probe=$(ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1 "$FINAL_REAL" 2>/dev/null | cut -d= -f2)

echo "  codec:    $codec"
echo "  size:     ${width}x${height}"
echo "  duration: ${dur_probe}s"
echo "  file:     $fsize"
echo "  sha256:   $final_sha"
echo ""
echo "  final_real/final.mp4: VERIFIED"
echo ""

# ── Gate 5: create real YouTube pack ─────────────────────────────────────────
echo "Creating YouTube delivery pack (real final source)..."
npm run free-movie:youtube-pack -- --confirm

# ── Rename pack to FINAL (real) ───────────────────────────────────────────────
YT_PACK="/Users/user/CinemaOS/projects/last_fare_ep1/youtube_delivery_pack"
PROOF_FILE="$YT_PACK/Last_Fare_Episode_1_FALLBACK_PROOF_OF_CONCEPT.mp4"
if [[ -f "$PROOF_FILE" ]]; then
  rm -f "$PROOF_FILE"
  echo "  [OK] Removed fallback proof-of-concept file from pack."
fi

echo ""
echo "=== FINALIZATION COMPLETE ==="
echo ""
echo "STATUS: READY"
echo ""
echo "The real final film exists and has been verified:"
echo "  $FINAL_REAL"
echo ""
echo "YouTube delivery pack:"
echo "  $YT_PACK"
echo ""
echo "NEXT STEP: Upload Last_Fare_Episode_1_FINAL.mp4 manually via studio.youtube.com"
echo "See: docs/YOUTUBE_UPLOAD_OPERATOR_GUIDE.md"
