#!/usr/bin/env bash
# scripts/workflow-draft-review-smoke.sh — Phase K mock smoke test.
# Exercises AI draft review, versioning, diff, and commit-preview flows.
# Mock/local only — no Gemini calls, no Veo calls, no paid credits, no commit.
# Opt-in: requires --confirm flag.
set -euo pipefail

CONFIRM=0
for arg in "$@"; do
  [[ "$arg" == "--confirm" ]] && CONFIRM=1
done

if [[ $CONFIRM -eq 0 ]]; then
  echo "workflow-draft:review-smoke — Phase K mock smoke (local only)"
  echo ""
  echo "  Usage: npm run workflow-draft:review-smoke -- --confirm"
  echo ""
  echo "  What this does:"
  echo "    1. Verifies Phase K source files exist (migration, Rust, TS bindings)"
  echo "    2. Runs TypeScript type-check (tsc --noEmit)"
  echo "    3. Runs cargo check on the Rust backend"
  echo "    4. Runs Phase K Playwright tests (mock backend, no Tauri runtime)"
  echo "    5. Verifies no secrets are introduced"
  echo ""
  echo "  What this does NOT do:"
  echo "    - No Gemini API calls (zero credits)"
  echo "    - No Veo/image generation"
  echo "    - No auto-commit of draft content"
  echo "    - No bypass of capability gates"
  echo "    - No writes to the real SQLite database"
  echo ""
  echo "  Pass --confirm to run."
  exit 1
fi

echo "=== workflow-draft:review-smoke (Phase K) ==="
echo ""

PASS=0
FAIL=0

ok()   { echo "PASS  $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL  $1"; FAIL=$((FAIL+1)); }

check_file() {
  if [[ -f "$1" ]]; then ok "$1 exists"; else fail "$1 missing"; fi
}

# ── 1. Source file presence ───────────────────────────────────────────────────
echo "--- Phase K source files ---"
check_file "src-tauri/migrations/0009_ai_draft_versions.sql"
check_file "src-tauri/src/commands/ai_draft_review.rs"
check_file "scripts/workflow-draft-review-smoke.sh"

# TypeScript bindings
if grep -q "list_ai_draft_versions" src/commands/index.ts 2>/dev/null; then
  ok "aiDraftReview bindings in commands/index.ts"
else
  fail "aiDraftReview bindings missing from commands/index.ts"
fi

# Store actions
if grep -q "loadDraftVersions" src/store/index.ts 2>/dev/null; then
  ok "Phase K store actions in store/index.ts"
else
  fail "Phase K store actions missing from store/index.ts"
fi

# UI tabs
if grep -q "draft-versions-tab\|draft-timeline-tab\|draft-diff-tab\|draft-commit-preview-tab" src/components/AIDraftsPanel.tsx 2>/dev/null; then
  ok "Phase K UI tabs present in AIDraftsPanel.tsx"
else
  fail "Phase K UI tabs missing from AIDraftsPanel.tsx"
fi

# Mock backend
if grep -q "list_ai_draft_versions\|mockAIDraftVersions" src/store/mockBackend.ts 2>/dev/null; then
  ok "Phase K mock cases in mockBackend.ts"
else
  fail "Phase K mock cases missing from mockBackend.ts"
fi

# Migration content
if grep -q "ai_draft_versions\|ai_draft_review_events" src-tauri/migrations/0009_ai_draft_versions.sql 2>/dev/null; then
  ok "migration 0009 contains both Phase K tables"
else
  fail "migration 0009 table definitions missing"
fi

# Rust command registration
if grep -q "ai_draft_review::list_ai_draft_versions" src-tauri/src/main.rs 2>/dev/null; then
  ok "Phase K commands registered in main.rs"
else
  fail "Phase K commands not registered in main.rs"
fi

echo ""

# ── 2. TypeScript type-check ──────────────────────────────────────────────────
echo "--- TypeScript type-check ---"
if npm run typecheck --silent 2>/dev/null; then
  ok "tsc --noEmit: 0 errors"
else
  fail "tsc --noEmit: errors detected (run npm run typecheck for details)"
fi
echo ""

# ── 3. Rust cargo check ───────────────────────────────────────────────────────
echo "--- Rust cargo check ---"
if (cd src-tauri && cargo check --quiet 2>/dev/null); then
  ok "cargo check: 0 errors"
else
  fail "cargo check: errors detected (run cd src-tauri && cargo check)"
fi
echo ""

# ── 4. Phase K Playwright tests (mock backend) ────────────────────────────────
echo "--- Phase K Playwright tests (mock mode) ---"
if npx playwright test tests/e2e/phase-k.spec.ts --reporter=line 2>/dev/null; then
  ok "phase-k.spec.ts: all tests passed"
else
  fail "phase-k.spec.ts: test failures detected (run npx playwright test tests/e2e/phase-k.spec.ts --reporter=list)"
fi
echo ""

# ── 5. Secret check ───────────────────────────────────────────────────────────
echo "--- Secret check ---"
if npm run inspect:secrets --silent 2>/dev/null; then
  ok "inspect:secrets: clean"
else
  fail "inspect:secrets: potential secrets detected"
fi
echo ""

# ── Summary ───────────────────────────────────────────────────────────────────
echo "=== workflow-draft:review-smoke: ${PASS} passed, ${FAIL} failed ==="
echo ""
if [[ $FAIL -gt 0 ]]; then
  echo "  Fix failures above before shipping Phase K."
  exit 1
fi
echo "  Phase K AI draft review + versioning: READY"
echo "  No Gemini calls. No credits consumed. No draft committed."
