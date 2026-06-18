#!/usr/bin/env bash
# CinemaOS — Continue Sequential Local Shot Generation
# Waits for any in-progress shot (via optional --wait-prompt-id), imports it,
# then generates remaining local shots sequentially in safe 33-frame mode.
#
# Usage:
#   # With shot_02 still in queue:
#   bash scripts/local-continue-generation.sh --confirm \
#     --wait-prompt-id 6d304600-cefc-468d-91b5-15767021b730 \
#     --wait-shot 02
#
#   # Start fresh from shot_03 (shot_02 already imported):
#   bash scripts/local-continue-generation.sh --confirm --start-from 03
#
# Local shots to generate (non-face shots only):
#   02 03 04 07 08 09 11 12
# Face-critical shots (manual/free-tier only):
#   01 05 06 10
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MANUAL_IMPORTS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports"
LOCAL_GEN="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/local_generated"
COMFYUI_OUTPUT="/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/output"

# Defaults
WAIT_PROMPT_ID=""
WAIT_SHOT=""
START_FROM="02"
CONFIRMED=0

# Parse args
while [[ $# -gt 0 ]]; do
  case "$1" in
    --confirm) CONFIRMED=1 ;;
    --wait-prompt-id) WAIT_PROMPT_ID="$2"; shift ;;
    --wait-shot) WAIT_SHOT="$2"; shift ;;
    --start-from) START_FROM="$2"; shift ;;
    *) echo "[ERROR] Unknown arg: $1"; exit 1 ;;
  esac
  shift
done

if [[ "$CONFIRMED" != "1" ]]; then
  echo "Usage: $0 --confirm [--wait-prompt-id <uuid> --wait-shot <NN>] [--start-from <NN>]"
  echo ""
  echo "Waits for in-progress shot then generates local shots sequentially (33 frames each)."
  echo "Local shots: 02 03 04 07 08 09 11 12"
  echo "Manual (face) shots: 01 05 06 10 — NOT generated here"
  exit 1
fi

# Local non-face shots only
LOCAL_SHOTS="02 03 04 07 08 09 11 12"

echo "=== CinemaOS Sequential Local Shot Generation ==="
echo "  Local shots target: $LOCAL_SHOTS"
echo "  Face shots (01 05 06 10) require manual free-tier generation — skipped here"
echo ""

# ── Pre-flight ────────────────────────────────────────────────────────────────
if ! curl -s --max-time 3 http://127.0.0.1:8188/system_stats >/dev/null 2>&1; then
  echo "[FAIL] ComfyUI not running"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi
echo "[OK] ComfyUI UP"
echo ""

# ── Wait for in-progress shot if requested ────────────────────────────────────
if [[ -n "$WAIT_PROMPT_ID" && -n "$WAIT_SHOT" ]]; then
  WAIT_SHOT_PADDED=$(printf "%02d" "$WAIT_SHOT")
  echo "── Waiting for shot_${WAIT_SHOT_PADDED} (prompt: ${WAIT_PROMPT_ID:0:16}...) ──────────────────────────────"
  echo "   Timeout: 14400s (4h). Shot will complete ~13:20 EEST from 09:15 start."

  # Check if already imported
  if [[ -f "$MANUAL_IMPORTS/shot_${WAIT_SHOT_PADDED}.mp4" ]]; then
    echo "[SKIP] shot_${WAIT_SHOT_PADDED}.mp4 already in manual_imports — skipping wait"
  else
    # First try retrieve (might already be complete)
    echo "  Trying retrieve now..."
    if python3 "$REPO_ROOT/scripts/local-comfyui-retrieve.py" \
        --prompt-id "$WAIT_PROMPT_ID" \
        --output-dir "$LOCAL_GEN" \
        --timeout 14400 2>&1; then

      # Find the output file
      GEN_FILE=$(find "$LOCAL_GEN" -maxdepth 1 -name "cinemaos_shot_${WAIT_SHOT_PADDED}*.mp4" \
        2>/dev/null | sort | tail -1 || true)

      if [[ -z "$GEN_FILE" ]]; then
        # Check ComfyUI output dir directly
        GEN_FILE=$(find "$COMFYUI_OUTPUT" -maxdepth 1 -name "cinemaos_shot_${WAIT_SHOT_PADDED}*.mp4" \
          2>/dev/null | sort | tail -1 || true)
      fi

      if [[ -n "$GEN_FILE" ]]; then
        echo "[OK] Retrieved: $GEN_FILE"
        bash "$REPO_ROOT/scripts/local-import-shot.sh" --shot "$WAIT_SHOT_PADDED" --source "$GEN_FILE"
      else
        echo "[WARN] Retrieve succeeded but no output file found — check ComfyUI output"
        echo "  Expected: $LOCAL_GEN/cinemaos_shot_${WAIT_SHOT_PADDED}_*.mp4"
        echo "  Or: $COMFYUI_OUTPUT/cinemaos_shot_${WAIT_SHOT_PADDED}_*.mp4"
      fi
    else
      echo "[FAIL] Retrieval failed or timed out for shot_${WAIT_SHOT_PADDED}"
      echo "STATUS: SHOT_GENERATION_TIMEOUT"
      echo ""
      echo "Manual retrieval command:"
      echo "  python3 scripts/local-comfyui-retrieve.py --prompt-id $WAIT_PROMPT_ID --output-dir $LOCAL_GEN"
      exit 1
    fi
  fi
  echo ""
