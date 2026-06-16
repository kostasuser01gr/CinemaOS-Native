#!/usr/bin/env bash
# workflow-lazy-modules-smoke.sh — Phase AW: Lazy Module Registry smoke.
# Verifies that all 29 modules are wired through React.lazy(), that the
# Suspense boundary is present in App.tsx, and that the code splits cleanly.
# Usage: bash scripts/workflow-lazy-modules-smoke.sh --confirm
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

echo "=== Phase AW: Lazy Module Registry Smoke ==="

# ── lazyComp helper present ───────────────────────────────────────────────────
echo ""
echo "-- lazyComp helper --"
chk "lazyComp function defined"               grep -q 'function lazyComp' src/components/index.ts
chk "lazyComp uses React.lazy"                grep -q 'lazy(factory)' src/components/index.ts

# ── All 29 modules use lazyComp ───────────────────────────────────────────────
echo ""
echo "-- All 29 modules are lazy --"
chk "CommandCenter lazy"                      grep -q 'CommandCenter.*lazyComp\|lazyComp.*CommandCenter' src/components/index.ts
chk "TimelineModule lazy"                     grep -q 'TimelineModule.*lazyComp\|lazyComp.*TimelineModule\|import.*CoreModules.*TimelineModule' src/components/index.ts
chk "RenderModule lazy"                       grep -q 'RenderModule.*lazyComp\|lazyComp.*RenderModule\|import.*CoreModules.*RenderModule' src/components/index.ts
chk "CaptionModule lazy"                      grep -q 'CaptionModule.*lazyComp\|lazyComp.*CaptionModule\|import.*CoreModules.*CaptionModule' src/components/index.ts
chk "QaModule lazy"                           grep -q 'QaModule.*lazyComp\|lazyComp.*QaModule\|import.*CoreModules.*QaModule' src/components/index.ts
chk "NodeGraphModule lazy"                    grep -q 'NodeGraphModule.*lazyComp\|lazyComp.*NodeGraphModule' src/components/index.ts
chk "AgentPanelModule lazy"                   grep -q 'AgentPanelModule.*lazyComp\|lazyComp.*AgentPanelModule' src/components/index.ts
chk "SelfHealPanelModule lazy"                grep -q 'SelfHealPanelModule.*lazyComp\|lazyComp.*SelfHealPanelModule' src/components/index.ts
chk "AuditPanelModule lazy"                   grep -q 'AuditPanelModule.*lazyComp\|lazyComp.*AuditPanelModule' src/components/index.ts
chk "DeliveryPanelModule lazy"                grep -q 'DeliveryPanelModule.*lazyComp\|lazyComp.*DeliveryPanelModule' src/components/index.ts
chk "NativeReadinessPanelModule lazy"         grep -q 'NativeReadinessPanelModule.*lazyComp\|lazyComp.*NativeReadinessPanelModule' src/components/index.ts
chk "CapabilityCenterModule lazy"             grep -q 'CapabilityCenterModule.*lazyComp\|lazyComp.*CapabilityCenterModule' src/components/index.ts
chk "GeminiProductionPanelModule lazy"        grep -q 'GeminiProductionPanelModule.*lazyComp\|lazyComp.*GeminiProductionPanelModule' src/components/index.ts
chk "AIDraftsPanelModule lazy"                grep -q 'AIDraftsPanelModule.*lazyComp\|lazyComp.*AIDraftsPanelModule' src/components/index.ts
chk "ShotListStudio lazy"                     grep -q 'ShotListStudio.*lazyComp\|lazyComp.*ShotListStudio' src/components/index.ts
chk "GenerationQueueStudio lazy"              grep -q 'GenerationQueueStudio.*lazyComp\|lazyComp.*GenerationQueueStudio' src/components/index.ts
chk "ClipReviewBoard lazy"                    grep -q 'ClipReviewBoard.*lazyComp\|lazyComp.*ClipReviewBoard' src/components/index.ts
chk "AssetManagerStudio lazy"                 grep -q 'AssetManagerStudio.*lazyComp\|lazyComp.*AssetManagerStudio' src/components/index.ts
chk "ScriptStudio lazy"                       grep -q 'ScriptStudio.*lazyComp\|lazyComp.*ScriptStudio' src/components/index.ts
chk "ScenePlannerStudio lazy"                 grep -q 'ScenePlannerStudio.*lazyComp\|lazyComp.*ScenePlannerStudio' src/components/index.ts
chk "CharacterBibleStudio lazy"               grep -q 'CharacterBibleStudio.*lazyComp\|lazyComp.*CharacterBibleStudio' src/components/index.ts
chk "LocationBibleStudio lazy"                grep -q 'LocationBibleStudio.*lazyComp\|lazyComp.*LocationBibleStudio' src/components/index.ts
chk "PromptStudio lazy"                       grep -q 'PromptStudio.*lazyComp\|lazyComp.*PromptStudio' src/components/index.ts
chk "ProjectLibraryStudio lazy"               grep -q 'ProjectLibraryStudio.*lazyComp\|lazyComp.*ProjectLibraryStudio' src/components/index.ts
chk "GoogleIntegrationStudio lazy"            grep -q 'GoogleIntegrationStudio.*lazyComp\|lazyComp.*GoogleIntegrationStudio' src/components/index.ts
chk "AudioStudio lazy"                        grep -q 'AudioStudio.*lazyComp\|lazyComp.*AudioStudio' src/components/index.ts
chk "VisualLookStudio lazy"                   grep -q 'VisualLookStudio.*lazyComp\|lazyComp.*VisualLookStudio' src/components/index.ts
chk "ProcessNoteStudio lazy"                  grep -q 'ProcessNoteStudio.*lazyComp\|lazyComp.*ProcessNoteStudio' src/components/index.ts
chk "SubmissionPackStudio lazy"               grep -q 'SubmissionPackStudio.*lazyComp\|lazyComp.*SubmissionPackStudio' src/components/index.ts

