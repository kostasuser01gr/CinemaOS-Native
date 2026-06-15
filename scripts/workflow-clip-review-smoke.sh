#!/usr/bin/env bash
# Phase AE: Clip Review Board smoke — validates component file, index registration,
# required testids, primitive usage, spec file, package script, and security invariants.
# Usage: bash scripts/workflow-clip-review-smoke.sh --confirm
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

echo "=== Phase AE: Clip Review Board Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "ClipReviewBoard.tsx exists"          "test -f src/components/ClipReviewBoard.tsx"
chk "phase-ae.spec.ts exists"             "test -f tests/e2e/phase-ae.spec.ts"
chk "smoke script exists"                 "test -f scripts/workflow-clip-review-smoke.sh"

# ── Index registration ────────────────────────────────────────────────────────
chk "ClipReviewBoard imported in index.ts" "grep -q 'import.*ClipReviewBoard' src/components/index.ts"
chk "review: ClipReviewBoard in MODULES"   "grep -q 'review: ClipReviewBoard' src/components/index.ts"
chk "Placeholder(ClipReview) removed"      "! grep -q 'Placeholder.*ClipReview' src/components/index.ts"

# ── Testids ───────────────────────────────────────────────────────────────────
chk "clip-review-board testid"             "grep -q 'clip-review-board'         src/components/ClipReviewBoard.tsx"
chk "clip-review-kpis testid"             "grep -q 'clip-review-kpis'          src/components/ClipReviewBoard.tsx"
chk "clip-review-search testid"           "grep -q 'clip-review-search'        src/components/ClipReviewBoard.tsx"
chk "clip-review-status-filter testid"    "grep -q 'clip-review-status-filter' src/components/ClipReviewBoard.tsx"
chk "clip-review-shot-group testid"       "grep -q 'clip-review-shot-group'    src/components/ClipReviewBoard.tsx"
chk "clip-review-shot-toggle testid"      "grep -q 'clip-review-shot-toggle'   src/components/ClipReviewBoard.tsx"
chk "clip-review-clip-card testid"        "grep -q 'clip-review-clip-card'     src/components/ClipReviewBoard.tsx"
chk "clip-review-thumb testid"            "grep -q 'clip-review-thumb'         src/components/ClipReviewBoard.tsx"
chk "clip-review-status-pill testid"      "grep -q 'clip-review-status-pill'   src/components/ClipReviewBoard.tsx"
chk "clip-review-stars testid"            "grep -q 'clip-review-stars'         src/components/ClipReviewBoard.tsx"
chk "clip-review-reject-toggle testid"    "grep -q 'clip-review-reject-toggle' src/components/ClipReviewBoard.tsx"
chk "clip-review-reject-reason testid"    "grep -q 'clip-review-reject-reason' src/components/ClipReviewBoard.tsx"
chk "clip-review-safe-action testid"      "grep -q 'clip-review-safe-action'   src/components/ClipReviewBoard.tsx"
chk "clip-review-empty testid"            "grep -q 'clip-review-empty'         src/components/ClipReviewBoard.tsx"

# ── Phase AB primitive usage ──────────────────────────────────────────────────
chk "StatusPill used"                     "grep -q 'StatusPill'  src/components/ClipReviewBoard.tsx"
chk "RouteTag used"                       "grep -q 'RouteTag'    src/components/ClipReviewBoard.tsx"
chk "Stars used"                          "grep -q 'Stars'       src/components/ClipReviewBoard.tsx"
chk "Thumb used"                          "grep -q '<Thumb '     src/components/ClipReviewBoard.tsx"
chk "SceneTag used"                       "grep -q '<SceneTag '  src/components/ClipReviewBoard.tsx"
chk "MiniKpi used"                        "grep -q '<MiniKpi '   src/components/ClipReviewBoard.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "no generate call"           "! grep -q 'generate_video\|generateVideo\|startGeneration' src/components/ClipReviewBoard.tsx"
chk "no veo invocation"          "! grep -q 'invoke.*veo\|veo.*invoke\|runVeo\|startVeo' src/components/ClipReviewBoard.tsx"
chk "no image_gen call"          "! grep -q 'image_gen\|generateImage\|queueImages' src/components/ClipReviewBoard.tsx"
chk "no runQueue call"           "! grep -q \"Actions\.runQueue\|store\.runQueue\|api\.gen\.runQueue\" src/components/ClipReviewBoard.tsx"
chk "no queueVeo call"           "! grep -q 'queueVeo\|queue_veo_batch' src/components/ClipReviewBoard.tsx"
chk "no autoCommit"              "! grep -q 'autoCommit\|auto_commit' src/components/ClipReviewBoard.tsx"
chk "no external editor launch"  "! grep -q 'openExternal\|shell\.open\|spawnEditor' src/components/ClipReviewBoard.tsx"
chk "no hardcoded API keys"      "! grep -q 'AIzaSy\|sk-\|Bearer ' src/components/ClipReviewBoard.tsx"
chk "Regenerate variant disabled" \
    "grep -q 'Regenerate variant' src/components/ClipReviewBoard.tsx && grep -q 'disabled' src/components/ClipReviewBoard.tsx"

# ── Package script ────────────────────────────────────────────────────────────
chk "workflow-clip-review:smoke in package.json" \
    "grep -q 'workflow-clip-review:smoke' package.json"

# ── TypeScript ────────────────────────────────────────────────────────────────
chk "tsc --noEmit clean" \
    "cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native && npm run typecheck --silent"

echo ""
echo "=== Phase AE smoke: $PASS passed / $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above."
  exit 1
fi
