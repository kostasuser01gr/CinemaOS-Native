#!/usr/bin/env bash
# Phase AF: Asset Manager smoke — validates component file, index registration,
# required testids, primitive usage, spec file, package script, and security invariants.
# Usage: bash scripts/workflow-asset-manager-smoke.sh --confirm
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

echo "=== Phase AF: Asset Manager Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "AssetManagerStudio.tsx exists"          "test -f src/components/AssetManagerStudio.tsx"
chk "phase-af.spec.ts exists"                "test -f tests/e2e/phase-af.spec.ts"
chk "smoke script exists"                    "test -f scripts/workflow-asset-manager-smoke.sh"

# ── Index registration ────────────────────────────────────────────────────────
chk "AssetManagerStudio imported in index.ts" "grep -q 'import.*AssetManagerStudio' src/components/index.ts"
chk "assets: AssetManagerStudio in MODULES"   "grep -q 'assets: AssetManagerStudio' src/components/index.ts"
chk "Placeholder(AssetManager) removed"       "! grep -q 'Placeholder.*AssetManager' src/components/index.ts"

# ── Testids ───────────────────────────────────────────────────────────────────
chk "asset-manager-studio testid"            "grep -q 'asset-manager-studio'       src/components/AssetManagerStudio.tsx"
chk "asset-manager-kpis testid"              "grep -q 'asset-manager-kpis'         src/components/AssetManagerStudio.tsx"
chk "asset-manager-search testid"            "grep -q 'asset-manager-search'       src/components/AssetManagerStudio.tsx"
chk "asset-manager-type-filter testid"       "grep -q 'asset-manager-type-filter'  src/components/AssetManagerStudio.tsx"
chk "asset-manager-table testid"             "grep -q 'asset-manager-table'        src/components/AssetManagerStudio.tsx"
chk "asset-manager-row testid"               "grep -q 'asset-manager-row'          src/components/AssetManagerStudio.tsx"
chk "asset-manager-empty testid"             "grep -q 'asset-manager-empty'        src/components/AssetManagerStudio.tsx"
chk "asset-manager-filename testid"          "grep -q 'asset-manager-filename'     src/components/AssetManagerStudio.tsx"
chk "asset-manager-kind-tag testid"          "grep -q 'asset-manager-kind-tag'     src/components/AssetManagerStudio.tsx"
chk "asset-manager-status-pill testid"       "grep -q 'asset-manager-status-pill'  src/components/AssetManagerStudio.tsx"
chk "asset-manager-stars testid"             "grep -q 'asset-manager-stars'        src/components/AssetManagerStudio.tsx"
chk "asset-manager-linked-shot testid"       "grep -q 'asset-manager-linked-shot'  src/components/AssetManagerStudio.tsx"
chk "asset-manager-safe-action testid"       "grep -q 'asset-manager-safe-action'  src/components/AssetManagerStudio.tsx"

# ── Phase AB primitive usage ──────────────────────────────────────────────────
chk "StatusPill used"                        "grep -q 'StatusPill'  src/components/AssetManagerStudio.tsx"
chk "RouteTag used"                          "grep -q 'RouteTag'    src/components/AssetManagerStudio.tsx"
chk "Stars used"                             "grep -q 'Stars'       src/components/AssetManagerStudio.tsx"
chk "Thumb used"                             "grep -q '<Thumb '     src/components/AssetManagerStudio.tsx"
chk "SceneTag used"                          "grep -q '<SceneTag '  src/components/AssetManagerStudio.tsx"
chk "MiniKpi used"                           "grep -q '<MiniKpi '   src/components/AssetManagerStudio.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "no generate call"           "! grep -q 'generate_video\|generateVideo\|startGeneration' src/components/AssetManagerStudio.tsx"
chk "no veo invocation"          "! grep -q 'invoke.*veo\|veo.*invoke\|runVeo\|startVeo' src/components/AssetManagerStudio.tsx"
chk "no image_gen call"          "! grep -q 'image_gen\|generateImage\|queueImages' src/components/AssetManagerStudio.tsx"
chk "no runQueue call"           "! grep -q \"Actions\.runQueue\|store\.runQueue\|api\.gen\.runQueue\" src/components/AssetManagerStudio.tsx"
chk "no queueVeo call"           "! grep -q 'queueVeo\|queue_veo_batch' src/components/AssetManagerStudio.tsx"
chk "no autoCommit"              "! grep -q 'autoCommit\|auto_commit' src/components/AssetManagerStudio.tsx"
chk "no external editor launch"  "! grep -q 'openExternal\|shell\.open\|spawnEditor' src/components/AssetManagerStudio.tsx"
chk "no file delete operation"   "! grep -q 'deleteFile\|removeAsset\|unlinkAsset\|deleteAsset\|fs\.remove' src/components/AssetManagerStudio.tsx"
chk "no hardcoded API keys"      "! grep -q 'AIzaSy\|sk-\|Bearer ' src/components/AssetManagerStudio.tsx"
chk "Import asset is disabled"   "grep -q 'Import asset' src/components/AssetManagerStudio.tsx && grep -q 'disabled' src/components/AssetManagerStudio.tsx"

# ── Package script ────────────────────────────────────────────────────────────
chk "workflow-asset-manager:smoke in package.json" \
    "grep -q 'workflow-asset-manager:smoke' package.json"

# ── TypeScript ────────────────────────────────────────────────────────────────
chk "tsc --noEmit clean" \
    "cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native && npm run typecheck --silent"

echo ""
echo "=== Phase AF smoke: $PASS passed / $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above."
  exit 1
fi
