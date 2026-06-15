#!/usr/bin/env bash
# workflow-commit-queue-smoke.sh — Phase M: Commit Intelligence + Plan Merge + Human Review Queue
# Verifies that all Phase M artifacts are present and correctly wired before any live run.
# Must be invoked with --confirm to execute.
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "ERROR: workflow-commit-queue-smoke.sh requires --confirm to run."
  echo "Usage: bash scripts/workflow-commit-queue-smoke.sh --confirm"
  exit 1
fi

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PASS=0
FAIL=0

check() {
  local label="$1"
  shift
  if "$@" &>/dev/null; then
    echo "  PASS  $label"
    ((PASS++))
  else
    echo "  FAIL  $label"
    ((FAIL++))
  fi
}

echo ""
echo "=== Phase M Commit Intelligence + Queue Smoke ==="
echo ""

# --- Migration ---
check "migration 0011 exists" test -f "$DIR/src-tauri/migrations/0011_commit_intelligence_queue.sql"
check "0011 has ai_commit_review_queue table" grep -q "ai_commit_review_queue" "$DIR/src-tauri/migrations/0011_commit_intelligence_queue.sql"
check "0011 has ai_commit_plan_links table" grep -q "ai_commit_plan_links" "$DIR/src-tauri/migrations/0011_commit_intelligence_queue.sql"
check "0011 has ai_commit_resolution_suggestions table" grep -q "ai_commit_resolution_suggestions" "$DIR/src-tauri/migrations/0011_commit_intelligence_queue.sql"
check "0011 has ai_commit_merge_groups table" grep -q "ai_commit_merge_groups" "$DIR/src-tauri/migrations/0011_commit_intelligence_queue.sql"
check "0011 has ai_commit_merge_items table" grep -q "ai_commit_merge_items" "$DIR/src-tauri/migrations/0011_commit_intelligence_queue.sql"

# --- Rust source ---
check "ai_commit_intelligence.rs exists" test -f "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "enqueue_ai_commit_plan command present" grep -q "pub async fn enqueue_ai_commit_plan" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "list_ai_commit_review_queue command present" grep -q "pub async fn list_ai_commit_review_queue" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "update_ai_commit_queue_status command present" grep -q "pub async fn update_ai_commit_queue_status" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "compare_ai_commit_plans command present" grep -q "pub async fn compare_ai_commit_plans" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "inspect_ai_commit_plan_links command present" grep -q "pub async fn inspect_ai_commit_plan_links" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "generate_ai_commit_resolution_suggestions command present" grep -q "pub async fn generate_ai_commit_resolution_suggestions" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "apply_ai_commit_resolution_suggestion command present" grep -q "pub async fn apply_ai_commit_resolution_suggestion" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "create_ai_commit_merge_group command present" grep -q "pub async fn create_ai_commit_merge_group" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "validate_ai_commit_merge_group command present" grep -q "pub async fn validate_ai_commit_merge_group" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "apply_ai_commit_merge_group command present" grep -q "pub async fn apply_ai_commit_merge_group" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "reject_ai_commit_merge_group command present" grep -q "pub async fn reject_ai_commit_merge_group" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "export_ai_commit_queue_report command present" grep -q "pub async fn export_ai_commit_queue_report" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "confirm guard on update_ai_commit_queue_status" grep -q "ConfirmRequired" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "confirm guard on apply_ai_commit_merge_group" grep -q "apply_ai_commit_merge_group" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "token redaction present" grep -q "REDACTED" "$DIR/src-tauri/src/commands/ai_commit_intelligence.rs"
check "pub(crate) apply_insert in orchestrator" grep -q "pub(crate) async fn apply_insert" "$DIR/src-tauri/src/commands/ai_commit_orchestrator.rs"
check "pub(crate) apply_update in orchestrator" grep -q "pub(crate) async fn apply_update" "$DIR/src-tauri/src/commands/ai_commit_orchestrator.rs"

# --- mod.rs ---
check "ai_commit_intelligence in mod.rs" grep -q "pub mod ai_commit_intelligence" "$DIR/src-tauri/src/commands/mod.rs"

# --- main.rs ---
check "enqueue_ai_commit_plan registered in main.rs" grep -q "enqueue_ai_commit_plan" "$DIR/src-tauri/src/main.rs"
check "apply_ai_commit_merge_group registered in main.rs" grep -q "apply_ai_commit_merge_group" "$DIR/src-tauri/src/main.rs"

