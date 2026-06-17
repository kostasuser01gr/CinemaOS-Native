#!/usr/bin/env bash
# CinemaOS — ComfyUI node support check for video generation
# Usage: bash scripts/local-video-nodecheck.sh --confirm
# Outputs: qa/local_node_check_report.md + .json, stdout status

set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "[ERROR] Safety gate: pass --confirm to run node check"
  exit 1
fi

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMFYUI_URL="http://127.0.0.1:8188"
REPORT_DIR="$REPO_ROOT/cinemaos-native/reports/qa"
REPORT_MD="$REPORT_DIR/local_node_check_report.md"
REPORT_JSON="$REPORT_DIR/local_node_check_report.json"
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')

mkdir -p "$REPORT_DIR"

echo "[nodecheck] CinemaOS ComfyUI Node Support Check — $TIMESTAMP"

# ── Check ComfyUI is running ─────────────────────────────────────────────────
if ! curl -s --max-time 5 "$COMFYUI_URL/system_stats" >/dev/null 2>&1; then
  echo "[ERROR] ComfyUI not running at $COMFYUI_URL"
  echo "[INFO] Start it with: npm run local-video:start"
  cat > "$REPORT_JSON" <<EOF
{"status":"LOCAL_GENERATION_BLOCKED","blocker":"ComfyUI not running","timestamp":"$TIMESTAMP"}
EOF
  echo "NODE_STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi

echo "[nodecheck] ComfyUI UP — querying object_info..."

# ── Fetch object_info ────────────────────────────────────────────────────────
OBJECT_INFO=$(curl -s --max-time 30 "$COMFYUI_URL/object_info")
if [[ -z "$OBJECT_INFO" ]]; then
  echo "[ERROR] Failed to fetch object_info from ComfyUI"
  cat > "$REPORT_JSON" <<EOF
{"status":"LOCAL_GENERATION_BLOCKED","blocker":"object_info fetch failed","timestamp":"$TIMESTAMP"}
EOF
  echo "NODE_STATUS: LOCAL_GENERATION_BLOCKED"
  exit 1
fi

TOTAL_NODES=$(echo "$OBJECT_INFO" | python3 -c "import sys,json; print(len(json.load(sys.stdin)))")
echo "[nodecheck] Fetched $TOTAL_NODES node classes"

# ── Define required node classes ─────────────────────────────────────────────
# Critical = generation impossible without these
# Wan 2.1 T2V 1.3B workflow nodes
WAN_REQUIRED="UNETLoader CLIPLoader VAELoader CLIPTextEncode WanImageToVideo KSampler VAEDecode VHS_VideoCombine"
# LTX-Video 2B workflow nodes
LTXV_REQUIRED="UNETLoader DualCLIPLoader VAELoader CLIPTextEncodeFlux LTXVConditioning EmptyLTXVLatentVideo KSampler VAEDecode VHS_VideoCombine"

# ── Check nodes ──────────────────────────────────────────────────────────────
check_node() {
  local node="$1"
  echo "$OBJECT_INFO" | python3 -c "
import sys, json
data = json.load(sys.stdin)
print('FOUND' if '$node' in data else 'MISSING')
"
}

WAN_FOUND=0
WAN_MISSING=0
WAN_MISSING_LIST=""
LTXV_FOUND=0
LTXV_MISSING=0
LTXV_MISSING_LIST=""

echo ""
echo "── Wan 2.1 T2V nodes ───────────────────────────────────────────────────────"
for node in $WAN_REQUIRED; do
  result=$(check_node "$node")
  if [[ "$result" == "FOUND" ]]; then
    echo "  [FOUND]   $node"
    WAN_FOUND=$((WAN_FOUND + 1))
  else
    echo "  [MISSING] $node"
    WAN_MISSING=$((WAN_MISSING + 1))
    WAN_MISSING_LIST="$WAN_MISSING_LIST $node"
  fi
done

echo ""
echo "── LTX-Video nodes ─────────────────────────────────────────────────────────"
for node in $LTXV_REQUIRED; do
  result=$(check_node "$node")
  if [[ "$result" == "FOUND" ]]; then
    echo "  [FOUND]   $node"
    LTXV_FOUND=$((LTXV_FOUND + 1))
  else
    echo "  [MISSING] $node"
    LTXV_MISSING=$((LTXV_MISSING + 1))
    LTXV_MISSING_LIST="$LTXV_MISSING_LIST $node"
  fi
done

# ── Also check WanVideoSampler if custom nodes added it ──────────────────────
WANVIDEO_SAMPLER=$(check_node "WanVideoSampler")
VHS_COMBINE=$(check_node "VHS_VideoCombine")
echo ""
echo "── Optional enhancement nodes ──────────────────────────────────────────────"
echo "  WanVideoSampler: $WANVIDEO_SAMPLER (optional, KSampler used instead)"
echo "  VHS_VideoCombine: $VHS_COMBINE (REQUIRED for MP4 export)"