# ── No static imports of module components remain ─────────────────────────────
echo ""
echo "-- No static import of module components --"
chk "no static import of CommandCenter in index.ts"     bash -c '! grep -q "^import.*CommandCenter" src/components/index.ts'
chk "no static import of CoreModules in index.ts"       bash -c '! grep -q "^import.*CoreModules" src/components/index.ts'
chk "no static import of NodeGraph in index.ts"         bash -c '! grep -q "^import.*NodeGraph" src/components/index.ts'
chk "no static import of ShotListStudio in index.ts"    bash -c '! grep -q "^import.*ShotListStudio" src/components/index.ts'

# ── App.tsx has Suspense ──────────────────────────────────────────────────────
echo ""
echo "-- App.tsx Suspense boundary --"
chk "App imports Suspense"                    grep -q 'Suspense' src/App.tsx
chk "App uses Suspense wrapper"               grep -q '<Suspense' src/App.tsx
chk "App has ModuleFallback"                  grep -q 'ModuleFallback' src/App.tsx
chk "ModuleFallback has testid"               grep -q 'module-fallback' src/App.tsx

# ── Placeholder still retained ────────────────────────────────────────────────
echo ""
echo "-- Placeholder retained --"
chk "Placeholder exported"                    grep -q 'export.*Placeholder' src/components/index.ts

# ── Phase AW spec present ─────────────────────────────────────────────────────
echo ""
echo "-- Phase AW deliverables --"
chk "phase-aw.spec.ts exists"                 test -f tests/e2e/phase-aw.spec.ts
chk "workflow-lazy-modules-smoke.sh exists"   test -f scripts/workflow-lazy-modules-smoke.sh

# ── Security invariants still hold ───────────────────────────────────────────
echo ""
echo "-- Security invariants --"
chk "no generateVideo in components"          bash -c '! grep -rq "generateVideo" src/components/'
chk "no runVeo in components"                 bash -c '! grep -rq "runVeo" src/components/'
chk "no autoCommit in components"             bash -c '! grep -rq "autoCommit" src/components/'
chk "no git push in components"               bash -c '! grep -rq "git push" src/components/'
chk "no AIzaSy hardcoded"                     bash -c '! grep -rq "AIzaSy" src/components/'

# ── TypeScript ────────────────────────────────────────────────────────────────
echo ""
echo "-- TypeScript --"
chk "tsc --noEmit"                            npx tsc --noEmit

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "==================================================="
printf "Phase AW smoke: %d passed  %d failed\n" "$PASS" "$FAIL"
echo "==================================================="

if [[ "$FAIL" -gt 0 ]]; then
  echo "[ERROR] $FAIL check(s) failed."
  exit 1
fi

echo "All Phase AW smoke checks passed."