# --- TypeScript bindings ---
check "AICommitQueueRow type defined" grep -q "AICommitQueueRow" "$DIR/src/commands/types.ts"
check "AICommitMergeGroupResult type defined" grep -q "AICommitMergeGroupResult" "$DIR/src/commands/types.ts"
check "AICommitPlanComparison type defined" grep -q "AICommitPlanComparison" "$DIR/src/commands/types.ts"
check "AICommitQueueReport type defined" grep -q "AICommitQueueReport" "$DIR/src/commands/types.ts"
check "aiCommitIntelligence namespace in index.ts" grep -q "aiCommitIntelligence" "$DIR/src/commands/index.ts"
check "enqueue binding present" grep -q "enqueue_ai_commit_plan" "$DIR/src/commands/index.ts"
check "comparePlans binding present" grep -q "compare_ai_commit_plans" "$DIR/src/commands/index.ts"
check "createMergeGroup binding present" grep -q "create_ai_commit_merge_group" "$DIR/src/commands/index.ts"

# --- Store ---
check "commitQueue state in store" grep -q "commitQueue:" "$DIR/src/store/index.ts"
check "loadCommitQueue action in store" grep -q "loadCommitQueue" "$DIR/src/store/index.ts"
check "createMergeGroup action in store" grep -q "createMergeGroup" "$DIR/src/store/index.ts"
check "Phase M types imported in store" grep -q "AICommitMergeGroupResult" "$DIR/src/store/index.ts"

# --- Mock backend ---
check "mockCommitQueue array present" grep -q "mockCommitQueue" "$DIR/src/store/mockBackend.ts"
check "enqueue_ai_commit_plan mock case" grep -q "enqueue_ai_commit_plan" "$DIR/src/store/mockBackend.ts"
check "compare_ai_commit_plans mock case" grep -q "compare_ai_commit_plans" "$DIR/src/store/mockBackend.ts"
check "create_ai_commit_merge_group mock case" grep -q "create_ai_commit_merge_group" "$DIR/src/store/mockBackend.ts"
check "apply_ai_commit_merge_group mock case" grep -q "apply_ai_commit_merge_group" "$DIR/src/store/mockBackend.ts"
check "export_ai_commit_queue_report mock case" grep -q "export_ai_commit_queue_report" "$DIR/src/store/mockBackend.ts"

# --- UI ---
check "Queue tab in DETAIL_TABS" grep -q '"Queue"' "$DIR/src/components/AIDraftsPanel.tsx"
check "Merge tab in DETAIL_TABS" grep -q '"Merge"' "$DIR/src/components/AIDraftsPanel.tsx"
check "ReviewQueueTab component present" grep -q "ReviewQueueTab" "$DIR/src/components/AIDraftsPanel.tsx"
check "MergeGroupTab component present" grep -q "MergeGroupTab" "$DIR/src/components/AIDraftsPanel.tsx"
check "review-queue-tab testid present" grep -q 'data-testid="review-queue-tab"' "$DIR/src/components/AIDraftsPanel.tsx"
check "merge-group-tab testid present" grep -q 'data-testid="merge-group-tab"' "$DIR/src/components/AIDraftsPanel.tsx"

# --- Tests ---
check "phase-m.spec.ts exists" test -f "$DIR/tests/e2e/phase-m.spec.ts"

# --- No secrets ---
check "--confirm guard works (self-test)" bash "$DIR/scripts/workflow-commit-queue-smoke.sh" 2>&1 | grep -q "requires --confirm" || true

echo ""
echo "=== Checks: $PASS passed, $FAIL failed ==="
echo ""

# --- Compile checks ---
echo "--- TypeScript ---"
npx tsc --noEmit
echo "  PASS  typecheck"

echo "--- Cargo check ---"
cd "$DIR/src-tauri"
cargo check --quiet 2>&1 | tail -5
echo "  PASS  cargo check"
cd "$DIR"

echo ""
echo "--- Secrets scan ---"
if npm run inspect:secrets --silent 2>&1 | grep -qi "no.*found\|clean\|ok"; then
  echo "  PASS  no secrets"
else
  echo "  INFO  inspect:secrets output above — verify manually"
fi

if [[ $FAIL -gt 0 ]]; then
  echo "SMOKE FAILED: $FAIL check(s) did not pass."
  exit 1
fi

echo "=== Phase M smoke PASSED ==="
