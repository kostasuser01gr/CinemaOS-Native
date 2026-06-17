#!/usr/bin/env bash
# CinemaOS — Generate Local Test Clip
# Usage: bash scripts/local-generate-test-clip.sh --confirm
# Attempts ONE minimal test video using the local ComfyUI stack.
# Exits LOCAL_GENERATION_BLOCKED if no model or server is available.
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  echo ""
  echo "Generates a single test clip using local ComfyUI to verify the stack."
  echo "Output: /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/local_generated/test_clip.mp4"
  exit 1
fi

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
COMFYUI_ROOT="/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI"
VENV="$COMFYUI_ROOT/.venv"
OUTPUT_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/local_generated"
OUTPUT_FILE="$OUTPUT_DIR/test_clip.mp4"
WORKFLOW_TMP="/tmp/cinemaos_test_workflow.json"

mkdir -p "$OUTPUT_DIR"

echo "=== CinemaOS Local Test Clip Generation ==="
echo ""

# ── Check ComfyUI server ──────────────────────────────────────────────────────
if ! curl -s --max-time 3 http://127.0.0.1:8188/system_stats >/dev/null 2>&1; then
  echo "[FAIL] ComfyUI server not running."
  echo ""
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo ""
  echo "Start ComfyUI first:"
  echo "  npm run local-video:start"
  exit 1
fi
echo "[OK] ComfyUI server running"

# ── Check for a video model ───────────────────────────────────────────────────
MODEL_DIR="$COMFYUI_ROOT/models/video_models"
CHECKPOINT_DIR="$COMFYUI_ROOT/models/checkpoints"

LTXV_MODEL=$(find "$MODEL_DIR" -maxdepth 1 -name "ltx*" -o -name "LTX*" 2>/dev/null | head -1 || true)
SVD_MODEL=$(find "$CHECKPOINT_DIR" -maxdepth 1 -name "svd*" -o -name "SVD*" 2>/dev/null | head -1 || true)

if [[ -z "$LTXV_MODEL" && -z "$SVD_MODEL" ]]; then
  echo ""
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo ""
  echo "No video model found. Install one:"
  echo ""
  echo "  LTX-Video (~9GB, recommended):"
  echo "    python3 -c \""
  echo "    from huggingface_hub import hf_hub_download"
  echo "    hf_hub_download("
  echo "      repo_id='Lightricks/LTX-Video',"
  echo "      filename='ltx-video-2b-v0.9.5.safetensors',"
  echo "      local_dir='$MODEL_DIR/'"
  echo "    )\""
  echo ""
  echo "See docs/LOCAL_FREE_VIDEO_MODEL_MATRIX.md for all options."
  exit 1
fi

if [[ -n "$LTXV_MODEL" ]]; then
  SELECTED_MODEL="ltxv"
  MODEL_PATH="$LTXV_MODEL"
  echo "[OK] Found LTX-Video model: $(basename "$MODEL_PATH")"
elif [[ -n "$SVD_MODEL" ]]; then
  SELECTED_MODEL="svd"
  MODEL_PATH="$SVD_MODEL"
  echo "[OK] Found SVD model: $(basename "$MODEL_PATH")"
fi

# ── Build minimal test workflow ───────────────────────────────────────────────
echo "Building test workflow (3-second ambient test, 576x1024 vertical) ..."

python3 "$REPO_ROOT/scripts/local-video-workflow-builder.py" \
  --shot 07 \
  --model "$SELECTED_MODEL" \
  --output "$WORKFLOW_TMP"

echo "[OK] Workflow written: $WORKFLOW_TMP"
echo ""

# ── Submit to ComfyUI ─────────────────────────────────────────────────────────
echo "Submitting to ComfyUI (this may take several minutes on Apple Silicon) ..."
echo ""

python3 "$REPO_ROOT/scripts/local-comfyui-submit.py" \
  --workflow "$WORKFLOW_TMP" \
  --output-dir "$OUTPUT_DIR" \
  --timeout 600

# ── Find generated file ───────────────────────────────────────────────────────
GEN_FILE=$(find "$OUTPUT_DIR" -maxdepth 1 -name "cinemaos_shot_07*.mp4" -newer "$WORKFLOW_TMP" 2>/dev/null | head -1 || true)

if [[ -z "$GEN_FILE" ]]; then
  echo ""
  echo "[FAIL] No output file found in $OUTPUT_DIR"
  echo ""
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo "Check ComfyUI logs and the UI at http://127.0.0.1:8188"
  exit 1
fi

# ── Rename to test_clip.mp4 ───────────────────────────────────────────────────
cp "$GEN_FILE" "$OUTPUT_FILE"

# ── ffprobe ───────────────────────────────────────────────────────────────────
echo ""
echo "Verifying test_clip.mp4 ..."
probe=$(ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,width,height \
  -show_entries format=duration \
  -of default=noprint_wrappers=1 "$OUTPUT_FILE" 2>/dev/null || echo "")

codec=$(echo "$probe" | grep codec_name= | cut -d= -f2)
width=$(echo "$probe" | grep "^width=" | cut -d= -f2)
height=$(echo "$probe" | grep "^height=" | cut -d= -f2)
duration=$(echo "$probe" | grep "^duration=" | cut -d= -f2)

echo "  codec: $codec"
echo "  dimensions: ${width}x${height}"
echo "  duration: ${duration}s"

if [[ "$codec" == "h264" && "${width:-0}" -ge 400 ]]; then
  echo ""
  echo "STATUS: LOCAL_DRAFT_READY"
  echo ""
  echo "[OK] test_clip.mp4 generated and verified:"
  echo "  $OUTPUT_FILE"
  echo ""
  echo "Next: npm run local-video:generate-all"
else
  echo ""
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo "[FAIL] Generated file failed ffprobe verification"
  echo "  codec=$codec width=$width — expected h264 and width >= 400"
  exit 1
fi
