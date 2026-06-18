#!/usr/bin/env bash
# CinemaOS — Generate Local Test Clip (Wan 2.1 T2V 1.3B)
# Usage: bash scripts/local-generate-test-clip.sh --confirm
# Verifies the local stack (ComfyUI + Wan 2.1 models) with a 2-second test clip.
# Exits LOCAL_GENERATION_BLOCKED or ENCODER_DOWNLOAD_IN_PROGRESS if not ready.
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  echo ""
  echo "Generates a 17-frame (~1s) test clip via Wan 2.1 T2V 1.3B to verify the stack."
  echo "Output: /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/local_generated/test_clip.mp4"
  exit 1
fi

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
COMFYUI_ROOT="/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI"
OUTPUT_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/local_generated"
OUTPUT_FILE="$OUTPUT_DIR/test_clip.mp4"
WORKFLOW_TMP="/tmp/cinemaos_test_workflow.json"

mkdir -p "$OUTPUT_DIR"

echo "=== CinemaOS Local Test Clip Generation (Wan 2.1 T2V 1.3B) ==="
echo ""

# ── Required Wan 2.1 model files ─────────────────────────────────────────────
WAN_UNET="$COMFYUI_ROOT/models/diffusion_models/Wan2_1-T2V-1_3B_bf16.safetensors"
WAN_VAE="$COMFYUI_ROOT/models/vae/Wan2_1_VAE_bf16.safetensors"
WAN_ENCODER="$COMFYUI_ROOT/models/text_encoders/umt5-xxl-enc-fp8_e4m3fn.safetensors"

echo "── Model file verification ───────────────────────────────────────────────────"
if [[ ! -s "$WAN_UNET" ]]; then
  echo "[FAIL] UNet not found or empty: $WAN_UNET"
  echo ""
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo "Download: huggingface_hub.hf_hub_download('kijai/WanVideo_comfy', 'Wan2_1-T2V-1_3B_bf16.safetensors')"
  exit 1
fi
echo "[OK] UNet: $(du -sh "$WAN_UNET" | cut -f1) — $WAN_UNET"

if [[ ! -s "$WAN_VAE" ]]; then
  echo "[FAIL] VAE not found or empty: $WAN_VAE"
  echo ""
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo "Download: huggingface_hub.hf_hub_download('kijai/WanVideo_comfy', 'Wan2_1_VAE_bf16.safetensors')"
  exit 1
fi
echo "[OK] VAE: $(du -sh "$WAN_VAE" | cut -f1) — $WAN_VAE"

if [[ ! -s "$WAN_ENCODER" ]]; then
  echo "[FAIL] Text encoder not found or empty: $WAN_ENCODER"
  echo ""
  # Check if it's still downloading
  if ps aux | grep -v grep | grep -q "download_wan_models"; then
    echo "STATUS: ENCODER_DOWNLOAD_IN_PROGRESS"
    echo ""
    echo "The UMT5 text encoder (6.4GB) is still downloading."
    echo "Re-check later:"
    echo "  bash scripts/local-generate-test-clip.sh --confirm"
  else
    echo "STATUS: LOCAL_GENERATION_BLOCKED"
    echo ""
    echo "Retry download:"
    echo "  source /Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/.venv/bin/activate"
    echo "  python3 -c \""
    echo "  from huggingface_hub import hf_hub_download"
    echo "  hf_hub_download('kijai/WanVideo_comfy', 'umt5-xxl-enc-fp8_e4m3fn.safetensors',"
    echo "    local_dir='/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/models/text_encoders')\""
  fi
  exit 1
fi
echo "[OK] Encoder: $(du -sh "$WAN_ENCODER" | cut -f1) — $WAN_ENCODER"
echo ""

# ── Check ComfyUI server ──────────────────────────────────────────────────────
echo "── Server check ─────────────────────────────────────────────────────────────"
if ! curl -s --max-time 5 http://127.0.0.1:8188/system_stats >/dev/null 2>&1; then
  echo "[FAIL] ComfyUI server not running at http://127.0.0.1:8188"
  echo ""
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo "Start it: npm run local-video:start"
  exit 1
fi
echo "[OK] ComfyUI server running"

