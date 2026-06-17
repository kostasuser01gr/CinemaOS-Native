#!/usr/bin/env bash
# workflow-module-data-smoke.sh — Phase BD: Production Module Data Assertions smoke.
# Verifies sub-element testids present in key modules and data invariants hold.
# Usage: bash scripts/workflow-module-data-smoke.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "[ERROR] Pass --confirm to run this smoke script."
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PASS=0; FAIL=0

chk() {
  local label="$1"; shift
  if "$@" &>/dev/null; then
    echo "[PASS] $label"; PASS=$((PASS+1))
  else
    echo "[FAIL] $label"; FAIL=$((FAIL+1))
  fi
}

cd "$ROOT"

echo "=== Phase BD: Production Module Data Assertions Smoke ==="

# ── Phase BD deliverables ─────────────────────────────────────────────────────
echo ""
echo "-- Phase BD deliverables --"
chk "tests/e2e/phase-bd.spec.ts exists"               test -f tests/e2e/phase-bd.spec.ts
chk "workflow-module-data-smoke.sh exists"             test -f scripts/workflow-module-data-smoke.sh
chk "workflow-module-data:smoke in package.json"      grep -q 'workflow-module-data:smoke' package.json
chk "CHANGELOG.md has 0.55.0 entry"                   grep -q '0.55.0' CHANGELOG.md

# ── Timeline module sub-testids ───────────────────────────────────────────────
echo ""
echo "-- Timeline module --"
chk "CoreModules: timeline-item testid"               grep -q 'timeline-item' src/components/CoreModules.tsx
chk "CoreModules: timeline-module testid"             grep -q 'data-testid="timeline-module"' src/components/CoreModules.tsx

# ── Caption module sub-testids ────────────────────────────────────────────────
echo ""
echo "-- Caption module --"
chk "CoreModules: cap-preset-chip testid"             grep -q 'cap-preset-chip' src/components/CoreModules.tsx
chk "CoreModules: caption-module testid"              grep -q 'data-testid="caption-module"' src/components/CoreModules.tsx

# ── Shot List sub-testids ─────────────────────────────────────────────────────
echo ""
echo "-- Shot List --"
chk "ShotListStudio: shot-list-kpis testid"           grep -q 'shot-list-kpis' src/components/ShotListStudio.tsx
chk "ShotListStudio: shot-list-search testid"         grep -q 'shot-list-search' src/components/ShotListStudio.tsx
chk "ShotListStudio: shot-list-safe-action testid"    grep -q 'shot-list-safe-action' src/components/ShotListStudio.tsx

# ── Scene Planner sub-testids ─────────────────────────────────────────────────
echo ""
echo "-- Scene Planner --"
chk "ScenePlannerStudio: scene-planner-kpis testid"      grep -q 'scene-planner-kpis' src/components/ScenePlannerStudio.tsx
chk "ScenePlannerStudio: scene-planner-search testid"    grep -q 'scene-planner-search' src/components/ScenePlannerStudio.tsx
chk "ScenePlannerStudio: scene-planner-studio testid"    grep -q 'data-testid="scene-planner-studio"' src/components/ScenePlannerStudio.tsx

# ── Script Studio sub-testids ─────────────────────────────────────────────────
echo ""
echo "-- Script Studio --"
chk "ScriptStudio: script-studio-kpis testid"        grep -q 'script-studio-kpis' src/components/ScriptStudio.tsx
chk "ScriptStudio: script-studio-search testid"      grep -q 'script-studio-search' src/components/ScriptStudio.tsx

# ── NodeGraph sub-testids ─────────────────────────────────────────────────────
echo ""
echo "-- NodeGraph --"
chk "NodeGraph: refresh-workflow testid"              grep -q 'refresh-workflow' src/components/NodeGraph.tsx
chk "NodeGraph: node-graph-grid testid"               grep -q 'node-graph-grid' src/components/NodeGraph.tsx
chk "NodeGraph: node-graph-module testid"             grep -q 'data-testid="node-graph-module"' src/components/NodeGraph.tsx

# ── Audio/Visual/Process/Submission sub-testids ───────────────────────────────
echo ""
echo "-- Deliver module sub-elements --"
chk "AudioStudio: audio-studio-kpis testid"           grep -q 'audio-studio-kpis' src/components/AudioStudio.tsx
chk "AudioStudio: audio-studio-search testid"         grep -q 'audio-studio-search' src/components/AudioStudio.tsx
chk "VisualLookStudio: visual-look-kpis testid"       grep -q 'visual-look-kpis' src/components/VisualLookStudio.tsx
chk "VisualLookStudio: visual-look-search testid"     grep -q 'visual-look-search' src/components/VisualLookStudio.tsx
chk "ProcessNoteStudio: process-note-kpis testid"     grep -q 'process-note-kpis' src/components/ProcessNoteStudio.tsx
chk "ProcessNoteStudio: process-note-search testid"   grep -q 'process-note-search' src/components/ProcessNoteStudio.tsx
chk "SubmissionPackStudio: submission-pack-kpis"      grep -q 'submission-pack-kpis' src/components/SubmissionPackStudio.tsx
chk "SubmissionPackStudio: submission-pack-search"    grep -q 'submission-pack-search' src/components/SubmissionPackStudio.tsx

# ── Security: forbidden patterns ──────────────────────────────────────────────
echo ""
echo "-- Security: forbidden patterns --"
chk "no generateVideo"                                bash -c '! grep -rq "generateVideo" src/components/'
chk "no runVeo"                                       bash -c '! grep -rq "runVeo" src/components/'
chk "no autoCommit"                                   bash -c '! grep -rq "autoCommit" src/components/'
chk "no AIzaSy hardcoded"                             bash -c '! grep -rq "AIzaSy" src/components/'
chk "no bypassGate"                                   bash -c '! grep -rq "bypassGate" src/components/'

# ── Prior phases ──────────────────────────────────────────────────────────────
echo ""
echo "-- Prior phase deliverables --"
chk "phase-bc.spec.ts present"                        test -f tests/e2e/phase-bc.spec.ts
chk "phase-bb.spec.ts present"                        test -f tests/e2e/phase-bb.spec.ts
chk "workflow-command-chat-smoke.sh present"           test -f scripts/workflow-command-chat-smoke.sh

# ── Artifact hygiene ──────────────────────────────────────────────────────────
echo ""
echo "-- Artifact hygiene --"
chk "no qa-report JSON tracked in git"                bash -c '! git ls-files reports/qa/ | grep -q "qa-report-.*\.json"'

# ── TypeScript ────────────────────────────────────────────────────────────────
echo ""
echo "-- TypeScript --"
chk "tsc --noEmit clean"                              npx tsc --noEmit

# ── Package check ─────────────────────────────────────────────────────────────
echo ""
echo "-- package:check --"
chk "npm run package:check passes"                    npm run package:check

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "==================================================="
printf "Phase BD module-data smoke: %d passed  %d failed\n" "$PASS" "$FAIL"
echo "==================================================="

if [[ "$FAIL" -gt 0 ]]; then
  echo "[ERROR] $FAIL check(s) failed — module data integrity not confirmed."
  exit 1
fi

echo "All Phase BD smoke checks passed. Module data gate is clean."
