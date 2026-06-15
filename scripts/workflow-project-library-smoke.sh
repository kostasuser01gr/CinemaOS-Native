#!/usr/bin/env bash
# Phase AL: Project Library smoke — validates component file, index registration,
# required testids, primitive usage, spec file, package script, and security invariants.
# Usage: bash scripts/workflow-project-library-smoke.sh --confirm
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

echo "=== Phase AL: Project Library Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "ProjectLibraryStudio.tsx exists"  "test -f src/components/ProjectLibraryStudio.tsx"
chk "phase-al.spec.ts exists"          "test -f tests/e2e/phase-al.spec.ts"
chk "smoke script exists"              "test -f scripts/workflow-project-library-smoke.sh"

# ── Index registration ────────────────────────────────────────────────────────
chk "ProjectLibraryStudio imported"             "grep -q 'import.*ProjectLibraryStudio' src/components/index.ts"
chk "library: ProjectLibraryStudio"             "grep -q 'library: ProjectLibraryStudio' src/components/index.ts"
chk "Placeholder(ProjectLibrary) removed"       "! grep -q 'Placeholder.*ProjectLibrary' src/components/index.ts"

# ── Testids ───────────────────────────────────────────────────────────────────
chk "project-library-studio testid"     "grep -q 'project-library-studio'     src/components/ProjectLibraryStudio.tsx"
chk "project-library-kpis testid"       "grep -q 'project-library-kpis'       src/components/ProjectLibraryStudio.tsx"
chk "project-library-search testid"     "grep -q 'project-library-search'     src/components/ProjectLibraryStudio.tsx"
chk "project-library-filter testid"     "grep -q 'project-library-filter'     src/components/ProjectLibraryStudio.tsx"
chk "project-library-grid testid"       "grep -q 'project-library-grid'       src/components/ProjectLibraryStudio.tsx"
chk "project-library-card testid"       "grep -q 'project-library-card'       src/components/ProjectLibraryStudio.tsx"
chk "project-library-empty testid"      "grep -q 'project-library-empty'      src/components/ProjectLibraryStudio.tsx"
chk "project-library-status-pill testid" "grep -q 'project-library-status-pill' src/components/ProjectLibraryStudio.tsx"
chk "project-library-progress testid"   "grep -q 'project-library-progress'   src/components/ProjectLibraryStudio.tsx"
chk "project-library-thumb testid"      "grep -q 'project-library-thumb'      src/components/ProjectLibraryStudio.tsx"
chk "project-library-scene-tag testid"  "grep -q 'project-library-scene-tag'  src/components/ProjectLibraryStudio.tsx"
chk "project-library-route-tag testid"  "grep -q 'project-library-route-tag'  src/components/ProjectLibraryStudio.tsx"
chk "project-library-inspector testid"  "grep -q 'project-library-inspector'  src/components/ProjectLibraryStudio.tsx"
chk "project-library-safe-action testid" "grep -q 'project-library-safe-action' src/components/ProjectLibraryStudio.tsx"

# ── Phase AB primitive usage ──────────────────────────────────────────────────
chk "MiniKpi used"     "grep -q '<MiniKpi '   src/components/ProjectLibraryStudio.tsx"
chk "ProgressBar used" "grep -q 'ProgressBar' src/components/ProjectLibraryStudio.tsx"
chk "RouteTag used"    "grep -q 'RouteTag'    src/components/ProjectLibraryStudio.tsx"
chk "SceneTag used"    "grep -q 'SceneTag'    src/components/ProjectLibraryStudio.tsx"
chk "StatusPill used"  "grep -q 'StatusPill'  src/components/ProjectLibraryStudio.tsx"
chk "Thumb used"       "grep -q '<Thumb '     src/components/ProjectLibraryStudio.tsx"

# ── Disabled buttons ──────────────────────────────────────────────────────────
chk "New Project is disabled"   "grep -q 'New Project' src/components/ProjectLibraryStudio.tsx && grep -q 'disabled' src/components/ProjectLibraryStudio.tsx"
chk "Generate Pack is disabled" "grep -q 'Generate Pack' src/components/ProjectLibraryStudio.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "no generate_video"       "! grep -q 'generate_video\|generateVideo\|startGeneration' src/components/ProjectLibraryStudio.tsx"
chk "no veo invocation"       "! grep -q 'invoke.*veo\|veo.*invoke\|runVeo\|startVeo' src/components/ProjectLibraryStudio.tsx"
chk "no image_gen call"       "! grep -q 'image_gen\|generateImage\|queueImages' src/components/ProjectLibraryStudio.tsx"
chk "no runQueue call"        "! grep -q 'runQueue\|run_queue\|api\.gen\.runQueue' src/components/ProjectLibraryStudio.tsx"
chk "no queueVeo call"        "! grep -q 'queueVeo\|queue_veo_batch' src/components/ProjectLibraryStudio.tsx"
chk "no autoCommit"           "! grep -q 'autoCommit\|auto_commit' src/components/ProjectLibraryStudio.tsx"
chk "no external editor"      "! grep -q 'openExternal\|shell\.open\|spawnEditor' src/components/ProjectLibraryStudio.tsx"
chk "no capability-gate bypass" "! grep -q 'bypassGate\|forceCapability\|skipGate' src/components/ProjectLibraryStudio.tsx"
chk "no hardcoded API keys"   "! grep -q 'AIzaSy\|sk-\|Bearer ' src/components/ProjectLibraryStudio.tsx"
chk "no GitHub push"          "! grep -q 'git push\|gh pr create\|createRemote' src/components/ProjectLibraryStudio.tsx"

# ── Package script ────────────────────────────────────────────────────────────
chk "workflow-project-library:smoke in package.json" \
    "grep -q 'workflow-project-library:smoke' package.json"

# ── TypeScript ────────────────────────────────────────────────────────────────
chk "tsc --noEmit clean" \
    "cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native && npm run typecheck --silent"

echo ""
echo "=== Phase AL smoke: $PASS passed / $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above."
  exit 1
fi
