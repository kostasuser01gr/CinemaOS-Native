#!/usr/bin/env bash
# Phase AT: CinemaOS Native Design Parity smoke
# Validates design-parity additions: pipeline graph, ReadinessRing, caption presets,
# timeline zoom/inspector, 5 render presets, QA compliance section.
# Usage: bash scripts/workflow-core-modules-smoke.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm" >&2
  exit 1
fi

PASS=0; FAIL=0
ok()   { echo "  PASS  $1"; PASS=$((PASS+1)); }
fail() { echo "  FAIL  $1"; FAIL=$((FAIL+1)); }
chk()  { local name="$1"; shift; if eval "$@" >/dev/null 2>&1; then ok "$name"; else fail "$name"; fi; }

echo "=== Phase AT: CinemaOS Native Design Parity Smoke ==="
echo ""

# ── CommandCenter ──────────────────────────────────────────────────────────────
echo "── CommandCenter ──"
chk "command-center testid"          "grep -q 'command-center' src/components/CommandCenter.tsx"
chk "cc-hero testid"                 "grep -q 'cc-hero' src/components/CommandCenter.tsx"
chk "cc-pipeline testid"             "grep -q 'cc-pipeline' src/components/CommandCenter.tsx"
chk "cc-quick-actions testid"        "grep -q 'cc-quick-actions' src/components/CommandCenter.tsx"
chk "cc-logs testid"                 "grep -q 'cc-logs' src/components/CommandCenter.tsx"
chk "ReadinessRing imported"         "grep -q 'ReadinessRing' src/components/CommandCenter.tsx"
chk "PIPELINE_STAGES defined"        "grep -q 'PIPELINE_STAGES' src/components/CommandCenter.tsx"
chk "pipelineDoneFlags defined"      "grep -q 'pipelineDoneFlags' src/components/CommandCenter.tsx"
chk "dotLabel helper"                "grep -q 'dotLabel' src/components/CommandCenter.tsx"
chk "kpiColor helper"                "grep -q 'kpiColor' src/components/CommandCenter.tsx"
chk "deadlineVal computed"           "grep -q 'deadlineVal' src/components/CommandCenter.tsx"
chk "globalThis.confirm (no window)" "grep -q 'globalThis.confirm' src/components/CommandCenter.tsx"
chk "setActive navigation used"      "grep -q 'setActive' src/components/CommandCenter.tsx"
chk "deliveryPack share_link"        "grep -q 'deliveryPack' src/components/CommandCenter.tsx"
chk "no window.confirm"              "! grep -q 'window.confirm' src/components/CommandCenter.tsx"
chk "gemini-key-panel testid"        "grep -q 'gemini-key-panel' src/components/CommandCenter.tsx"
chk "live-gemini-smoke testid"       "grep -q 'live-gemini-smoke' src/components/CommandCenter.tsx"

echo ""
# ── ReadinessRing primitive ───────────────────────────────────────────────────
echo "── ReadinessRing ──"
chk "ReadinessRing exported"         "grep -q 'export function ReadinessRing' src/components/ui/Primitives.tsx"
chk "readiness-ring testid"          "grep -q 'readiness-ring' src/components/ui/Primitives.tsx"
chk "stroke-dasharray animation"     "grep -q 'strokeDasharray' src/components/ui/Primitives.tsx"
chk "ringColor helper"               "grep -q 'ringColor' src/components/ui/Primitives.tsx"

echo ""
# ── CoreModules: Timeline ──────────────────────────────────────────────────────
echo "── TimelineModule ──"
chk "timeline-item testid"           "grep -q 'timeline-item' src/components/CoreModules.tsx"
chk "zoom slider present"            "grep -q 'type=\"range\"' src/components/CoreModules.tsx"
chk "InspectorPanel component"       "grep -q 'InspectorPanel' src/components/CoreModules.tsx"
chk "timeline-inspector testid"      "grep -q 'timeline-inspector' src/components/CoreModules.tsx"
chk "button clip (a11y)"             "grep -q 'type=\"button\"' src/components/CoreModules.tsx"
chk "TrackRow component"             "grep -q 'TrackRow' src/components/CoreModules.tsx"

