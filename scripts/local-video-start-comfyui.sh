#!/usr/bin/env bash
# CinemaOS — Start ComfyUI Local Server
# Usage: bash scripts/local-video-start-comfyui.sh --confirm
# Starts ComfyUI on 127.0.0.1:8188 (local only, never exposed publicly).
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  echo ""
  echo "Starts ComfyUI on http://127.0.0.1:8188 (localhost only)."
  echo "Does NOT download models. Does NOT expose port publicly."
  echo "Log: /tmp/cinemaos_comfyui.log"
  exit 1
fi

COMFYUI_ROOT="/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI"
VENV="$COMFYUI_ROOT/.venv"
LOG="/tmp/cinemaos_comfyui.log"
PORT=8188

echo "=== CinemaOS ComfyUI Start ==="
echo ""

# ── Already running? ──────────────────────────────────────────────────────────
if curl -s --max-time 2 "http://127.0.0.1:$PORT/system_stats" >/dev/null 2>&1; then
  echo "[OK] ComfyUI already running at http://127.0.0.1:$PORT"
  exit 0
fi

# ── ComfyUI dir ───────────────────────────────────────────────────────────────
if [[ ! -d "$COMFYUI_ROOT" ]]; then
  echo "[FAIL] ComfyUI not found at: $COMFYUI_ROOT"
  echo ""
  echo "Clone it first:"
  echo "  git clone https://github.com/comfyanonymous/ComfyUI.git $COMFYUI_ROOT"
  exit 1
fi

# ── Create venv if needed ─────────────────────────────────────────────────────
if [[ ! -d "$VENV" ]]; then
  echo "Creating venv at $VENV ..."
  python3 -m venv "$VENV"
  echo "  [OK] venv created"
fi

# ── Activate venv and install ─────────────────────────────────────────────────
source "$VENV/bin/activate"

if ! python -c "import torch" 2>/dev/null; then
  echo "Installing PyTorch (Apple Silicon / MPS) ..."
  pip install --upgrade pip wheel setuptools --quiet
  pip install torch torchvision torchaudio --quiet
  echo "  [OK] torch installed"
fi

if ! python -c "import aiohttp" 2>/dev/null; then
  echo "Installing ComfyUI dependencies ..."
  cd "$COMFYUI_ROOT"
  pip install -r requirements.txt --quiet
  echo "  [OK] ComfyUI deps installed"
fi

deactivate

# ── Create model dirs ─────────────────────────────────────────────────────────
mkdir -p "$COMFYUI_ROOT/models/video_models"
mkdir -p "$COMFYUI_ROOT/models/checkpoints"
mkdir -p "$COMFYUI_ROOT/models/vae"
mkdir -p "$COMFYUI_ROOT/models/loras"
mkdir -p "$COMFYUI_ROOT/models/unet"
mkdir -p "$COMFYUI_ROOT/models/text_encoders"
mkdir -p "$COMFYUI_ROOT/models/animatediff_models"
mkdir -p "$COMFYUI_ROOT/output"

# ── Start server ──────────────────────────────────────────────────────────────
echo "Starting ComfyUI on 127.0.0.1:$PORT ..."
echo "Log: $LOG"
echo ""

cd "$COMFYUI_ROOT"
"$VENV/bin/python" main.py \
  --listen 127.0.0.1 \
  --port "$PORT" \
  --disable-auto-launch \
  > "$LOG" 2>&1 &

SERVER_PID=$!
echo "  PID: $SERVER_PID"
echo "$SERVER_PID" > /tmp/cinemaos_comfyui.pid

# ── Wait for server ───────────────────────────────────────────────────────────
echo "  Waiting for server to be ready ..."
for i in 1 2 3 4 5 6 7 8 9 10; do
  sleep 3
  if curl -s --max-time 2 "http://127.0.0.1:$PORT/system_stats" >/dev/null 2>&1; then
    echo ""
    echo "[OK] ComfyUI is running at http://127.0.0.1:$PORT"
    echo ""
    echo "Open in browser: http://127.0.0.1:$PORT"
    echo "Stop with: npm run local-video:stop"
    exit 0
  fi
  echo "    attempt $i/10 ..."
done

echo ""
echo "[FAIL] ComfyUI did not start in 30s. Check log:"
echo "  cat $LOG"
tail -20 "$LOG" || true
exit 1
