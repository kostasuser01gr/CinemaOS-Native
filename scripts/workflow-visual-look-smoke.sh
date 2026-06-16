#!/usr/bin/env bash
# Phase AO: Visual Look Studio smoke
# Usage: bash scripts/workflow-visual-look-smoke.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm" >&2
  exit 1
fi

PASS=0; FAIL=0
ok()   { echo "  PASS  $1"; PASS=$((PASS+1)); }
fail() { echo "  FAIL  $1"; FAIL=$((FAIL+1)); }
chk()  { local name="$1"; shift; if eval "$@" >/dev/null 2>&1; then ok "$name"; else fail "$name"; fi; }

echo "=== Phase AO: Visual Look Studio Smoke ==="
echo ""

chk "VisualLookStudio.tsx exists"              "test -f src/components/VisualLookStudio.tsx"
chk "phase-ao.spec.ts exists"                  "test -f tests/e2e/phase-ao.spec.ts"
chk "VisualLookStudio imported in index.ts"    "grep -q 'import.*VisualLookStudio' src/components/index.ts"
chk "visual: VisualLookStudio in MODULES"      "grep -q 'visual: VisualLookStudio' src/components/index.ts"
chk "Placeholder(VisualLook) removed"          "! grep -q 'Placeholder.*VisualLook' src/components/index.ts"

chk "visual-look-studio testid"                "grep -q '\"visual-look-studio\"' src/components/VisualLookStudio.tsx"
chk "visual-look-kpis testid"                  "grep -q 'visual-look-kpis' src/components/VisualLookStudio.tsx"
chk "visual-look-search testid"                "grep -q 'visual-look-search' src/components/VisualLookStudio.tsx"
chk "visual-look-filter testid"                "grep -q 'visual-look-filter' src/components/VisualLookStudio.tsx"
chk "visual-look-grid testid"                  "grep -q 'visual-look-grid' src/components/VisualLookStudio.tsx"
chk "visual-look-card testid"                  "grep -q 'visual-look-card' src/components/VisualLookStudio.tsx"
chk "visual-look-status-pill testid"           "grep -q 'visual-look-status-pill' src/components/VisualLookStudio.tsx"
chk "visual-look-progress testid"              "grep -q 'visual-look-progress' src/components/VisualLookStudio.tsx"
chk "visual-look-thumb testid"                 "grep -q 'visual-look-thumb' src/components/VisualLookStudio.tsx"
chk "visual-look-route-tag testid"             "grep -q 'visual-look-route-tag' src/components/VisualLookStudio.tsx"
chk "visual-look-scene-tag testid"             "grep -q 'visual-look-scene-tag' src/components/VisualLookStudio.tsx"
chk "visual-look-inspector testid"             "grep -q 'visual-look-inspector' src/components/VisualLookStudio.tsx"
chk "visual-look-safe-action testid"           "grep -q 'visual-look-safe-action' src/components/VisualLookStudio.tsx"
chk "visual-look-empty testid"                 "grep -q 'visual-look-empty' src/components/VisualLookStudio.tsx"

chk "color-grade section"                      "grep -q '\"color-grade\"' src/components/VisualLookStudio.tsx"
chk "shot-framing section"                     "grep -q '\"shot-framing\"' src/components/VisualLookStudio.tsx"
chk "scene-palette section"                    "grep -q '\"scene-palette\"' src/components/VisualLookStudio.tsx"
chk "character-design section"                 "grep -q '\"character-design\"' src/components/VisualLookStudio.tsx"
chk "location-atmosphere section"              "grep -q '\"location-atmosphere\"' src/components/VisualLookStudio.tsx"
chk "visual-assets section"                    "grep -q '\"visual-assets\"' src/components/VisualLookStudio.tsx"
chk "export-pack section"                      "grep -q '\"export-pack\"' src/components/VisualLookStudio.tsx"

chk "Generate Stills disabled"                 "grep -q 'Generate Stills' src/components/VisualLookStudio.tsx"
chk "Apply Grade disabled"                     "grep -q 'Apply Grade' src/components/VisualLookStudio.tsx"
chk "Generate Style disabled"                  "grep -q 'Generate Style' src/components/VisualLookStudio.tsx"
chk "no paid generation"                       "grep -q 'no paid generation' src/components/VisualLookStudio.tsx"
chk "no generateVideo call"                    "! grep -q 'generateVideo' src/components/VisualLookStudio.tsx"
chk "no image_gen call"                        "! grep -q 'image_gen' src/components/VisualLookStudio.tsx"
chk "sectionStatus helper"                     "grep -q 'function sectionStatus' src/components/VisualLookStudio.tsx"
chk "pctOf helper"                             "grep -q 'function pctOf' src/components/VisualLookStudio.tsx"
chk "itemLabel helper"                         "grep -q 'function itemLabel' src/components/VisualLookStudio.tsx"
chk "Character approved field used"            "grep -q 'approved === 1' src/components/VisualLookStudio.tsx"

chk "test 659 present"                         "grep -q '659' tests/e2e/phase-ao.spec.ts"
chk "test 678 present"                         "grep -q '678' tests/e2e/phase-ao.spec.ts"
chk "__cinemaInvokeReady check"                "grep -q '__cinemaInvokeReady' tests/e2e/phase-ao.spec.ts"
chk "nav-visual click"                         "grep -q 'nav-visual' tests/e2e/phase-ao.spec.ts"
chk "workflow-visual-look:smoke in package.json" "grep -q 'workflow-visual-look:smoke' package.json"

chk "tsc --noEmit passes" "npm run typecheck"

echo ""
echo "─────────────────────────────────────"
echo "  passed: ${PASS}  failed: ${FAIL}"
[[ $FAIL -gt 0 ]] && echo "  FAILURES DETECTED" && exit 1
echo "  ALL PASS"