echo ""
# ── CoreModules: Render ───────────────────────────────────────────────────────
echo "── RenderModule ──"
chk "render-job testid"              "grep -q 'render-job' src/components/CoreModules.tsx"
chk "5 render presets"               "grep -q 'Captions SRT' src/components/CoreModules.tsx"
chk "Archive Master preset"          "grep -q 'Archive Master' src/components/CoreModules.tsx"
chk "Audio-only mix preset"          "grep -q 'Audio-only mix' src/components/CoreModules.tsx"
chk "renderBtnLabel helper"          "grep -q 'renderBtnLabel' src/components/CoreModules.tsx"
chk "isRenderActionable helper"      "grep -q 'isRenderActionable' src/components/CoreModules.tsx"
chk "globalThis.setInterval"         "grep -q 'globalThis.setInterval' src/components/CoreModules.tsx"
chk "no window.setInterval"          "! grep -q 'window.setInterval' src/components/CoreModules.tsx"

echo ""
# ── CoreModules: QA ───────────────────────────────────────────────────────────
echo "── QaModule ──"
chk "qa-module testid"               "grep -q 'qa-module' src/components/CoreModules.tsx"
chk "qa-score testid"                "grep -q 'qa-score' src/components/CoreModules.tsx"
chk "qa-compliance testid"           "grep -q 'qa-compliance' src/components/CoreModules.tsx"
chk "ReadinessRing in QaModule"      "grep -q 'ReadinessRing' src/components/CoreModules.tsx"
chk "qaFix routing"                  "grep -q 'qaFix' src/components/CoreModules.tsx"
chk "qaReadinessLabel helper"        "grep -q 'qaReadinessLabel' src/components/CoreModules.tsx"
chk "CheckRowAction component"       "grep -q 'CheckRowAction' src/components/CoreModules.tsx"
chk "ComplianceSection component"    "grep -q 'ComplianceSection' src/components/CoreModules.tsx"
chk "COMPLIANCE_ITEMS defined"       "grep -q 'COMPLIANCE_ITEMS' src/components/CoreModules.tsx"

echo ""
# ── CoreModules: Captions ─────────────────────────────────────────────────────
echo "── CaptionModule ──"
chk "caption-row testid"             "grep -q 'caption-row' src/components/CoreModules.tsx"
chk "cap-preview testid"             "grep -q 'cap-preview' src/components/CoreModules.tsx"
chk "cap-preset-chip testid"         "grep -q 'cap-preset-chip' src/components/CoreModules.tsx"
chk "4 CAP_PRESETS"                  "grep -q 'Bold Bottom' src/components/CoreModules.tsx"
chk "Center Impact preset"           "grep -q 'Center Impact' src/components/CoreModules.tsx"
chk "capTextStyle helper"            "grep -q 'capTextStyle' src/components/CoreModules.tsx"
chk "capPosStyle helper"             "grep -q 'capPosStyle' src/components/CoreModules.tsx"
chk "CapPreview component"           "grep -q 'CapPreview' src/components/CoreModules.tsx"

echo ""
# ── Security invariants ───────────────────────────────────────────────────────
echo "── Security invariants ──"
chk "no generateVideo"               "! grep -rq 'generateVideo' src/components/CommandCenter.tsx src/components/CoreModules.tsx"
chk "no runVeo"                      "! grep -rq 'runVeo' src/components/CommandCenter.tsx src/components/CoreModules.tsx"
chk "no image_gen("                  "! grep -rq 'image_gen(' src/components/CommandCenter.tsx src/components/CoreModules.tsx"
chk "no autoCommit"                  "! grep -rq 'autoCommit' src/components/CommandCenter.tsx src/components/CoreModules.tsx"
chk "no AIzaSy"                      "! grep -rq 'AIzaSy' src/components/CommandCenter.tsx src/components/CoreModules.tsx"

echo ""
echo "=== Phase AT smoke: ${PASS} passed, ${FAIL} failed ==="
if [[ $FAIL -gt 0 ]]; then
  echo "Smoke check FAILED — fix above before tagging phase-at."
  exit 1
fi
echo "Smoke check: PASS"
