#!/usr/bin/env bash
# workflow-creator-brief-smoke.sh — Phase BJ smoke: Creator Brief / Movie Builder Mode
# Usage: bash scripts/workflow-creator-brief-smoke.sh --confirm
set -euo pipefail

if [[ "${1-}" != "--confirm" ]]; then
  echo "Usage: bash scripts/workflow-creator-brief-smoke.sh --confirm"
  exit 1
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PASS=0
FAIL=0

pass() { echo "  PASS  $1"; PASS=$((PASS + 1)); }
fail() { echo "  FAIL  $1"; FAIL=$((FAIL + 1)); }
check() {
  local label="$1"; local cmd="$2"
  if bash -c "$cmd" 2>/dev/null; then pass "$label"; else fail "$label"; fi
}

echo "=== Phase BJ: Creator Brief / Movie Builder Mode — smoke ==="
echo ""

# ── File existence ─────────────────────────────────────────────────────────────
echo "── File existence ──"
check "CreatorBriefStudio.tsx exists"     "test -f '$ROOT/src/components/CreatorBriefStudio.tsx'"
check "phase-bj.spec.ts exists"          "test -f '$ROOT/tests/e2e/phase-bj.spec.ts'"
check "workflow-creator-brief-smoke.sh"  "test -f '$ROOT/scripts/workflow-creator-brief-smoke.sh'"
check "smoke registered in package.json" "grep -q 'workflow-creator-brief:smoke' '$ROOT/package.json'"
check "CHANGELOG.md has 0.61.0 entry"    "grep -q '0.61.0' '$ROOT/CHANGELOG.md'"

# ── Component testids in source ────────────────────────────────────────────────
echo ""
echo "── Component testids ──"
SRC="$ROOT/src/components/CreatorBriefStudio.tsx"
check "testid: creator-brief-studio"        "grep -q 'creator-brief-studio'       '$SRC'"
check "testid: creator-brief-form"          "grep -q 'creator-brief-form'         '$SRC'"
check "testid: creator-brief-kpis"          "grep -q 'creator-brief-kpis'         '$SRC'"
check "testid: creator-brief-progress"      "grep -q 'creator-brief-progress'     '$SRC'"
check "testid: creator-brief-preview"       "grep -q 'creator-brief-preview'      '$SRC'"
check "testid: creator-brief-checklist"     "grep -q 'creator-brief-checklist'    '$SRC'"
check "testid: creator-brief-card"          "grep -q 'creator-brief-card'         '$SRC'"
check "testid: creator-brief-status-pill"   "grep -q 'creator-brief-status-pill'  '$SRC'"
check "testid: creator-brief-safe-action"   "grep -q 'creator-brief-safe-action'  '$SRC'"
check "testid: creator-brief-disabled-action" "grep -q 'creator-brief-disabled-action' '$SRC'"
check "testid: creator-brief-title"         "grep -q 'creator-brief-title'        '$SRC'"
check "testid: creator-brief-logline"       "grep -q 'creator-brief-logline'      '$SRC'"
check "testid: creator-brief-genre"         "grep -q 'creator-brief-genre'        '$SRC'"
check "testid: creator-brief-tone"          "grep -q 'creator-brief-tone'         '$SRC'"
check "testid: creator-brief-characters"    "grep -q 'creator-brief-characters'   '$SRC'"
check "testid: creator-brief-locations"     "grep -q 'creator-brief-locations'    '$SRC'"
check "testid: creator-brief-scenes"        "grep -q 'creator-brief-scenes'       '$SRC'"
check "testid: creator-brief-audio"         "grep -q 'creator-brief-audio'        '$SRC'"
check "testid: creator-brief-constraints"   "grep -q 'creator-brief-constraints'  '$SRC'"
check "testid: creator-brief-empty"         "grep -q 'creator-brief-empty'        '$SRC'"

