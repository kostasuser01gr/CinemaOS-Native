#!/usr/bin/env bash
# Phase AI: Character Bible smoke — validates component file, index registration,
# required testids, primitive usage, spec file, package script, and security invariants.
# Usage: bash scripts/workflow-character-bible-smoke.sh --confirm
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

echo "=== Phase AI: Character Bible Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "CharacterBibleStudio.tsx exists"   "test -f src/components/CharacterBibleStudio.tsx"
chk "phase-ai.spec.ts exists"           "test -f tests/e2e/phase-ai.spec.ts"
chk "smoke script exists"               "test -f scripts/workflow-character-bible-smoke.sh"

# ── Index registration ────────────────────────────────────────────────────────
chk "CharacterBibleStudio imported"     "grep -q 'import.*CharacterBibleStudio' src/components/index.ts"
chk "characters: CharacterBibleStudio"  "grep -q 'characters: CharacterBibleStudio' src/components/index.ts"
chk "Placeholder(CharacterBible) removed" "! grep -q 'Placeholder.*CharacterBible' src/components/index.ts"

# ── Testids ───────────────────────────────────────────────────────────────────
chk "character-bible-studio testid"      "grep -q 'character-bible-studio'      src/components/CharacterBibleStudio.tsx"
chk "character-bible-kpis testid"        "grep -q 'character-bible-kpis'        src/components/CharacterBibleStudio.tsx"
chk "character-bible-search testid"      "grep -q 'character-bible-search'      src/components/CharacterBibleStudio.tsx"
chk "character-bible-role-filter testid" "grep -q 'character-bible-role-filter' src/components/CharacterBibleStudio.tsx"
chk "character-bible-list testid"        "grep -q 'character-bible-list'        src/components/CharacterBibleStudio.tsx"
chk "character-bible-card testid"        "grep -q 'character-bible-card'        src/components/CharacterBibleStudio.tsx"
chk "character-bible-empty testid"       "grep -q 'character-bible-empty'       src/components/CharacterBibleStudio.tsx"
chk "character-bible-inspector testid"   "grep -q 'character-bible-inspector'   src/components/CharacterBibleStudio.tsx"
chk "character-bible-role-tag testid"    "grep -q 'character-bible-role-tag'    src/components/CharacterBibleStudio.tsx"
chk "character-bible-status-pill testid" "grep -q 'character-bible-status-pill' src/components/CharacterBibleStudio.tsx"
chk "character-bible-safe-action testid" "grep -q 'character-bible-safe-action' src/components/CharacterBibleStudio.tsx"
chk "character-bible-related-shot testid" "grep -q 'character-bible-related-shot' src/components/CharacterBibleStudio.tsx"

# ── Phase AB primitive usage ──────────────────────────────────────────────────
chk "StatusPill used"                    "grep -q 'StatusPill'    src/components/CharacterBibleStudio.tsx"
chk "MiniKpi used"                       "grep -q '<MiniKpi '     src/components/CharacterBibleStudio.tsx"
chk "RouteTag used"                      "grep -q 'RouteTag'      src/components/CharacterBibleStudio.tsx"
chk "Thumb used"                         "grep -q '<Thumb '       src/components/CharacterBibleStudio.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "no generate call"            "! grep -q 'generate_video\|generateVideo\|startGeneration' src/components/CharacterBibleStudio.tsx"
chk "no veo invocation"           "! grep -q 'invoke.*veo\|veo.*invoke\|runVeo\|startVeo' src/components/CharacterBibleStudio.tsx"
chk "no image_gen call"           "! grep -q 'image_gen\|generateImage\|queueImages' src/components/CharacterBibleStudio.tsx"
chk "no runQueue call"            "! grep -q 'runQueue\|run_queue\|api\.gen\.runQueue' src/components/CharacterBibleStudio.tsx"
chk "no queueVeo call"            "! grep -q 'queueVeo\|queue_veo_batch' src/components/CharacterBibleStudio.tsx"
chk "no autoCommit"               "! grep -q 'autoCommit\|auto_commit' src/components/CharacterBibleStudio.tsx"
chk "no external editor launch"   "! grep -q 'openExternal\|shell\.open\|spawnEditor' src/components/CharacterBibleStudio.tsx"
chk "no capability-gate bypass"   "! grep -q 'bypassGate\|forceCapability\|skipGate' src/components/CharacterBibleStudio.tsx"
chk "no hardcoded API keys"       "! grep -q 'AIzaSy\|sk-\|Bearer ' src/components/CharacterBibleStudio.tsx"
chk "Generate Bible is disabled"  "grep -q 'Generate Bible' src/components/CharacterBibleStudio.tsx && grep -q 'disabled' src/components/CharacterBibleStudio.tsx"

# ── Package script ────────────────────────────────────────────────────────────
chk "workflow-character-bible:smoke in package.json" \
    "grep -q 'workflow-character-bible:smoke' package.json"

# ── Store wiring ──────────────────────────────────────────────────────────────
chk "loadCharacters in store interface"  "grep -q 'loadCharacters.*Promise' src/store/index.ts"
chk "loadCharacters in hydrate"          "grep -q 'loadCharacters' src/store/index.ts"
chk "load_characters in commands"        "grep -q 'load_characters' src/commands/index.ts"
chk "load_characters in mockBackend"     "grep -q 'load_characters' src/store/mockBackend.ts"

# ── TypeScript ────────────────────────────────────────────────────────────────
chk "tsc --noEmit clean" \
    "cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native && npm run typecheck --silent"

echo ""
echo "=== Phase AI smoke: $PASS passed / $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above."
  exit 1
fi
