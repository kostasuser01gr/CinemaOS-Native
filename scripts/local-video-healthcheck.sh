#!/usr/bin/env bash
# CinemaOS — Local Video Health Check
# Usage: bash scripts/local-video-healthcheck.sh --confirm
# Checks all local video generation dependencies and writes a health report.
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  exit 1
fi

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
COMFYUI_ROOT="/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI"
QA_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/qa"
REPORT_MD="$QA_DIR/local_video_health_report.md"
REPORT_JSON="$QA_DIR/local_video_health_report.json"

mkdir -p "$QA_DIR"

PASS=0
WARN=0
FAIL=0

declare -a RESULTS=()

check() {
  local label="$1"
  local status="$2"
  local detail="$3"
  RESULTS+=("{\"check\":\"$label\",\"status\":\"$status\",\"detail\":\"$detail\"}")
  if [[ "$status" == "PASS" ]]; then
    echo "  [PASS] $label — $detail"
    PASS=$((PASS + 1))
  elif [[ "$status" == "WARN" ]]; then
    echo "  [WARN] $label — $detail"
    WARN=$((WARN + 1))
  else
    echo "  [FAIL] $label — $detail"
    FAIL=$((FAIL + 1))
  fi
}

echo "=== CinemaOS Local Video Health Check ==="
echo ""

# ── ComfyUI server ────────────────────────────────────────────────────────────
if curl -s --max-time 3 http://127.0.0.1:8188/system_stats >/dev/null 2>&1; then
  check "ComfyUI server" "PASS" "RUNNING at http://127.0.0.1:8188"
  SERVER_STATUS="RUNNING"
else
  check "ComfyUI server" "WARN" "NOT RUNNING — start with: npm run local-video:start"
  SERVER_STATUS="STOPPED"
fi

# ── venv ──────────────────────────────────────────────────────────────────────
if [[ -d "$COMFYUI_ROOT/.venv" ]]; then
  check "Python venv" "PASS" "$COMFYUI_ROOT/.venv"
else
  check "Python venv" "WARN" "not found — will be created by local-video:start"
fi

# ── torch ─────────────────────────────────────────────────────────────────────
if python3 -c "import torch" 2>/dev/null; then
  TORCH_VER=$(python3 -c "import torch; print(torch.__version__)" 2>/dev/null || echo "unknown")
  check "torch import" "PASS" "version $TORCH_VER"
else
  check "torch import" "WARN" "torch not importable from system Python — check venv"
fi

# ── MPS ───────────────────────────────────────────────────────────────────────
if python3 -c "import torch; assert torch.backends.mps.is_available()" 2>/dev/null; then
  check "MPS available" "PASS" "Apple Silicon GPU acceleration enabled"
  MPS_STATUS="AVAILABLE"
else
  check "MPS available" "WARN" "MPS not available — CPU-only generation (slow)"
  MPS_STATUS="UNAVAILABLE"
fi

# ── ffmpeg ────────────────────────────────────────────────────────────────────
if which ffmpeg >/dev/null 2>&1; then
  FFVER=$(ffmpeg -version 2>&1 | head -1 | awk '{print $3}')
  check "ffmpeg" "PASS" "version $FFVER"
else
  check "ffmpeg" "FAIL" "ffmpeg not found — required for MP4 assembly"
fi

# ── model matrix ──────────────────────────────────────────────────────────────
if [[ -f "$REPO_ROOT/docs/LOCAL_FREE_VIDEO_MODEL_MATRIX.md" ]]; then
  check "model matrix doc" "PASS" "docs/LOCAL_FREE_VIDEO_MODEL_MATRIX.md"
else
  check "model matrix doc" "WARN" "not found — run: npm run local-video:discover"
fi

# ── free generation pack ──────────────────────────────────────────────────────
FREE_PACK="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/free_generation_pack"
if [[ -d "$FREE_PACK" ]]; then
  check "free_generation_pack" "PASS" "$FREE_PACK"
else
  check "free_generation_pack" "FAIL" "not found: $FREE_PACK"
fi

# ── manual_imports ────────────────────────────────────────────────────────────
MANUAL_IMPORTS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports"
if [[ -d "$MANUAL_IMPORTS" ]]; then
  REAL_COUNT=$(find "$MANUAL_IMPORTS" -maxdepth 1 -name 'shot_*.mp4' -type f 2>/dev/null | wc -l | tr -d ' ')
  if [[ "$REAL_COUNT" -eq 12 ]]; then
    check "manual_imports clips" "PASS" "12/12 real clips present"
  elif [[ "$REAL_COUNT" -gt 0 ]]; then
    check "manual_imports clips" "WARN" "$REAL_COUNT/12 clips — still missing some"
  else
    check "manual_imports clips" "WARN" "0/12 clips — no real clips yet"
  fi
  REAL_CLIP_COUNT="$REAL_COUNT"
