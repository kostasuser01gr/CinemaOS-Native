#!/usr/bin/env bash
# Phase AK: Prompt Studio smoke — validates component file, index registration,
# required testids, primitive usage, spec file, package script, and security invariants.
# Usage: bash scripts/workflow-prompt-studio-smoke.sh --confirm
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

echo "=== Phase AK: Prompt Studio Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "PromptStudio.tsx exists"           "test -f src/components/PromptStudio.tsx"
chk "phase-ak.spec.ts exists"           "test -f tests/e2e/phase-ak.spec.ts"
chk "smoke script exists"               "test -f scripts/workflow-prompt-studio-smoke.sh"

# ── Index registration ────────────────────────────────────────────────────────
chk "PromptStudio imported"             "grep -q 'import.*PromptStudio' src/components/index.ts"
chk "prompts: PromptStudio"             "grep -q 'prompts: PromptStudio' src/components/index.ts"
chk "Placeholder(PromptStudio) removed" "! grep -q 'Placeholder.*PromptStudio' src/components/index.ts"

# ── Testids ───────────────────────────────────────────────────────────────────
chk "prompt-studio testid"              "grep -q 'prompt-studio\"'             src/components/PromptStudio.tsx"
chk "prompt-studio-kpis testid"         "grep -q 'prompt-studio-kpis'          src/components/PromptStudio.tsx"
chk "prompt-studio-search testid"       "grep -q 'prompt-studio-search'        src/components/PromptStudio.tsx"
chk "prompt-studio-filter testid"       "grep -q 'prompt-studio-filter'        src/components/PromptStudio.tsx"
chk "prompt-studio-list testid"         "grep -q 'prompt-studio-list'          src/components/PromptStudio.tsx"
chk "prompt-studio-card testid"         "grep -q 'prompt-studio-card'          src/components/PromptStudio.tsx"
chk "prompt-studio-empty testid"        "grep -q 'prompt-studio-empty'         src/components/PromptStudio.tsx"
chk "prompt-studio-scene-tag testid"    "grep -q 'prompt-studio-scene-tag'     src/components/PromptStudio.tsx"
chk "prompt-studio-shot-preview testid" "grep -q 'prompt-studio-shot-preview'  src/components/PromptStudio.tsx"
chk "prompt-studio-route-tag testid"    "grep -q 'prompt-studio-route-tag'     src/components/PromptStudio.tsx"
chk "prompt-studio-prompt-text testid"  "grep -q 'prompt-studio-prompt-text'   src/components/PromptStudio.tsx"
chk "prompt-studio-inspector testid"    "grep -q 'prompt-studio-inspector'     src/components/PromptStudio.tsx"
chk "prompt-studio-safe-action testid"  "grep -q 'prompt-studio-safe-action'   src/components/PromptStudio.tsx"

# ── Phase AB primitive usage ──────────────────────────────────────────────────
chk "MiniKpi used"                       "grep -q '<MiniKpi '     src/components/PromptStudio.tsx"
chk "RouteTag used"                      "grep -q 'RouteTag'      src/components/PromptStudio.tsx"
chk "Thumb used"                         "grep -q '<Thumb '       src/components/PromptStudio.tsx"
chk "SceneTag used"                      "grep -q '<SceneTag '    src/components/PromptStudio.tsx"
chk "StatusPill used"                    "grep -q 'StatusPill'    src/components/PromptStudio.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "no generate call"            "! grep -q 'generate_video\|generateVideo\|startGeneration' src/components/PromptStudio.tsx"
chk "no veo invocation"           "! grep -q 'invoke.*veo\|veo.*invoke\|runVeo\|startVeo' src/components/PromptStudio.tsx"
chk "no image_gen call"           "! grep -q 'image_gen\|generateImage\|queueImages' src/components/PromptStudio.tsx"
chk "no runQueue call"            "! grep -q 'runQueue\|run_queue\|api\.gen\.runQueue' src/components/PromptStudio.tsx"
chk "no queueVeo call"            "! grep -q 'queueVeo\|queue_veo_batch' src/components/PromptStudio.tsx"
chk "no autoCommit"               "! grep -q 'autoCommit\|auto_commit' src/components/PromptStudio.tsx"
chk "no external editor launch"   "! grep -q 'openExternal\|shell\.open\|spawnEditor' src/components/PromptStudio.tsx"
chk "no capability-gate bypass"   "! grep -q 'bypassGate\|forceCapability\|skipGate' src/components/PromptStudio.tsx"
chk "no hardcoded API keys"       "! grep -q 'AIzaSy\|sk-\|Bearer ' src/components/PromptStudio.tsx"
chk "no generatePrompts call"     "! grep -q 'generatePrompts\|generate_prompts\|generatePromptPack' src/components/PromptStudio.tsx"
chk "Regenerate all is disabled"  "grep -q 'Regenerate all' src/components/PromptStudio.tsx && grep -q 'disabled' src/components/PromptStudio.tsx"

# ── Package script ────────────────────────────────────────────────────────────
chk "workflow-prompt-studio:smoke in package.json" \
    "grep -q 'workflow-prompt-studio:smoke' package.json"

# ── TypeScript ────────────────────────────────────────────────────────────────
chk "tsc --noEmit clean" \
    "cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native && npm run typecheck --silent"

echo ""
echo "=== Phase AK smoke: $PASS passed / $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above."
  exit 1
fi
