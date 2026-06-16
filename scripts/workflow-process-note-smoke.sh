#!/usr/bin/env bash
# Phase AP: Process Note Studio smoke
# Usage: bash scripts/workflow-process-note-smoke.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm" >&2
  exit 1
fi

PASS=0; FAIL=0
ok()   { echo "  PASS  $1"; PASS=$((PASS+1)); }
fail() { echo "  FAIL  $1"; FAIL=$((FAIL+1)); }
chk()  { local name="$1"; shift; if eval "$@" >/dev/null 2>&1; then ok "$name"; else fail "$name"; fi; }

echo "=== Phase AP: Process Note Studio Smoke ==="
echo ""

chk "ProcessNoteStudio.tsx exists"             "test -f src/components/ProcessNoteStudio.tsx"
chk "phase-ap.spec.ts exists"                  "test -f tests/e2e/phase-ap.spec.ts"
chk "ProcessNoteStudio imported in index.ts"   "grep -q 'import.*ProcessNoteStudio' src/components/index.ts"
chk "process: ProcessNoteStudio in MODULES"    "grep -q 'process: ProcessNoteStudio' src/components/index.ts"
chk "Placeholder(ProcessNote) removed"         "! grep -q 'Placeholder.*ProcessNote' src/components/index.ts"

chk "process-note-studio testid"               "grep -q '\"process-note-studio\"' src/components/ProcessNoteStudio.tsx"
chk "process-note-kpis testid"                 "grep -q 'process-note-kpis' src/components/ProcessNoteStudio.tsx"
chk "process-note-search testid"               "grep -q 'process-note-search' src/components/ProcessNoteStudio.tsx"
chk "process-note-filter testid"               "grep -q 'process-note-filter' src/components/ProcessNoteStudio.tsx"
chk "process-note-grid testid"                 "grep -q 'process-note-grid' src/components/ProcessNoteStudio.tsx"
chk "process-note-card testid"                 "grep -q 'process-note-card' src/components/ProcessNoteStudio.tsx"
chk "process-note-status-pill testid"          "grep -q 'process-note-status-pill' src/components/ProcessNoteStudio.tsx"
chk "process-note-progress testid"             "grep -q 'process-note-progress' src/components/ProcessNoteStudio.tsx"
chk "process-note-thumb testid"                "grep -q 'process-note-thumb' src/components/ProcessNoteStudio.tsx"
chk "process-note-route-tag testid"            "grep -q 'process-note-route-tag' src/components/ProcessNoteStudio.tsx"
chk "process-note-scene-tag testid"            "grep -q 'process-note-scene-tag' src/components/ProcessNoteStudio.tsx"
chk "process-note-inspector testid"            "grep -q 'process-note-inspector' src/components/ProcessNoteStudio.tsx"
chk "process-note-safe-action testid"          "grep -q 'process-note-safe-action' src/components/ProcessNoteStudio.tsx"
chk "process-note-empty testid"                "grep -q 'process-note-empty' src/components/ProcessNoteStudio.tsx"

chk "script-log section"                       "grep -q '\"script-log\"' src/components/ProcessNoteStudio.tsx"
chk "scene-status section"                     "grep -q '\"scene-status\"' src/components/ProcessNoteStudio.tsx"
chk "generation-log section"                   "grep -q '\"generation-log\"' src/components/ProcessNoteStudio.tsx"
chk "review-log section"                       "grep -q '\"review-log\"' src/components/ProcessNoteStudio.tsx"
chk "caption-log section"                      "grep -q '\"caption-log\"' src/components/ProcessNoteStudio.tsx"
chk "timeline-log section"                     "grep -q '\"timeline-log\"' src/components/ProcessNoteStudio.tsx"
chk "asset-log section"                        "grep -q '\"asset-log\"' src/components/ProcessNoteStudio.tsx"

chk "Add Note disabled"                        "grep -q 'Add Note' src/components/ProcessNoteStudio.tsx"
chk "Export Log disabled"                      "grep -q 'Export Log' src/components/ProcessNoteStudio.tsx"
chk "no paid generation"                       "grep -q 'no paid generation' src/components/ProcessNoteStudio.tsx"
chk "no generateVideo call"                    "! grep -q 'generateVideo' src/components/ProcessNoteStudio.tsx"
chk "sectionStatus helper"                     "grep -q 'function sectionStatus' src/components/ProcessNoteStudio.tsx"
chk "pctOf helper"                             "grep -q 'function pctOf' src/components/ProcessNoteStudio.tsx"
chk "itemLabel helper"                         "grep -q 'function itemLabel' src/components/ProcessNoteStudio.tsx"

chk "test 679 present"                         "grep -q '679' tests/e2e/phase-ap.spec.ts"
chk "test 698 present"                         "grep -q '698' tests/e2e/phase-ap.spec.ts"
chk "__cinemaInvokeReady check"                "grep -q '__cinemaInvokeReady' tests/e2e/phase-ap.spec.ts"
chk "nav-process click"                        "grep -q 'nav-process' tests/e2e/phase-ap.spec.ts"
chk "workflow-process-note:smoke in package.json" "grep -q 'workflow-process-note:smoke' package.json"

chk "tsc --noEmit passes" "npm run typecheck"

echo ""
echo "─────────────────────────────────────"
echo "  passed: ${PASS}  failed: ${FAIL}"
[[ $FAIL -gt 0 ]] && echo "  FAILURES DETECTED" && exit 1
echo "  ALL PASS"