# ── Determine overall status ─────────────────────────────────────────────────
WAN_READY=false
LTXV_READY=false
[[ $WAN_MISSING -eq 0 ]] && WAN_READY=true
[[ $LTXV_MISSING -eq 0 ]] && LTXV_READY=true

if $WAN_READY && $LTXV_READY; then
  OVERALL_STATUS="NODE_READY"
  STATUS_DETAIL="Both Wan 2.1 T2V and LTX-Video workflows fully supported"
elif $WAN_READY; then
  OVERALL_STATUS="NODE_READY"
  STATUS_DETAIL="Wan 2.1 T2V workflow fully supported (LTX-Video has missing nodes: $LTXV_MISSING_LIST)"
elif $LTXV_READY; then
  OVERALL_STATUS="NODE_READY"
  STATUS_DETAIL="LTX-Video workflow fully supported (Wan has missing nodes: $WAN_MISSING_LIST)"
elif [[ $WAN_MISSING -le 2 ]] || [[ $LTXV_MISSING -le 2 ]]; then
  OVERALL_STATUS="NODE_PARTIAL"
  STATUS_DETAIL="Partial node support — missing: Wan[$WAN_MISSING_LIST] LTX[$LTXV_MISSING_LIST]"
else
  OVERALL_STATUS="LOCAL_GENERATION_BLOCKED"
  STATUS_DETAIL="Missing critical nodes for all workflows — install custom nodes or update ComfyUI"
fi

echo ""
echo "── Summary ─────────────────────────────────────────────────────────────────"
echo "  Wan 2.1 T2V: $WAN_FOUND found, $WAN_MISSING missing"
echo "  LTX-Video:   $LTXV_FOUND found, $LTXV_MISSING missing"
echo "  Total nodes available: $TOTAL_NODES"
echo ""
echo "NODE_STATUS: $OVERALL_STATUS"
echo "  $STATUS_DETAIL"

# ── Write JSON report ────────────────────────────────────────────────────────
cat > "$REPORT_JSON" <<EOF
{
  "timestamp": "$TIMESTAMP",
  "comfyuiUrl": "$COMFYUI_URL",
  "totalNodes": $TOTAL_NODES,
  "wan": {
    "found": $WAN_FOUND,
    "missing": $WAN_MISSING,
    "missingList": "$(echo $WAN_MISSING_LIST | xargs)",
    "ready": $WAN_READY
  },
  "ltxv": {
    "found": $LTXV_FOUND,
    "missing": $LTXV_MISSING,
    "missingList": "$(echo $LTXV_MISSING_LIST | xargs)",
    "ready": $LTXV_READY
  },
  "status": "$OVERALL_STATUS",
  "statusDetail": "$STATUS_DETAIL"
}
EOF

# ── Write Markdown report ────────────────────────────────────────────────────
cat > "$REPORT_MD" <<MDEOF
# CinemaOS — ComfyUI Node Support Report

**Status:** $OVERALL_STATUS
**Updated:** $TIMESTAMP
**Total nodes in ComfyUI:** $TOTAL_NODES

---

## Wan 2.1 T2V 1.3B Support

| Node | Status |
|------|--------|
MDEOF

for node in $WAN_REQUIRED; do
  result=$(check_node "$node")
  echo "| \`$node\` | $result |" >> "$REPORT_MD"
done

cat >> "$REPORT_MD" <<MDEOF

**Result:** $WAN_FOUND / $(echo $WAN_REQUIRED | wc -w | xargs) nodes found
$([ $WAN_MISSING -gt 0 ] && echo "**Missing:**$(echo $WAN_MISSING_LIST | sed 's/ /, /g')" || echo "**All nodes present — Wan 2.1 T2V ready**")

---

## LTX-Video 2B Support

| Node | Status |
|------|--------|
MDEOF

for node in $LTXV_REQUIRED; do
  result=$(check_node "$node")
  echo "| \`$node\` | $result |" >> "$REPORT_MD"
done

cat >> "$REPORT_MD" <<MDEOF

**Result:** $LTXV_FOUND / $(echo $LTXV_REQUIRED | wc -w | xargs) nodes found
$([ $LTXV_MISSING -gt 0 ] && echo "**Missing:**$(echo $LTXV_MISSING_LIST | sed 's/ /, /g')" || echo "**All nodes present — LTX-Video ready**")

---

## Overall Status

**$OVERALL_STATUS** — $STATUS_DETAIL

MDEOF

echo ""
echo "[nodecheck] Reports written:"
echo "  $REPORT_MD"
echo "  $REPORT_JSON"
echo ""
echo "NODE_STATUS: $OVERALL_STATUS"
