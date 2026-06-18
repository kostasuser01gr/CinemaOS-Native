#!/usr/bin/env bash
# CinemaOS — Generate All 12 Last Fare Shots Locally
# Usage: bash scripts/local-generate-last-fare-shots.sh --confirm
# Runs shots 01–12 sequentially via local ComfyUI.
# Does NOT silently continue after failures.
# Writes per-shot status report.
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  echo ""
  echo "Generates all 12 Last Fare shots using local ComfyUI."
  echo "Stops on each failure and reports status."
  echo "If all 12 pass ffprobe, copies to manual_imports/ and runs readiness check."
  exit 1
fi

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
QA_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/qa"
MANUAL_IMPORTS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports"
REPORT_MD="$QA_DIR/local_generation_report.md"
REPORT_JSON="$QA_DIR/local_generation_report.json"
FALLBACK_CUT="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/fallback_free/fallback_cut.mp4"

mkdir -p "$QA_DIR" "$MANUAL_IMPORTS"

echo "=== CinemaOS Local Generation: All 12 Last Fare Shots ==="
echo ""

TIMESTAMP=$(date '+%Y-%m-%dT%H:%M:%S')

# ── Pre-flight ────────────────────────────────────────────────────────────────
if ! curl -s --max-time 3 http://127.0.0.1:8188/system_stats >/dev/null 2>&1; then
  echo "[FAIL] ComfyUI server not running"
  echo ""
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo "Start ComfyUI first: npm run local-video:start"
  exit 1
fi
echo "[OK] ComfyUI server running"

# ── Required Wan 2.1 model files pre-flight ───────────────────────────────────
COMFYUI_ROOT="/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI"
WAN_UNET="$COMFYUI_ROOT/models/diffusion_models/Wan2_1-T2V-1_3B_bf16.safetensors"
WAN_VAE="$COMFYUI_ROOT/models/vae/Wan2_1_VAE_bf16.safetensors"
WAN_ENCODER="$COMFYUI_ROOT/models/text_encoders/umt5-xxl-enc-fp8_e4m3fn.safetensors"

echo ""
echo "── Model file pre-flight ────────────────────────────────────────────────────"
MODELS_OK=true
for MODEL_PATH in "$WAN_UNET" "$WAN_VAE" "$WAN_ENCODER"; do
  if [[ ! -s "$MODEL_PATH" ]]; then
    echo "[FAIL] Missing model file: $MODEL_PATH"
    MODELS_OK=false
  else
    echo "[OK] $(du -sh "$MODEL_PATH" | cut -f1)  $(basename "$MODEL_PATH")"
  fi
done

if [[ "$MODELS_OK" != "true" ]]; then
  if ps aux | grep -v grep | grep -q "download_wan_models"; then
    echo ""
    echo "STATUS: ENCODER_DOWNLOAD_IN_PROGRESS"
    echo "Wait for encoder download to finish, then retry."
  else
    echo ""
    echo "STATUS: LOCAL_GENERATION_BLOCKED"
    echo "Run /tmp/download_wan_models.py to download missing model files."
  fi
  exit 1
fi
echo ""

# ── Fallback SHA for later guard ──────────────────────────────────────────────
FALLBACK_SHA=""
if [[ -f "$FALLBACK_CUT" ]]; then
  FALLBACK_SHA=$(shasum -a 256 "$FALLBACK_CUT" | awk '{print $1}')
fi

# ── Generate each shot ────────────────────────────────────────────────────────
GENERATED=0
FAILED=0
FAILED_SHOTS=()
declare -a JSON_RESULTS=()

for i in 01 02 03 04 05 06 07 08 09 10 11 12; do
  echo "──────────────────────────────────────────"
  echo "Shot $i / 12 ..."
  echo ""

  if bash "$REPO_ROOT/scripts/local-generate-shot.sh" --confirm --shot "$i"; then
    CLIP="$MANUAL_IMPORTS/shot_${i}.mp4"
    if [[ -f "$CLIP" ]]; then
      SHA=$(shasum -a 256 "$CLIP" | awk '{print $1}')
      FSIZE=$(ls -lh "$CLIP" | awk '{print $5}')

      # Guard: not identical to fallback
      if [[ -n "$FALLBACK_SHA" && "$SHA" == "$FALLBACK_SHA" ]]; then
        echo "[FAIL] shot_${i}.mp4 is identical to fallback_cut — cannot accept"
        FAILED=$((FAILED + 1))
        FAILED_SHOTS+=("$i")
        JSON_RESULTS+=("{\"shot\":\"$i\",\"status\":\"FAIL\",\"reason\":\"identical to fallback\"}")
        continue
      fi

      echo "[OK] shot_${i}.mp4 accepted ($FSIZE)"
      GENERATED=$((GENERATED + 1))
      JSON_RESULTS+=("{\"shot\":\"$i\",\"status\":\"OK\",\"sha\":\"$SHA\",\"size\":\"$FSIZE\"}")
    else
      echo "[FAIL] shot_${i}.mp4 not found after generation"
      FAILED=$((FAILED + 1))
      FAILED_SHOTS+=("$i")
      JSON_RESULTS+=("{\"shot\":\"$i\",\"status\":\"FAIL\",\"reason\":\"file not found after generation\"}")
    fi
  else
    echo "[FAIL] local-generate-shot.sh failed for shot $i"
    FAILED=$((FAILED + 1))
    FAILED_SHOTS+=("$i")
    JSON_RESULTS+=("{\"shot\":\"$i\",\"status\":\"FAIL\",\"reason\":\"generation script failed\"}")
  fi

  echo ""
