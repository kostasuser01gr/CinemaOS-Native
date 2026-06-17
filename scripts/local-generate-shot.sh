#!/usr/bin/env bash
# CinemaOS — Generate a Single Shot Locally
# Usage: bash scripts/local-generate-shot.sh --confirm --shot 01 [--ref-image /path/to/ref.png]
# Uses the correct prompt from free_generation_pack and generates via local ComfyUI.
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm --shot XX [--ref-image /path/to/ref.png]"
  echo ""
  echo "  --shot XX        Shot number 01–12"
  echo "  --ref-image      Optional reference image for SVD/i2v shots"
  exit 1
fi

# ── Parse args ────────────────────────────────────────────────────────────────
SHOT_ID=""
REF_IMAGE=""
shift  # skip --confirm

while [[ $# -gt 0 ]]; do
  case "$1" in
    --shot) SHOT_ID="${2:-}"; shift 2 ;;
    --ref-image) REF_IMAGE="${2:-}"; shift 2 ;;
    *) echo "[WARN] Unknown argument: $1"; shift ;;
  esac
done

if [[ -z "$SHOT_ID" ]]; then
  echo "[ERROR] --shot is required (e.g. --shot 01)"
  exit 1
fi

SHOT_PADDED=$(printf "%02d" "$SHOT_ID" 2>/dev/null || echo "$SHOT_ID")

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
COMFYUI_ROOT="/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI"
FREE_PACK="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/free_generation_pack"
OUTPUT_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/local_generated"
MANUAL_IMPORTS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports"
FINAL_OUTPUT="$MANUAL_IMPORTS/shot_${SHOT_PADDED}.mp4"
LOCAL_OUTPUT="$OUTPUT_DIR/shot_${SHOT_PADDED}.mp4"
WORKFLOW_TMP="/tmp/cinemaos_shot_${SHOT_PADDED}_workflow.json"

mkdir -p "$OUTPUT_DIR" "$MANUAL_IMPORTS"

echo "=== CinemaOS Local Shot Generation: shot_${SHOT_PADDED} ==="
echo ""

# ── Check server ──────────────────────────────────────────────────────────────
if ! curl -s --max-time 3 http://127.0.0.1:8188/system_stats >/dev/null 2>&1; then
  echo "[FAIL] ComfyUI server not running — start with: npm run local-video:start"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi

# ── Prompt file ───────────────────────────────────────────────────────────────
PROMPT_FILE="$FREE_PACK/ultra_prompts/shot_${SHOT_PADDED}_ultra.txt"
if [[ -f "$PROMPT_FILE" ]]; then
  echo "[OK] Prompt: $PROMPT_FILE"
else
  echo "[WARN] Prompt file not found: $PROMPT_FILE"
  echo "  Using built-in prompt from workflow builder"
fi

# ── Build workflow ────────────────────────────────────────────────────────────
BUILD_ARGS="--shot $SHOT_PADDED --output $WORKFLOW_TMP"
if [[ -n "$REF_IMAGE" && -f "$REF_IMAGE" ]]; then
  BUILD_ARGS="$BUILD_ARGS --model svd --ref-image $REF_IMAGE"
  echo "[OK] Using SVD with reference image: $REF_IMAGE"
else
  BUILD_ARGS="$BUILD_ARGS --model auto"
fi

python3 "$REPO_ROOT/scripts/local-video-workflow-builder.py" $BUILD_ARGS
echo "[OK] Workflow built: $WORKFLOW_TMP"
echo ""

# ── Submit ────────────────────────────────────────────────────────────────────
echo "Submitting to ComfyUI ..."
python3 "$REPO_ROOT/scripts/local-comfyui-submit.py" \
  --workflow "$WORKFLOW_TMP" \
  --output-dir "$OUTPUT_DIR" \
  --timeout 900

# ── Find output ───────────────────────────────────────────────────────────────
GEN_FILE=$(find "$OUTPUT_DIR" -maxdepth 1 -name "cinemaos_shot_${SHOT_PADDED}*.mp4" -newer "$WORKFLOW_TMP" 2>/dev/null | head -1 || true)

if [[ -z "$GEN_FILE" ]]; then
  echo ""
  echo "[FAIL] No output generated for shot_${SHOT_PADDED}"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi

# ── ffprobe ───────────────────────────────────────────────────────────────────
probe=$(ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,width,height \
  -show_entries format=duration \
  -of default=noprint_wrappers=1 "$GEN_FILE" 2>/dev/null || echo "")

codec=$(echo "$probe" | grep codec_name= | cut -d= -f2)
width=$(echo "$probe" | grep "^width=" | cut -d= -f2)
duration=$(echo "$probe" | grep "^duration=" | cut -d= -f2 | cut -d. -f1)

echo "  codec: $codec | width: $width | duration: ${duration}s"

if [[ "$codec" != "h264" || "${width:-0}" -lt 400 ]]; then
  echo "[FAIL] ffprobe failed — generated clip is not valid h264"
  exit 1
fi

if [[ "${duration:-0}" -lt 2 || "${duration:-0}" -gt 15 ]]; then
  echo "[FAIL] Duration ${duration}s is out of range (2–15s)"
  exit 1
fi

# ── Copy to local_generated and manual_imports ────────────────────────────────
cp "$GEN_FILE" "$LOCAL_OUTPUT"
cp "$GEN_FILE" "$FINAL_OUTPUT"

echo ""
echo "[OK] shot_${SHOT_PADDED}.mp4 generated and copied to:"
echo "  Local:  $LOCAL_OUTPUT"
echo "  Import: $FINAL_OUTPUT"
echo ""
echo "STATUS: LOCAL_DRAFT_READY"
