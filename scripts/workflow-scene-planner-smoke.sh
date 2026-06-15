#!/usr/bin/env bash
# Phase AH: Scene Planner smoke — validates component file, index registration,
# required testids, primitive usage, spec file, package script, and security invariants.
# Usage: bash scripts/workflow-scene-planner-smoke.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm" >&2
  exit 1
fi

PASS=0
FAIL=0

ok()   { echo "  PASS  $1"; PASS=$((PASS+1)); }
fail() { echo "  FAIL  $1"; FAIL=$((FAIL+1)); }
chk()  { local name="$1"; shift; if eval "$@" >/dev/null 2>&1; then ok "$name"; else fail "$name"; fi; }

echo "=== Phase AH: Scene Planner Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "ScenePlannerStudio.tsx exists"     "test -f src/components/ScenePlannerStudio.tsx"
chk "phase-ah.spec.ts exists"           "test -f tests/e2e/phase-ah.spec.ts"
chk "smoke script exists"               "test -f scripts/workflow-scene-planner-smoke.sh"

# ── Index registration ────────────────────────────────────────────────────────
chk "ScenePlannerStudio imported"       "grep -q 'import.*ScenePlannerStudio' src/components/index.ts"
chk "scenes: ScenePlannerStudio"        "grep -q 'scenes: ScenePlannerStudio' src/components/index.ts"
chk "Placeholder(ScenePlanner) removed" "! grep -q 'Placeholder.*ScenePlanner' src/components/index.ts"

# ── Testids ───────────────────────────────────────────────────────────────────
chk "scene-planner-studio testid"       "grep -q 'scene-planner-studio'       src/components/ScenePlannerStudio.tsx"
chk "scene-planner-kpis testid"         "grep -q 'scene-planner-kpis'         src/components/ScenePlannerStudio.tsx"
chk "scene-planner-search testid"       "grep -q 'scene-planner-search'       src/components/ScenePlannerStudio.tsx"
chk "scene-planner-status-filter testid" "grep -q 'scene-planner-status-filter' src/components/ScenePlannerStudio.tsx"
chk "scene-planner-list testid"         "grep -q 'scene-planner-list'         src/components/ScenePlannerStudio.tsx"
chk "scene-planner-card testid"         "grep -q 'scene-planner-card'         src/components/ScenePlannerStudio.tsx"
chk "scene-planner-empty testid"        "grep -q 'scene-planner-empty'        src/components/ScenePlannerStudio.tsx"
chk "scene-planner-inspector testid"    "grep -q 'scene-planner-inspector'    src/components/ScenePlannerStudio.tsx"
chk "scene-planner-scene-tag testid"    "grep -q 'scene-planner-scene-tag'    src/components/ScenePlannerStudio.tsx"
chk "scene-planner-status-pill testid"  "grep -q 'scene-planner-status-pill'  src/components/ScenePlannerStudio.tsx"
chk "scene-planner-progress testid"     "grep -q 'scene-planner-progress'     src/components/ScenePlannerStudio.tsx"
chk "scene-planner-related-shot testid" "grep -q 'scene-planner-related-shot' src/components/ScenePlannerStudio.tsx"
chk "scene-planner-safe-action testid"  "grep -q 'scene-planner-safe-action'  src/components/ScenePlannerStudio.tsx"

# ── Phase AB primitive usage ──────────────────────────────────────────────────
chk "StatusPill used"                   "grep -q 'StatusPill'    src/components/ScenePlannerStudio.tsx"
chk "SceneTag used"                     "grep -q '<SceneTag '    src/components/ScenePlannerStudio.tsx"
chk "MiniKpi used"                      "grep -q '<MiniKpi '     src/components/ScenePlannerStudio.tsx"
chk "ProgressBar used"                  "grep -q '<ProgressBar ' src/components/ScenePlannerStudio.tsx"
chk "RouteTag used"                     "grep -q 'RouteTag'      src/components/ScenePlannerStudio.tsx"
chk "Thumb used"                        "grep -q '<Thumb '       src/components/ScenePlannerStudio.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "no generate call"           "! grep -q 'generate_video\|generateVideo\|startGeneration' src/components/ScenePlannerStudio.tsx"
chk "no veo invocation"          "! grep -q 'invoke.*veo\|veo.*invoke\|runVeo\|startVeo' src/components/ScenePlannerStudio.tsx"
chk "no image_gen call"          "! grep -q 'image_gen\|generateImage\|queueImages' src/components/ScenePlannerStudio.tsx"
chk "no runQueue call"           "! grep -q 'runQueue\|run_queue\|api\.gen\.runQueue' src/components/ScenePlannerStudio.tsx"
chk "no queueVeo call"           "! grep -q 'queueVeo\|queue_veo_batch' src/components/ScenePlannerStudio.tsx"
chk "no autoCommit"              "! grep -q 'autoCommit\|auto_commit' src/components/ScenePlannerStudio.tsx"
chk "no external editor launch"  "! grep -q 'openExternal\|shell\.open\|spawnEditor' src/components/ScenePlannerStudio.tsx"
chk "no capability-gate bypass"  "! grep -q 'bypassGate\|forceCapability\|skipGate' src/components/ScenePlannerStudio.tsx"
chk "no hardcoded API keys"      "! grep -q 'AIzaSy\|sk-\|Bearer ' src/components/ScenePlannerStudio.tsx"
chk "Rebuild plan is disabled"   "grep -q 'Rebuild plan' src/components/ScenePlannerStudio.tsx && grep -q 'disabled' src/components/ScenePlannerStudio.tsx"

# ── Package script ────────────────────────────────────────────────────────────
chk "workflow-scene-planner:smoke in package.json" \
    "grep -q 'workflow-scene-planner:smoke' package.json"

# ── TypeScript ────────────────────────────────────────────────────────────────
chk "tsc --noEmit clean" \
    "cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native && npm run typecheck --silent"

echo ""
echo "=== Phase AH smoke: $PASS passed / $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above."
  exit 1
fi