else
  check "manual_imports" "FAIL" "directory not found: $MANUAL_IMPORTS"
  REAL_CLIP_COUNT="0"
fi

# ── local_generated dir ───────────────────────────────────────────────────────
LOCAL_GEN="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/local_generated"
if [[ -d "$LOCAL_GEN" ]]; then
  GEN_COUNT=$(find "$LOCAL_GEN" -maxdepth 1 -name '*.mp4' -type f 2>/dev/null | wc -l | tr -d ' ')
  check "local_generated" "PASS" "$GEN_COUNT clips generated locally"
else
  check "local_generated" "WARN" "not yet created — will be created on first generation"
fi

# ── ComfyUI models ────────────────────────────────────────────────────────────
if [[ -d "$COMFYUI_ROOT/models/video_models" ]]; then
  MODEL_COUNT=$(ls "$COMFYUI_ROOT/models/video_models" 2>/dev/null | wc -l | tr -d ' ')
  if [[ "$MODEL_COUNT" -gt 0 ]]; then
    check "video models" "PASS" "$MODEL_COUNT model(s) in $COMFYUI_ROOT/models/video_models"
  else
    check "video models" "WARN" "no video models installed — see LOCAL_FREE_VIDEO_MODEL_MATRIX.md"
  fi
else
  check "video models" "WARN" "model directory not found yet (ComfyUI not started?)"
fi

# ── Determine overall status ──────────────────────────────────────────────────
echo ""
if [[ "$FAIL" -gt 0 ]]; then
  OVERALL="LOCAL_GENERATION_BLOCKED"
elif [[ "$SERVER_STATUS" == "RUNNING" && "$MPS_STATUS" == "AVAILABLE" ]]; then
  OVERALL="LOCAL_DRAFT_READY"
elif [[ "$MPS_STATUS" == "AVAILABLE" ]]; then
  OVERALL="LOCAL_DRAFT_READY (start ComfyUI server)"
else
  OVERALL="LOCAL_GENERATION_BLOCKED"
fi

echo "Status: $OVERALL"
echo "Checks: $PASS passed, $WARN warned, $FAIL failed"
echo ""

TIMESTAMP=$(date '+%Y-%m-%dT%H:%M:%S')

# ── Write JSON ────────────────────────────────────────────────────────────────
{
  echo "{"
  echo "  \"timestamp\": \"$TIMESTAMP\","
  echo "  \"status\": \"$OVERALL\","
  echo "  \"pass\": $PASS,"
  echo "  \"warn\": $WARN,"
  echo "  \"fail\": $FAIL,"
  echo "  \"real_clips\": $REAL_CLIP_COUNT,"
  echo "  \"mps_status\": \"$MPS_STATUS\","
  echo "  \"comfyui_server\": \"$SERVER_STATUS\","
  echo "  \"results\": ["
  first=1
  for r in "${RESULTS[@]}"; do
    if [[ "$first" -eq 0 ]]; then echo ","; fi
    printf "    %s" "$r"
    first=0
  done
  echo ""
  echo "  ]"
  echo "}"
} > "$REPORT_JSON"

# ── Write Markdown ────────────────────────────────────────────────────────────
cat > "$REPORT_MD" <<EOF
# CinemaOS Local Video Health Report
Generated: $TIMESTAMP

**Overall Status:** $OVERALL
**Checks:** $PASS passed / $WARN warned / $FAIL failed
**Real Clips:** $REAL_CLIP_COUNT / 12
**MPS:** $MPS_STATUS
**ComfyUI Server:** $SERVER_STATUS

## Results

$(for r in "${RESULTS[@]}"; do
  lbl=$(echo "$r" | python3 -c "import sys,json; d=json.loads(sys.stdin.read()); print(d['check'])" 2>/dev/null || echo "?")
  st=$(echo "$r" | python3 -c "import sys,json; d=json.loads(sys.stdin.read()); print(d['status'])" 2>/dev/null || echo "?")
  dt=$(echo "$r" | python3 -c "import sys,json; d=json.loads(sys.stdin.read()); print(d['detail'])" 2>/dev/null || echo "?")
  echo "- [$st] $lbl — $dt"
done)

## Next Actions
$(if [[ "$SERVER_STATUS" == "STOPPED" ]]; then echo "- Start ComfyUI: \`npm run local-video:start\`"; fi)
$(if [[ "$REAL_CLIP_COUNT" -lt 12 ]]; then echo "- Generate clips: \`npm run local-video:generate-all\`"; fi)
$(if [[ "$REAL_CLIP_COUNT" -eq 12 ]]; then echo "- Finalize: \`npm run free-movie:finalize-real-only\`"; fi)
EOF

echo "Reports written:"
echo "  $REPORT_MD"
echo "  $REPORT_JSON"
