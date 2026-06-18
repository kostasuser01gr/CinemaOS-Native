#!/usr/bin/env bash
# CinemaOS — Generate a Single Shot Locally (Wan 2.1 T2V 1.3B)
# Usage: bash scripts/local-generate-shot.sh --confirm --shot 01
# Gates on ComfyUI running + all three Wan model files present.
# ffprobe-verifies before copying to manual_imports.
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm --shot XX"
  echo ""
  echo "  --shot XX   Shot number 01–12"
  exit 1
fi

# ── Parse args ────────────────────────────────────────────────────────────────
SHOT_ID=""
shift  # skip --confirm

while [[ $# -gt 0 ]]; do
  case "$1" in
    --shot) SHOT_ID="${2:-}"; shift 2 ;;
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
OUTPUT_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/local_generated"
MANUAL_IMPORTS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports"
LOCAL_OUTPUT="$OUTPUT_DIR/shot_${SHOT_PADDED}.mp4"
FINAL_OUTPUT="$MANUAL_IMPORTS/shot_${SHOT_PADDED}.mp4"
WORKFLOW_TMP="/tmp/cinemaos_shot_${SHOT_PADDED}_workflow.json"
FALLBACK_CUT="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/fallback_free/fallback_cut.mp4"

mkdir -p "$OUTPUT_DIR" "$MANUAL_IMPORTS"

echo "=== CinemaOS Local Shot Generation: shot_${SHOT_PADDED} ==="
echo ""

# ── Required Wan 2.1 model files ─────────────────────────────────────────────
WAN_UNET="$COMFYUI_ROOT/models/diffusion_models/Wan2_1-T2V-1_3B_bf16.safetensors"
WAN_VAE="$COMFYUI_ROOT/models/vae/Wan2_1_VAE_bf16.safetensors"
WAN_ENCODER="$COMFYUI_ROOT/models/text_encoders/umt5-xxl-enc-fp8_e4m3fn.safetensors"

echo "── Model file verification ───────────────────────────────────────────────────"
if [[ ! -s "$WAN_UNET" ]]; then
  echo "[FAIL] UNet missing: $WAN_UNET"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi
echo "[OK] UNet: $(du -sh "$WAN_UNET" | cut -f1)"

if [[ ! -s "$WAN_VAE" ]]; then
  echo "[FAIL] VAE missing: $WAN_VAE"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi
echo "[OK] VAE: $(du -sh "$WAN_VAE" | cut -f1)"

if [[ ! -s "$WAN_ENCODER" ]]; then
  echo "[FAIL] Text encoder missing: $WAN_ENCODER"
  if ps aux | grep -v grep | grep -q "download_wan_models"; then
    echo "STATUS: ENCODER_DOWNLOAD_IN_PROGRESS"
  else
    echo "STATUS: LOCAL_GENERATION_BLOCKED"
  fi
  exit 1
fi
echo "[OK] Encoder: $(du -sh "$WAN_ENCODER" | cut -f1)"
echo ""

# ── Check ComfyUI server ──────────────────────────────────────────────────────
echo "── Server + node check ──────────────────────────────────────────────────────"
if ! curl -s --max-time 5 http://127.0.0.1:8188/system_stats >/dev/null 2>&1; then
  echo "[FAIL] ComfyUI not running — start with: npm run local-video:start"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi
echo "[OK] ComfyUI running"

# Quick node check: WanVideoModelLoader must be available (WanVideoWrapper)
NODE_OK=$(curl -s --max-time 10 http://127.0.0.1:8188/object_info | python3 -c \
  "import sys,json; d=json.load(sys.stdin); print('OK' if 'WanVideoModelLoader' in d else 'MISSING')" 2>/dev/null || echo "MISSING")
if [[ "$NODE_OK" != "OK" ]]; then
  echo "[FAIL] WanVideoModelLoader node not found in ComfyUI (WanVideoWrapper not loaded)"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi
echo "[OK] WanVideoModelLoader node available"
echo ""

# ── Build workflow ────────────────────────────────────────────────────────────
echo "── Building workflow ────────────────────────────────────────────────────────"
python3 "$REPO_ROOT/scripts/local-video-workflow-builder.py" \
  --shot "$SHOT_PADDED" \
  --model wan \
  --max-frames 33 \
  --output "$WORKFLOW_TMP" 2>&1
echo "[OK] Workflow built: $WORKFLOW_TMP"
echo ""

# ── Submit to ComfyUI ─────────────────────────────────────────────────────────
echo "── Submitting to ComfyUI ────────────────────────────────────────────────────"
echo "(33 frames @ 480×848 + VAE tiling: ~30-120 min per shot on 16GB Apple Silicon)"
python3 "$REPO_ROOT/scripts/local-comfyui-submit.py" \
  --workflow "$WORKFLOW_TMP" \
  --output-dir "$OUTPUT_DIR" \
  --timeout 7200

# ── Find output ───────────────────────────────────────────────────────────────
GEN_FILE=$(find "$OUTPUT_DIR" -maxdepth 1 -name "cinemaos_shot_${SHOT_PADDED}*.mp4" \
  -newer "$WORKFLOW_TMP" 2>/dev/null | sort | tail -1 || true)

if [[ -z "$GEN_FILE" ]]; then
  echo "[FAIL] No output for shot_${SHOT_PADDED} in $OUTPUT_DIR"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo "Check: http://127.0.0.1:8188 | /tmp/cinemaos_comfyui.log"
  exit 1
fi

# ── ffprobe ───────────────────────────────────────────────────────────────────
echo ""
echo "── ffprobe verification ─────────────────────────────────────────────────────"
PROBE=$(ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,width,height \
  -show_entries format=duration,size \
  -of default=noprint_wrappers=1 "$GEN_FILE" 2>/dev/null || echo "PROBE_FAILED")

if [[ "$PROBE" == "PROBE_FAILED" ]]; then
  echo "[FAIL] ffprobe failed on: $GEN_FILE"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi

CODEC=$(echo "$PROBE" | grep codec_name= | cut -d= -f2)
WIDTH=$(echo "$PROBE" | grep "^width=" | cut -d= -f2)
HEIGHT=$(echo "$PROBE" | grep "^height=" | cut -d= -f2)
DURATION=$(echo "$PROBE" | grep "^duration=" | cut -d= -f2)
FSIZE=$(echo "$PROBE" | grep "^size=" | cut -d= -f2)
DURATION_INT=$(echo "$DURATION" | cut -d. -f1)

echo "  codec: $CODEC | size: ${WIDTH}x${HEIGHT} | duration: ${DURATION}s | bytes: $FSIZE"

if [[ "$CODEC" != "h264" ]]; then
  echo "[FAIL] Expected h264, got: $CODEC"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi

if [[ "${WIDTH:-0}" -lt 400 ]]; then
  echo "[FAIL] Width ${WIDTH}px too small (min 400)"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi

if [[ "${DURATION_INT:-0}" -lt 2 || "${DURATION_INT:-0}" -gt 15 ]]; then
  echo "[FAIL] Duration ${DURATION}s out of range 2–15s"
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi

# ── SHA guard: not identical to fallback ──────────────────────────────────────
SHA=$(shasum -a 256 "$GEN_FILE" | awk '{print $1}')
if [[ -f "$FALLBACK_CUT" ]]; then
  FALLBACK_SHA=$(shasum -a 256 "$FALLBACK_CUT" | awk '{print $1}')
  if [[ "$SHA" == "$FALLBACK_SHA" ]]; then
    echo "[FAIL] shot_${SHOT_PADDED} SHA matches fallback_cut.mp4 — cannot accept"
    echo "STATUS: LOCAL_GENERATION_BLOCKED"
    exit 1
  fi
fi

# ── Copy to local_generated and manual_imports (only after all checks pass) ───
cp "$GEN_FILE" "$LOCAL_OUTPUT"
cp "$GEN_FILE" "$FINAL_OUTPUT"

echo ""
echo "[OK] shot_${SHOT_PADDED}.mp4 accepted and copied:"
echo "  Local:  $LOCAL_OUTPUT"
echo "  Import: $FINAL_OUTPUT"
echo "  SHA:    $SHA"
echo ""
echo "STATUS: LOCAL_DRAFT_READY"
