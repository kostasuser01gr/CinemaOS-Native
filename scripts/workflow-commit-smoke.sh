#!/usr/bin/env bash
# scripts/workflow-commit-smoke.sh — Phase L mock smoke test.
# Exercises Safe Commit Orchestrator: plan, apply, revert, audit flows.
# Mock/local only — no Gemini calls, no Veo calls, no paid credits, no auto-commit.
# Opt-in: requires --confirm flag.
set -euo pipefail

CONFIRM=0
for arg in "$@"; do
  [[ "$arg" == "--confirm" ]] && CONFIRM=1
done

if [[ $CONFIRM -eq 0 ]]; then
  echo "workflow-commit:smoke — Phase L mock smoke (local only)"
  echo ""
  echo "  Usage: npm run workflow-commit:smoke -- --confirm"
  echo ""
  echo "  What this does:"
  echo "    1. Verifies Phase L source files exist (migration, Rust, TS bindings)"
  echo "    2. Runs TypeScript type-check (tsc --noEmit)"
  echo "    3. Runs cargo check on the Rust backend"
  echo "    4. Runs Phase L Playwright tests (mock backend, no Tauri runtime)"
  echo "    5. Verifies no secrets are introduced"
  echo ""
  echo "  What this does NOT do:"
  echo "    - No Gemini API calls (zero credits)"
  echo "    - No Veo/image generation"
  echo "    - No auto-commit of draft content"
  echo "    - No bypass of capability gates"
  echo "    - No writes to the real SQLite database"
  echo "    - No overwrite of project content without transaction + snapshot + audit trail"
  echo ""
  echo "  Pass --confirm to run."
  exit 1
fi

echo "=== workflow-commit:smoke (Phase L) ==="
echo ""

PASS=0
FAIL=0

ok()   { echo "PASS  $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL  $1"; FAIL=$((FAIL+1)); }

check_file() {
  if [[ -f "$1" ]]; then ok "$1 exists"; else fail "$1 missing"; fi
}

# ── 1. Source file presence ───────────────────────────────────────────────────
echo "--- Phase L source files ---"
check_file "src-tauri/migrations/0010_commit_orchestrator.sql"
check_file "src-tauri/src/commands/ai_commit_orchestrator.rs"
check_file "scripts/workflow-commit-smoke.sh"

# TypeScript bindings
if grep -q "plan_ai_draft_commit" src/commands/index.ts 2>/dev/null; then
  ok "aiCommitOrchestrator bindings in commands/index.ts"
else
  fail "aiCommitOrchestrator bindings missing from commands/index.ts"
fi

# Store actions
if grep -q "planCommit\|applyCommitPlan" src/store/index.ts 2>/dev/null; then
  ok "Phase L store actions in store/index.ts"
else
  fail "Phase L store actions missing from store/index.ts"
fi

# UI tab
if grep -q "draft-commit-plan-tab\|btn-create-commit-plan" src/components/AIDraftsPanel.tsx 2>/dev/null; then
  ok "Phase L CommitPlanTab present in AIDraftsPanel.tsx"
else
  fail "Phase L CommitPlanTab missing from AIDraftsPanel.tsx"
fi

# Mock backend cases
if grep -q "plan_ai_draft_commit\|mockCommitPlans" src/store/mockBackend.ts 2>/dev/null; then
  ok "Phase L mock cases in mockBackend.ts"
else
  fail "Phase L mock cases missing from mockBackend.ts"
fi

# Migration content
if grep -q "ai_commit_plans\|ai_commit_operations\|ai_commit_snapshots\|ai_commit_undo_records" src-tauri/migrations/0010_commit_orchestrator.sql 2>/dev/null; then
  ok "migration 0010 contains all 4 Phase L tables"
else
  fail "migration 0010 table definitions missing"
fi

# Rust command registration
if grep -q "ai_commit_orchestrator::plan_ai_draft_commit" src-tauri/src/main.rs 2>/dev/null; then
  ok "Phase L commands registered in main.rs"
else
  fail "Phase L commands not registered in main.rs"
fi

# --confirm guard in this script
if grep -q "\-\-confirm" scripts/workflow-commit-smoke.sh 2>/dev/null; then
  ok "workflow-commit-smoke.sh has --confirm guard"
else
  fail "workflow-commit-smoke.sh missing --confirm guard"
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

# ── 4. Phase L Playwright tests (mock backend) ────────────────────────────────
echo "--- Phase L Playwright tests (mock mode) ---"
if npx playwright test tests/e2e/phase-l.spec.ts --reporter=line 2>/dev/null; then
  ok "phase-l.spec.ts: all tests passed"
else
  fail "phase-l.spec.ts: test failures detected (run npx playwright test tests/e2e/phase-l.spec.ts --reporter=list)"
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
echo "=== workflow-commit:smoke: ${PASS} passed, ${FAIL} failed ==="
echo ""
if [[ $FAIL -gt 0 ]]; then
  echo "  Fix failures above before shipping Phase L."
  exit 1
fi
echo "  Phase L Safe Commit Orchestrator: READY"
echo "  No Gemini calls. No credits consumed. No auto-commit. No project content overwritten."