# ── Check ffmpeg ──────────────────────────────────────────────────────────────
if ! command -v ffmpeg >/dev/null 2>&1 || ! command -v ffprobe >/dev/null 2>&1; then
  echo "[FAIL] ffmpeg/ffprobe not found"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo "Install: brew install ffmpeg"
  exit 1
fi
echo "[OK] ffmpeg available"
echo ""

# ── Build test clip workflow (17 frames @ 480x848, Wan T2V, comfy attention) ──
echo "── Building test clip workflow ──────────────────────────────────────────────"
echo "Building test clip workflow (Wan 2.1 T2V 1.3B via WanVideoWrapper, 17 frames @ 480×848)..."
python3 "$REPO_ROOT/scripts/local-video-workflow-builder.py" \
  --test-clip \
  --output "$WORKFLOW_TMP" 2>&1
echo "[OK] Workflow written: $WORKFLOW_TMP"
echo ""

# ── Submit to ComfyUI ─────────────────────────────────────────────────────────
echo "── Submitting to ComfyUI ────────────────────────────────────────────────────"
echo "(Wan 2.1 T2V first inference may take 10-20 min on 16GB Apple Silicon)"
echo ""

python3 "$REPO_ROOT/scripts/local-comfyui-submit.py" \
  --workflow "$WORKFLOW_TMP" \
  --output-dir "$OUTPUT_DIR" \
  --timeout 1800

# ── Find generated file ───────────────────────────────────────────────────────
GEN_FILE=$(find "$OUTPUT_DIR" -maxdepth 1 -name "cinemaos_test_clip*.mp4" \
  -newer "$WORKFLOW_TMP" 2>/dev/null | sort | tail -1 || true)

if [[ -z "$GEN_FILE" ]]; then
  echo ""
  echo "[FAIL] No test_clip output found in $OUTPUT_DIR"
  echo ""
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo "Check ComfyUI logs: /tmp/cinemaos_comfyui.log"
  echo "Check UI at: http://127.0.0.1:8188"
  exit 1
fi

cp "$GEN_FILE" "$OUTPUT_FILE"

# ── ffprobe verification ──────────────────────────────────────────────────────
echo ""
echo "── ffprobe verification ─────────────────────────────────────────────────────"
PROBE=$(ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,width,height \
  -show_entries format=duration,size \
  -of default=noprint_wrappers=1 "$OUTPUT_FILE" 2>/dev/null || echo "PROBE_FAILED")

if [[ "$PROBE" == "PROBE_FAILED" ]]; then
  echo "[FAIL] ffprobe could not read: $OUTPUT_FILE"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi

CODEC=$(echo "$PROBE" | grep codec_name= | cut -d= -f2)
WIDTH=$(echo "$PROBE" | grep "^width=" | cut -d= -f2)
HEIGHT=$(echo "$PROBE" | grep "^height=" | cut -d= -f2)
DURATION=$(echo "$PROBE" | grep "^duration=" | cut -d= -f2)
FSIZE=$(echo "$PROBE" | grep "^size=" | cut -d= -f2)

echo "  codec:    $CODEC"
echo "  size:     ${WIDTH}x${HEIGHT}"
echo "  duration: ${DURATION}s"
echo "  filesize: $FSIZE bytes"

DURATION_INT=$(echo "$DURATION" | cut -d. -f1)

if [[ "$CODEC" != "h264" ]]; then
  echo "[FAIL] Expected h264, got: $CODEC"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi

if [[ "${WIDTH:-0}" -lt 400 ]]; then
  echo "[FAIL] Width ${WIDTH} < 400 — video too small"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi

if [[ "${DURATION_INT:-0}" -lt 1 || "${DURATION_INT:-0}" -gt 15 ]]; then
  echo "[FAIL] Duration ${DURATION}s out of range (expected 1–15s)"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi

echo ""
echo "STATUS: LOCAL_DRAFT_READY"
echo ""
echo "[OK] test_clip.mp4 generated and ffprobe verified:"
echo "  $OUTPUT_FILE"
echo "  ($CODEC, ${WIDTH}x${HEIGHT}, ${DURATION}s)"
echo ""
echo "Next step — generate all 8 local shots:"
echo "  npm run local-video:generate-all"
