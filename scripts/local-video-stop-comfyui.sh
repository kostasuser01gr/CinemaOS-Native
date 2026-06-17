#!/usr/bin/env bash
# CinemaOS — Stop ComfyUI Local Server
# Usage: bash scripts/local-video-stop-comfyui.sh --confirm
# Stops only the local ComfyUI process on port 8188.
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  exit 1
fi

PORT=8188
PID_FILE="/tmp/cinemaos_comfyui.pid"

echo "=== CinemaOS ComfyUI Stop ==="
echo ""

# ── Try PID file first ────────────────────────────────────────────────────────
if [[ -f "$PID_FILE" ]]; then
  SAVED_PID=$(cat "$PID_FILE")
  if kill -0 "$SAVED_PID" 2>/dev/null; then
    echo "Stopping ComfyUI (PID $SAVED_PID) ..."
    kill "$SAVED_PID" 2>/dev/null || true
    sleep 2
    if kill -0 "$SAVED_PID" 2>/dev/null; then
      kill -9 "$SAVED_PID" 2>/dev/null || true
    fi
    rm -f "$PID_FILE"
    echo "[OK] Stopped PID $SAVED_PID"
  else
    echo "[INFO] PID $SAVED_PID from pid file is no longer running"
    rm -f "$PID_FILE"
  fi
fi

# ── Find any process on port 8188 ────────────────────────────────────────────
PORT_PID=$(lsof -ti tcp:"$PORT" 2>/dev/null | head -1 || true)
if [[ -n "$PORT_PID" ]]; then
  # Only kill if it's a Python process (ComfyUI safety check)
  PROC_NAME=$(ps -p "$PORT_PID" -o comm= 2>/dev/null || echo "unknown")
  if [[ "$PROC_NAME" == *"python"* ]]; then
    echo "Stopping Python process $PORT_PID on port $PORT ..."
    kill "$PORT_PID" 2>/dev/null || true
    sleep 1
    echo "[OK] Stopped"
  else
    echo "[WARN] Process $PORT_PID on port $PORT is '$PROC_NAME' — not a Python process, skipping"
  fi
else
  echo "[OK] No process found on port $PORT"
fi

# ── Verify stopped ────────────────────────────────────────────────────────────
sleep 1
if curl -s --max-time 2 "http://127.0.0.1:$PORT/system_stats" >/dev/null 2>&1; then
  echo "[WARN] Server still responding on port $PORT — may still be shutting down"
else
  echo "[OK] ComfyUI is no longer running"
fi
