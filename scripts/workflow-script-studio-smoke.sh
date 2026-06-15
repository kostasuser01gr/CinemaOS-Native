#!/usr/bin/env bash
# Phase AG: Script Studio smoke — validates component file, index registration,
# required testids, primitive usage, spec file, package script, and security invariants.
# Usage: bash scripts/workflow-script-studio-smoke.sh --confirm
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

echo "=== Phase AG: Script Studio Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "ScriptStudio.tsx exists"          "test -f src/components/ScriptStudio.tsx"
chk "phase-ag.spec.ts exists"          "test -f tests/e2e/phase-ag.spec.ts"
chk "smoke script exists"              "test -f scripts/workflow-script-studio-smoke.sh"

# ── Index registration ────────────────────────────────────────────────────────
chk "ScriptStudio imported in index.ts"  "grep -q 'import.*ScriptStudio' src/components/index.ts"
chk "script: ScriptStudio in MODULES"    "grep -q 'script: ScriptStudio' src/components/index.ts"
chk "Placeholder(ScriptStudio) removed"  "! grep -q 'Placeholder.*ScriptStudio' src/components/index.ts"

# ── Testids ───────────────────────────────────────────────────────────────────
chk "script-studio testid"              "grep -q 'script-studio'              src/components/ScriptStudio.tsx"
chk "script-studio-kpis testid"         "grep -q 'script-studio-kpis'         src/components/ScriptStudio.tsx"
chk "script-studio-search testid"       "grep -q 'script-studio-search'       src/components/ScriptStudio.tsx"
chk "script-studio-status-filter testid" "grep -q 'script-studio-status-filter' src/components/ScriptStudio.tsx"
chk "script-studio-scene-list testid"   "grep -q 'script-studio-scene-list'   src/components/ScriptStudio.tsx"
chk "script-studio-scene-card testid"   "grep -q 'script-studio-scene-card'   src/components/ScriptStudio.tsx"
chk "script-studio-empty testid"        "grep -q 'script-studio-empty'        src/components/ScriptStudio.tsx"
chk "script-studio-scene-tag testid"    "grep -q 'script-studio-scene-tag'    src/components/ScriptStudio.tsx"
chk "script-studio-status-pill testid"  "grep -q 'script-studio-status-pill'  src/components/ScriptStudio.tsx"
chk "script-studio-progress testid"     "grep -q 'script-studio-progress'     src/components/ScriptStudio.tsx"
chk "script-studio-dialogue-preview testid" "grep -q 'script-studio-dialogue-preview' src/components/ScriptStudio.tsx"
chk "script-studio-action-preview testid"   "grep -q 'script-studio-action-preview'   src/components/ScriptStudio.tsx"
chk "script-studio-safe-action testid"  "grep -q 'script-studio-safe-action'  src/components/ScriptStudio.tsx"

# ── Phase AB primitive usage ──────────────────────────────────────────────────
chk "StatusPill used"                   "grep -q 'StatusPill'    src/components/ScriptStudio.tsx"
chk "SceneTag used"                     "grep -q '<SceneTag '    src/components/ScriptStudio.tsx"
chk "MiniKpi used"                      "grep -q '<MiniKpi '     src/components/ScriptStudio.tsx"
chk "ProgressBar used"                  "grep -q '<ProgressBar ' src/components/ScriptStudio.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "no Gemini invocation"         "! grep -q 'invoke.*gemini\|gemini.*invoke\|runGemini\|callGemini' src/components/ScriptStudio.tsx"
chk "no generate call"             "! grep -q 'generate_video\|generateVideo\|startGeneration' src/components/ScriptStudio.tsx"
chk "no adaptScript execution"     "! grep -v '^\s*//' src/components/ScriptStudio.tsx | grep -q 'adaptScript\|adapt_script\|Actions\.adaptScript'; test \$? -ne 0"
chk "no script rewrite execution"  "! grep -q 'rewriteScript\|rewrite_script\|generateScript' src/components/ScriptStudio.tsx"
chk "no external editor launch"    "! grep -q 'openExternal\|shell\.open\|spawnEditor' src/components/ScriptStudio.tsx"
chk "no file deletion"             "! grep -q 'deleteFile\|removeAsset\|unlinkAsset\|deleteAsset\|fs\.remove' src/components/ScriptStudio.tsx"
chk "no autoCommit"                "! grep -q 'autoCommit\|auto_commit' src/components/ScriptStudio.tsx"
chk "no capability-gate bypass"    "! grep -q 'bypassGate\|forceCapability\|skipGate' src/components/ScriptStudio.tsx"
chk "no hardcoded API keys"        "! grep -q 'AIzaSy\|sk-\|Bearer ' src/components/ScriptStudio.tsx"
chk "Re-adapt is disabled"         "grep -q 'Re-adapt' src/components/ScriptStudio.tsx && grep -q 'disabled' src/components/ScriptStudio.tsx"
chk "Import is disabled"           "grep -q 'Import' src/components/ScriptStudio.tsx && grep -q 'disabled' src/components/ScriptStudio.tsx"

# ── Package script ────────────────────────────────────────────────────────────
chk "workflow-script-studio:smoke in package.json" \
    "grep -q 'workflow-script-studio:smoke' package.json"

# ── TypeScript ────────────────────────────────────────────────────────────────
chk "tsc --noEmit clean" \
    "cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native && npm run typecheck --silent"

echo ""
echo "=== Phase AG smoke: $PASS passed / $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above."
  exit 1
fi
