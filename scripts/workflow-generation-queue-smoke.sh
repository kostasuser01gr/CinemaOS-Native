#!/usr/bin/env bash
# Phase AD: Generation Queue smoke — validates component file, index registration,
# required testids, primitive usage, spec file, package script, and security invariants.
# Usage: bash scripts/workflow-generation-queue-smoke.sh --confirm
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

echo "=== Phase AD: Generation Queue Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "GenerationQueueStudio.tsx exists"          "test -f src/components/GenerationQueueStudio.tsx"
chk "phase-ad.spec.ts exists"                   "test -f tests/e2e/phase-ad.spec.ts"
chk "smoke script exists"                        "test -f scripts/workflow-generation-queue-smoke.sh"

# ── Index registration ────────────────────────────────────────────────────────
chk "GenerationQueueStudio imported in index.ts" "grep -q 'import.*GenerationQueueStudio' src/components/index.ts"
chk "queue: GenerationQueueStudio in MODULES"    "grep -q 'queue: GenerationQueueStudio' src/components/index.ts"
chk "Placeholder(GenerationQueue) removed"       "! grep -q 'Placeholder.*GenerationQueue' src/components/index.ts"

# ── Testids ───────────────────────────────────────────────────────────────────
chk "generation-queue-studio testid"             "grep -q 'generation-queue-studio'       src/components/GenerationQueueStudio.tsx"
chk "generation-queue-kpis testid"               "grep -q 'generation-queue-kpis'         src/components/GenerationQueueStudio.tsx"
chk "generation-queue-search testid"             "grep -q 'generation-queue-search'       src/components/GenerationQueueStudio.tsx"
chk "generation-queue-status-filter testid"      "grep -q 'generation-queue-status-filter' src/components/GenerationQueueStudio.tsx"
chk "generation-queue-route-filter testid"       "grep -q 'generation-queue-route-filter' src/components/GenerationQueueStudio.tsx"
chk "generation-queue-table testid"              "grep -q 'generation-queue-table'        src/components/GenerationQueueStudio.tsx"
chk "generation-queue-row testid"                "grep -q 'generation-queue-row'          src/components/GenerationQueueStudio.tsx"
chk "generation-queue-empty testid"              "grep -q 'generation-queue-empty'        src/components/GenerationQueueStudio.tsx"
chk "generation-queue-inspector testid"          "grep -q 'generation-queue-inspector'    src/components/GenerationQueueStudio.tsx"
chk "generation-queue-thumb testid"              "grep -q 'generation-queue-thumb'        src/components/GenerationQueueStudio.tsx"
chk "generation-queue-status-pill testid"        "grep -q 'generation-queue-status-pill'  src/components/GenerationQueueStudio.tsx"
chk "generation-queue-route-tag testid"          "grep -q 'generation-queue-route-tag'    src/components/GenerationQueueStudio.tsx"
chk "generation-queue-scene-tag testid"          "grep -q 'generation-queue-scene-tag'    src/components/GenerationQueueStudio.tsx"
chk "generation-queue-progress testid"           "grep -q 'generation-queue-progress'     src/components/GenerationQueueStudio.tsx"
chk "generation-queue-safe-action testid"        "grep -q 'generation-queue-safe-action'  src/components/GenerationQueueStudio.tsx"

# ── Phase AB primitive usage ──────────────────────────────────────────────────
chk "StatusPill used"                            "grep -q 'StatusPill'   src/components/GenerationQueueStudio.tsx"
chk "RouteTag used"                              "grep -q 'RouteTag'     src/components/GenerationQueueStudio.tsx"
chk "Thumb used"                                 "grep -q '<Thumb '      src/components/GenerationQueueStudio.tsx"
chk "SceneTag used"                              "grep -q '<SceneTag '   src/components/GenerationQueueStudio.tsx"
chk "ProgressBar used"                           "grep -q 'ProgressBar'  src/components/GenerationQueueStudio.tsx"
chk "MiniKpi used"                               "grep -q '<MiniKpi '    src/components/GenerationQueueStudio.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "no generate call"                           "! grep -q 'generate_video\|generateVideo\|startGeneration' src/components/GenerationQueueStudio.tsx"
chk "no veo invocation"                          "! grep -q 'invoke.*veo\|veo.*invoke\|runVeo\|startVeo' src/components/GenerationQueueStudio.tsx"
chk "no image_gen call"                          "! grep -q 'image_gen\|generateImage\|queueImages' src/components/GenerationQueueStudio.tsx"
chk "no runQueue call"                           "! grep -q \"Actions\.runQueue\|store\.runQueue\|api\.gen\.runQueue\" src/components/GenerationQueueStudio.tsx"
chk "no queueVeo call"                           "! grep -q 'queueVeo\|queue_veo_batch' src/components/GenerationQueueStudio.tsx"
chk "no autoCommit"                              "! grep -q 'autoCommit\|auto_commit' src/components/GenerationQueueStudio.tsx"
chk "no external editor launch"                  "! grep -q 'openExternal\|shell\.open\|spawnEditor' src/components/GenerationQueueStudio.tsx"
chk "no hardcoded API keys"                      "! grep -q 'AIzaSy\|sk-\|Bearer ' src/components/GenerationQueueStudio.tsx"
chk "Run queue button is disabled"               "grep -q 'Run queue' src/components/GenerationQueueStudio.tsx && grep -q 'disabled' src/components/GenerationQueueStudio.tsx"

# ── Package script ────────────────────────────────────────────────────────────
chk "workflow-generation-queue:smoke in package.json" \
    "grep -q 'workflow-generation-queue:smoke' package.json"

# ── TypeScript ────────────────────────────────────────────────────────────────
chk "tsc --noEmit clean"                         "cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native && npm run typecheck --silent"

echo ""
echo "=== Phase AD smoke: $PASS passed / $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above."
  exit 1
fi