fi

# ── Sequential generation ─────────────────────────────────────────────────────
START_PAD=$(printf "%02d" "$START_FROM")
GENERATED=0
SKIPPED=0
FAILED=0

for SHOT in $LOCAL_SHOTS; do
  SHOT_PAD=$(printf "%02d" "$SHOT")

  # Skip shots before start-from
  if [[ "$SHOT_PAD" < "$START_PAD" ]]; then
    continue
  fi

  echo "══════════════════════════════════════════"
  echo "Shot ${SHOT_PAD} / local"
  echo ""

  # Check if already imported and valid
  DEST="$MANUAL_IMPORTS/shot_${SHOT_PAD}.mp4"
  if [[ -f "$DEST" && -s "$DEST" ]]; then
    PROBE=$(ffprobe -v error -show_entries format=duration:stream=codec_name,width \
      -of default=noprint_wrappers=1 "$DEST" 2>/dev/null || echo "PROBE_FAILED")
    CODEC=$(echo "$PROBE" | grep "^codec_name=" | cut -d= -f2)
    DUR=$(echo "$PROBE" | grep "^duration=" | cut -d= -f2)
    DUR_INT=$(echo "$DUR" | cut -d. -f1)
    if [[ "$CODEC" == "h264" && "${DUR_INT:-0}" -ge 2 ]]; then
      echo "[SKIP] shot_${SHOT_PAD}.mp4 already imported (h264, ${DUR}s)"
      SKIPPED=$((SKIPPED + 1))
      continue
    else
      echo "[WARN] Existing shot_${SHOT_PAD}.mp4 failed gate (codec=$CODEC, dur=$DUR) — regenerating"
      mkdir -p "$LOCAL_GEN/rejected"
      mv "$DEST" "$LOCAL_GEN/rejected/shot_${SHOT_PAD}_rejected_$(date '+%Y%m%d_%H%M%S').mp4"
    fi
  fi

  # Generate
  echo "Generating shot_${SHOT_PAD} (33 frames @ 480×848, 15 steps, comfy attn + VAE tiling)..."
  if bash "$REPO_ROOT/scripts/local-generate-shot.sh" --confirm --shot "$SHOT_PAD" 2>&1; then
    echo "[OK] shot_${SHOT_PAD} generated and imported"
    GENERATED=$((GENERATED + 1))
  else
    echo "[FAIL] shot_${SHOT_PAD} generation failed"
    FAILED=$((FAILED + 1))
    echo "  Continuing to next shot..."
    continue
  fi

  echo ""

  # Readiness check after each shot
  READY_COUNT=$(find "$MANUAL_IMPORTS" -maxdepth 1 -name "shot_*.mp4" 2>/dev/null | wc -l | tr -d ' ')
  echo "  Real clips in manual_imports: ${READY_COUNT} / 12"
  echo ""
done

echo "══════════════════════════════════════════"
echo "Local generation complete"
echo "  Generated: $GENERATED"
echo "  Skipped (already valid): $SKIPPED"
echo "  Failed: $FAILED"
echo ""

READY_COUNT=$(find "$MANUAL_IMPORTS" -maxdepth 1 -name "shot_*.mp4" 2>/dev/null | wc -l | tr -d ' ')
echo "Real clips in manual_imports: ${READY_COUNT} / 12"

if [[ "$READY_COUNT" -ge 8 ]]; then
  echo ""
  echo "8+ local shots done. Still need face shots 01, 05, 06, 10 via free-tier web tools."
  echo "Then run: npm run free-movie:check-readiness"
fi

if [[ "$READY_COUNT" -eq 12 ]]; then
  echo ""
  echo "All 12 clips exist! Run: npm run free-movie:finalize-real-only -- --confirm"
fi