# ── UI primitives usage ────────────────────────────────────────────────────────
echo ""
echo "── UI primitives ──"
check "MiniKpi used with lab prop"          "grep -q 'lab=' '$SRC'"
check "MiniKpi used with val prop"          "grep -q 'val=' '$SRC'"
check "ProgressBar used"                    "grep -q 'ProgressBar' '$SRC'"
check "StatusPill used"                     "grep -q 'StatusPill' '$SRC'"

# ── Store integration ──────────────────────────────────────────────────────────
echo ""
echo "── Store integration ──"
check "useStore imported in CreatorBriefStudio" "grep -q 'useStore' '$SRC'"
check "setActive used in CreatorBriefStudio"    "grep -q 'setActive' '$SRC'"
check "ModuleKey referenced"                    "grep -q 'ModuleKey' '$SRC'"

# ── Integration wiring ────────────────────────────────────────────────────────
echo ""
echo "── Integration wiring ──"
check "CommandCenter.tsx imports CreatorBriefStudio" "grep -q 'CreatorBriefStudio' '$ROOT/src/components/CommandCenter.tsx'"
check "CommandCenter.tsx renders CreatorBriefStudio" "grep -q '<CreatorBriefStudio' '$ROOT/src/components/CommandCenter.tsx'"
check "index.ts exports CreatorBriefStudio"          "grep -q 'CreatorBriefStudio' '$ROOT/src/components/index.ts'"
check "index.ts: named export (not lazyComp)"        "grep -q 'export.*CreatorBriefStudio' '$ROOT/src/components/index.ts'"
check "lazyComp count unchanged at 29"               "[ \"\$(grep -c '= lazyComp(' '$ROOT/src/components/index.ts')\" = '29' ]"

# ── No paid / automatic generation ────────────────────────────────────────────
echo ""
echo "── No paid / automatic generation ──"
check "no generateVideo in CreatorBriefStudio"  "! grep -q 'generateVideo' '$SRC'"
check "no runVeo in CreatorBriefStudio"         "! grep -q 'runVeo' '$SRC'"
check "no autoCommit in CreatorBriefStudio"     "! grep -q 'autoCommit' '$SRC'"
check "no autoUpload in CreatorBriefStudio"     "! grep -q 'autoUpload' '$SRC'"
check "no bypassGate in CreatorBriefStudio"     "! grep -q 'bypassGate' '$SRC'"
check "no autoPublish in CreatorBriefStudio"    "! grep -q 'autoPublish' '$SRC'"
check "no setInterval in CreatorBriefStudio"    "! grep -q 'setInterval' '$SRC'"

# ── Security invariants (src/ only to avoid false positives in scripts/tests) ──
echo ""
echo "── Security invariants ──"
SRCDIRS=("$ROOT/src")
check "no hardcoded AIzaSy key"    "! grep -rq 'AIzaSy[A-Za-z0-9_-]' '${SRCDIRS[0]}'"
check "no hardcoded sk- key"       "! grep -rq 'sk-[A-Za-z0-9]{20}' '${SRCDIRS[0]}'"
check "no client_secret hardcoded" "! grep -rq 'client_secret.*:.*\"[A-Za-z0-9]' '${SRCDIRS[0]}'"
check "no .env.local committed"    "! git -C '$ROOT' ls-files | grep -q '\.env'"
check "no .github/workflows dir"   "! test -d '$ROOT/.github/workflows'"

# ── Typecheck ─────────────────────────────────────────────────────────────────
echo ""
echo "── TypeScript ──"
check "tsc --noEmit clean" "cd '$ROOT' && npm run typecheck 2>&1 | tail -1 | grep -qv 'error TS'"

# ── Package check ─────────────────────────────────────────────────────────────
echo ""
echo "── Package check ──"
check "package:check passes" "cd '$ROOT' && npm run package:check 2>&1 | grep -q 'READY'"

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "=== Phase BJ smoke: ${PASS} passed, ${FAIL} failed ==="
if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures before committing phase-bj."
  exit 1
fi
echo "Phase BJ smoke: READY"
