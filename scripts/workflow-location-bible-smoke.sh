#!/usr/bin/env bash
# Phase AJ: Location Bible smoke — validates component file, index registration,
# required testids, primitive usage, spec file, package script, and security invariants.
# Usage: bash scripts/workflow-location-bible-smoke.sh --confirm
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

echo "=== Phase AJ: Location Bible Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "LocationBibleStudio.tsx exists"    "test -f src/components/LocationBibleStudio.tsx"
chk "phase-aj.spec.ts exists"           "test -f tests/e2e/phase-aj.spec.ts"
chk "smoke script exists"               "test -f scripts/workflow-location-bible-smoke.sh"

# ── Index registration ────────────────────────────────────────────────────────
chk "LocationBibleStudio imported"      "grep -q 'import.*LocationBibleStudio' src/components/index.ts"
chk "locations: LocationBibleStudio"    "grep -q 'locations: LocationBibleStudio' src/components/index.ts"
chk "Placeholder(LocationBible) removed" "! grep -q 'Placeholder.*LocationBible' src/components/index.ts"

# ── Testids ───────────────────────────────────────────────────────────────────
chk "location-bible-studio testid"      "grep -q 'location-bible-studio'      src/components/LocationBibleStudio.tsx"
chk "location-bible-kpis testid"        "grep -q 'location-bible-kpis'        src/components/LocationBibleStudio.tsx"
chk "location-bible-search testid"      "grep -q 'location-bible-search'      src/components/LocationBibleStudio.tsx"
chk "location-bible-filter testid"      "grep -q 'location-bible-filter'      src/components/LocationBibleStudio.tsx"
chk "location-bible-grid testid"        "grep -q 'location-bible-grid'        src/components/LocationBibleStudio.tsx"
chk "location-bible-card testid"        "grep -q 'location-bible-card'        src/components/LocationBibleStudio.tsx"
chk "location-bible-empty testid"       "grep -q 'location-bible-empty'       src/components/LocationBibleStudio.tsx"
chk "location-bible-thumb testid"       "grep -q 'location-bible-thumb'       src/components/LocationBibleStudio.tsx"
chk "location-bible-inspector testid"   "grep -q 'location-bible-inspector'   src/components/LocationBibleStudio.tsx"
chk "location-bible-scene-tag testid"   "grep -q 'location-bible-scene-tag'   src/components/LocationBibleStudio.tsx"
chk "location-bible-linked-shot testid" "grep -q 'location-bible-linked-shot' src/components/LocationBibleStudio.tsx"
chk "location-bible-route-tag testid"   "grep -q 'location-bible-route-tag'   src/components/LocationBibleStudio.tsx"
chk "location-bible-safe-action testid" "grep -q 'location-bible-safe-action' src/components/LocationBibleStudio.tsx"

# ── Phase AB primitive usage ──────────────────────────────────────────────────
chk "MiniKpi used"                       "grep -q '<MiniKpi '     src/components/LocationBibleStudio.tsx"
chk "RouteTag used"                      "grep -q 'RouteTag'      src/components/LocationBibleStudio.tsx"
chk "Thumb used"                         "grep -q '<Thumb '       src/components/LocationBibleStudio.tsx"
chk "SceneTag used"                      "grep -q '<SceneTag '    src/components/LocationBibleStudio.tsx"
chk "StatusPill used"                    "grep -q 'StatusPill'    src/components/LocationBibleStudio.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "no generate call"            "! grep -q 'generate_video\|generateVideo\|startGeneration' src/components/LocationBibleStudio.tsx"
chk "no veo invocation"           "! grep -q 'invoke.*veo\|veo.*invoke\|runVeo\|startVeo' src/components/LocationBibleStudio.tsx"
chk "no image_gen call"           "! grep -q 'image_gen\|generateImage\|queueImages' src/components/LocationBibleStudio.tsx"
chk "no runQueue call"            "! grep -q 'runQueue\|run_queue\|api\.gen\.runQueue' src/components/LocationBibleStudio.tsx"
chk "no queueVeo call"            "! grep -q 'queueVeo\|queue_veo_batch' src/components/LocationBibleStudio.tsx"
chk "no autoCommit"               "! grep -q 'autoCommit\|auto_commit' src/components/LocationBibleStudio.tsx"
chk "no external editor launch"   "! grep -q 'openExternal\|shell\.open\|spawnEditor' src/components/LocationBibleStudio.tsx"
chk "no capability-gate bypass"   "! grep -q 'bypassGate\|forceCapability\|skipGate' src/components/LocationBibleStudio.tsx"
chk "no hardcoded API keys"       "! grep -q 'AIzaSy\|sk-\|Bearer ' src/components/LocationBibleStudio.tsx"
chk "Generate Locations disabled" "grep -q 'Generate Locations' src/components/LocationBibleStudio.tsx && grep -q 'disabled' src/components/LocationBibleStudio.tsx"

# ── Package script ────────────────────────────────────────────────────────────
chk "workflow-location-bible:smoke in package.json" \
    "grep -q 'workflow-location-bible:smoke' package.json"

# ── Store wiring ──────────────────────────────────────────────────────────────
chk "loadLocations in store interface"   "grep -q 'loadLocations.*Promise' src/store/index.ts"
chk "loadLocations in hydrate"           "grep -q 'loadLocations' src/store/index.ts"
chk "load_locations in commands"         "grep -q 'load_locations' src/commands/index.ts"
chk "load_locations in mockBackend"      "grep -q 'load_locations' src/store/mockBackend.ts"

# ── TypeScript ────────────────────────────────────────────────────────────────
chk "tsc --noEmit clean" \
    "cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native && npm run typecheck --silent"

echo ""
echo "=== Phase AJ smoke: $PASS passed / $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above."
  exit 1
fi