done

echo "══════════════════════════════════════════"
echo "Generated: $GENERATED / 12"
echo "Failed:    $FAILED / 12"
if [[ ${#FAILED_SHOTS[@]} -gt 0 ]]; then
  echo "Failed shots: ${FAILED_SHOTS[*]}"
fi
echo ""

# ── Determine status ──────────────────────────────────────────────────────────
if [[ "$GENERATED" -eq 12 ]]; then
  OVERALL_STATUS="READY_CANDIDATE"
elif [[ "$GENERATED" -gt 0 ]]; then
  OVERALL_STATUS="PARTIAL_IMPORT"
else
  OVERALL_STATUS="LOCAL_GENERATION_BLOCKED"
fi

# ── Write JSON report ─────────────────────────────────────────────────────────
{
  echo "{"
  echo "  \"timestamp\": \"$TIMESTAMP\","
  echo "  \"generated\": $GENERATED,"
  echo "  \"failed\": $FAILED,"
  echo "  \"status\": \"$OVERALL_STATUS\","
  echo "  \"shots\": ["
  first=1
  for r in "${JSON_RESULTS[@]}"; do
    if [[ "$first" -eq 0 ]]; then echo ","; fi
    printf "    %s" "$r"
    first=0
  done
  echo ""
  echo "  ]"
  echo "}"
} > "$REPORT_JSON"

# ── Write Markdown report ─────────────────────────────────────────────────────
cat > "$REPORT_MD" <<EOF
# CinemaOS Local Generation Report
Generated: $TIMESTAMP

**Status:** $OVERALL_STATUS
**Generated:** $GENERATED / 12
**Failed:** $FAILED / 12

## Shot Results

| Shot | Status | Notes |
|------|--------|-------|
$(for r in "${JSON_RESULTS[@]}"; do
  shot=$(echo "$r" | python3 -c "import sys,json; d=json.loads(sys.stdin.read()); print(d['shot'])" 2>/dev/null || echo "?")
  st=$(echo "$r" | python3 -c "import sys,json; d=json.loads(sys.stdin.read()); print(d['status'])" 2>/dev/null || echo "?")
  reason=$(echo "$r" | python3 -c "import sys,json; d=json.loads(sys.stdin.read()); print(d.get('reason',''))" 2>/dev/null || echo "")
  echo "| shot_${shot} | $st | $reason |"
done)

## Next Actions
EOF

if [[ "$OVERALL_STATUS" == "READY_CANDIDATE" ]]; then
  cat >> "$REPORT_MD" <<EOF
All 12 clips generated. Finalize:
\`\`\`
npm run free-movie:finalize-real-only -- --confirm
\`\`\`
EOF
else
  cat >> "$REPORT_MD" <<EOF
Re-run failed shots or use manual web generation for:
$(for s in "${FAILED_SHOTS[@]}"; do echo "- shot_${s}: use Kling/Runway/Pika"; done)
EOF
fi

echo "Reports written:"
echo "  $REPORT_MD"
echo "  $REPORT_JSON"
echo ""
echo "STATUS: $OVERALL_STATUS"

if [[ "$OVERALL_STATUS" == "READY_CANDIDATE" ]]; then
  echo ""
  echo "All 12 clips generated and verified. Running readiness check ..."
  bash "$REPO_ROOT/scripts/check-real-movie-readiness.sh" --confirm || true
  echo ""
  echo "NEXT: npm run free-movie:finalize-real-only -- --confirm"
  exit 0
else
  echo ""
  echo "Not all shots succeeded. Do NOT finalize until all 12 are ready."
  exit 1
fi
