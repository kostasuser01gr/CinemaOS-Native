#!/usr/bin/env bash
# Phase AC: Shot List Studio smoke — validates component file, index registration,
# required testids, primitive usage, spec file, package script, and security invariants.
# Usage: bash scripts/workflow-shot-list-studio-smoke.sh --confirm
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

echo "=== Phase AC: Shot List Studio Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "ShotListStudio.tsx exists"               "test -f src/components/ShotListStudio.tsx"
chk "phase-ac.spec.ts exists"                 "test -f tests/e2e/phase-ac.spec.ts"
chk "smoke script exists"                     "test -f scripts/workflow-shot-list-studio-smoke.sh"

# ── Index registration ────────────────────────────────────────────────────────
chk "ShotListStudio imported in index.ts"     "grep -q 'import.*ShotListStudio' src/components/index.ts"
chk "shots: ShotListStudio in MODULES"        "grep -q 'shots: ShotListStudio' src/components/index.ts"
chk "Placeholder(ShotList) is removed"        "! grep -q 'Placeholder.*ShotList' src/components/index.ts"

# ── Testids ───────────────────────────────────────────────────────────────────
chk "shot-list-studio testid"                 "grep -q 'shot-list-studio'        src/components/ShotListStudio.tsx"
chk "shot-list-kpis testid"                   "grep -q 'shot-list-kpis'          src/components/ShotListStudio.tsx"
chk "shot-list-search testid"                 "grep -q 'shot-list-search'        src/components/ShotListStudio.tsx"
chk "shot-list-status-filter testid"          "grep -q 'shot-list-status-filter' src/components/ShotListStudio.tsx"
chk "shot-list-table testid"                  "grep -q 'shot-list-table'         src/components/ShotListStudio.tsx"
chk "shot-list-row testid"                    "grep -q 'shot-list-row'           src/components/ShotListStudio.tsx"
chk "shot-list-inspector testid"              "grep -q 'shot-list-inspector'     src/components/ShotListStudio.tsx"
chk "shot-list-thumb testid"                  "grep -q 'shot-list-thumb'         src/components/ShotListStudio.tsx"
chk "shot-list-status-pill testid"            "grep -q 'shot-list-status-pill'   src/components/ShotListStudio.tsx"
chk "shot-list-route-tag testid"              "grep -q 'shot-list-route-tag'     src/components/ShotListStudio.tsx"
chk "shot-list-stars testid"                  "grep -q 'shot-list-stars'         src/components/ShotListStudio.tsx"
chk "shot-list-scene-tag testid"              "grep -q 'shot-list-scene-tag'     src/components/ShotListStudio.tsx"
chk "shot-list-empty testid"                  "grep -q 'shot-list-empty'         src/components/ShotListStudio.tsx"
chk "shot-list-safe-action testid"            "grep -q 'shot-list-safe-action'   src/components/ShotListStudio.tsx"

# ── Primitive usage ───────────────────────────────────────────────────────────
chk "StatusPill used"                         "grep -q 'StatusPill'    src/components/ShotListStudio.tsx"
chk "RouteTag used"                           "grep -q 'RouteTag'      src/components/ShotListStudio.tsx"
chk "Stars used"                              "grep -q '<Stars '       src/components/ShotListStudio.tsx"
chk "Thumb used"                              "grep -q '<Thumb '       src/components/ShotListStudio.tsx"
chk "SceneTag used"                           "grep -q '<SceneTag '    src/components/ShotListStudio.tsx"
chk "MiniKpi used"                            "grep -q '<MiniKpi '     src/components/ShotListStudio.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "no queueVeo call"                        "! grep -q 'queueVeo\|queue_veo\|runQueue\|run_queue' src/components/ShotListStudio.tsx"
chk "no generateVideo call"                   "! grep -q 'generateVideo\|generate_video\|startGeneration' src/components/ShotListStudio.tsx"
chk "no image_gen call"                       "! grep -q 'image_gen\|queueImages\|generateImage' src/components/ShotListStudio.tsx"
chk "no autoCommit"                           "! grep -q 'autoCommit\|auto_commit\|commitAll' src/components/ShotListStudio.tsx"
chk "no external editor launch"               "! grep -q 'openExternal\|shell\.open\|spawnEditor' src/components/ShotListStudio.tsx"
chk "no hardcoded API keys"                   "! grep -q 'AIzaSy\|sk-\|Bearer ' src/components/ShotListStudio.tsx"
chk "Regenerate button is disabled"           "grep -q 'Regenerate' src/components/ShotListStudio.tsx && grep -q 'disabled' src/components/ShotListStudio.tsx"
chk "Queue planned is disabled"               "grep -q 'Queue planned' src/components/ShotListStudio.tsx && grep -q 'disabled' src/components/ShotListStudio.tsx"

# ── Package script ────────────────────────────────────────────────────────────
chk "workflow-shot-list-studio:smoke in package.json" \
    "grep -q 'workflow-shot-list-studio:smoke' package.json"

# ── TypeScript ────────────────────────────────────────────────────────────────
chk "tsc --noEmit clean"                      "npm run typecheck --silent"

echo ""
echo "=== Phase AC smoke: $PASS passed / $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above."
  exit 1
fi
