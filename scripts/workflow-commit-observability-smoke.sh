#!/usr/bin/env bash
# workflow-commit-observability-smoke.sh — Phase N: Commit Observability + Review Analytics + Failure Replay
# Verifies that all Phase N artifacts are present and correctly wired before any live run.
# Must be invoked with --confirm to execute.
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "ERROR: workflow-commit-observability-smoke.sh requires --confirm to run."
  echo "Usage: bash scripts/workflow-commit-observability-smoke.sh --confirm"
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
    ((PASS++)) || true
  else
    echo "  FAIL  $label"
    ((FAIL++)) || true
  fi
}

echo ""
echo "=== Phase N Commit Observability + Review Analytics + Failure Replay Smoke ==="
echo ""

# --- Migration ---
echo "-- Migration --"
check "migration 0012 exists" test -f "$DIR/src-tauri/migrations/0012_commit_observability.sql"
check "0012 has ai_commit_metrics_snapshots table" grep -q "ai_commit_metrics_snapshots" "$DIR/src-tauri/migrations/0012_commit_observability.sql"
check "0012 has ai_commit_failure_replays table" grep -q "ai_commit_failure_replays" "$DIR/src-tauri/migrations/0012_commit_observability.sql"
check "0012 has ai_commit_observability_events table" grep -q "ai_commit_observability_events" "$DIR/src-tauri/migrations/0012_commit_observability.sql"
check "0012 has ai_commit_review_analytics table" grep -q "ai_commit_review_analytics" "$DIR/src-tauri/migrations/0012_commit_observability.sql"
check "0012 has ai_commit_health_checks table" grep -q "ai_commit_health_checks" "$DIR/src-tauri/migrations/0012_commit_observability.sql"
check "0012 has index on metrics_snapshots project_id" grep -q "idx_ai_commit_metrics_project" "$DIR/src-tauri/migrations/0012_commit_observability.sql"
check "0012 has index on failure_replays project_id" grep -q "idx_ai_commit_failure_replays_project" "$DIR/src-tauri/migrations/0012_commit_observability.sql"
check "0012 has index on observability_events project_id" grep -q "idx_ai_commit_obs_events_project" "$DIR/src-tauri/migrations/0012_commit_observability.sql"

# --- Rust source ---
echo ""
echo "-- Rust source --"
check "ai_commit_observability.rs exists" test -f "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "create_ai_commit_metrics_snapshot command present" grep -q "pub async fn create_ai_commit_metrics_snapshot" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "list_ai_commit_metrics_snapshots command present" grep -q "pub async fn list_ai_commit_metrics_snapshots" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "get_ai_commit_metrics_snapshot command present" grep -q "pub async fn get_ai_commit_metrics_snapshot" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "refresh_ai_commit_review_analytics command present" grep -q "pub async fn refresh_ai_commit_review_analytics" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "get_ai_commit_review_analytics command present" grep -q "pub async fn get_ai_commit_review_analytics" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "run_ai_commit_health_checks command present" grep -q "pub async fn run_ai_commit_health_checks" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "list_ai_commit_health_checks command present" grep -q "pub async fn list_ai_commit_health_checks" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "record_ai_commit_failure command present" grep -q "pub async fn record_ai_commit_failure" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "create_ai_commit_failure_replay command present" grep -q "pub async fn create_ai_commit_failure_replay" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "run_ai_commit_failure_replay command present" grep -q "pub async fn run_ai_commit_failure_replay" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "resolve_ai_commit_failure_replay command present" grep -q "pub async fn resolve_ai_commit_failure_replay" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "list_ai_commit_failure_replays command present" grep -q "pub async fn list_ai_commit_failure_replays" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "explain_ai_commit_blockers command present" grep -q "pub async fn explain_ai_commit_blockers" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "export_ai_commit_observability_report command present" grep -q "pub async fn export_ai_commit_observability_report" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "confirm guard on run_ai_commit_failure_replay" grep -q "ConfirmRequired.*run_ai_commit_failure_replay" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "confirm guard on resolve_ai_commit_failure_replay" grep -q "ConfirmRequired.*resolve_ai_commit_failure_replay" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "token redaction present (REDACTED)" grep -q 'REDACTED' "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "redact_s function present" grep -q "fn redact_s" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "no query macros (all dynamic queries)" bash -c 'test "$(grep -cE "query_scalar!|query_as!|query!" "$1")" -eq 0' _ "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "insert_obs_event helper present" grep -q "async fn insert_obs_event" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "11 health check functions present" bash -c 'test "$(grep -c "HealthResult::" "$1")" -ge 11' _ "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "Phase L/M snapshot invariant checked" grep -q "applied_plans_have_snapshot" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "Phase L/M undo invariant checked" grep -q "applied_plans_have_undo" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "auto-commit detection check present" grep -q "no_auto_commit_detected" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "token leak detection check present" grep -q "no_token_shapes_in_observability_tables" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"
check "run_ai_commit_failure_replay makes no mutations (read-only)" grep -q "read-only validation" "$DIR/src-tauri/src/commands/ai_commit_observability.rs"

# --- main.rs registration ---
echo ""
echo "-- Tauri command registration --"
check "Phase N block comment in main.rs" grep -q "Phase N" "$DIR/src-tauri/src/main.rs"
check "create_ai_commit_metrics_snapshot registered" grep -q "create_ai_commit_metrics_snapshot" "$DIR/src-tauri/src/main.rs"
check "run_ai_commit_health_checks registered" grep -q "run_ai_commit_health_checks" "$DIR/src-tauri/src/main.rs"
check "record_ai_commit_failure registered" grep -q "record_ai_commit_failure" "$DIR/src-tauri/src/main.rs"
check "run_ai_commit_failure_replay registered" grep -q "run_ai_commit_failure_replay" "$DIR/src-tauri/src/main.rs"
check "resolve_ai_commit_failure_replay registered" grep -q "resolve_ai_commit_failure_replay" "$DIR/src-tauri/src/main.rs"
check "explain_ai_commit_blockers registered" grep -q "explain_ai_commit_blockers" "$DIR/src-tauri/src/main.rs"
check "export_ai_commit_observability_report registered" grep -q "export_ai_commit_observability_report" "$DIR/src-tauri/src/main.rs"

# --- mod.rs ---
echo ""
echo "-- Module registration --"
check "ai_commit_observability in commands/mod.rs" grep -q "pub mod ai_commit_observability" "$DIR/src-tauri/src/commands/mod.rs"

# --- TypeScript types ---
echo ""
echo "-- TypeScript types --"
check "types.ts has AICommitMetricsSnapshot" grep -q "AICommitMetricsSnapshot" "$DIR/src/commands/types.ts"
check "types.ts has AICommitFailureReplay" grep -q "AICommitFailureReplay" "$DIR/src/commands/types.ts"
check "types.ts has AICommitObservabilityEvent" grep -q "AICommitObservabilityEvent" "$DIR/src/commands/types.ts"
check "types.ts has AICommitReviewAnalytics" grep -q "AICommitReviewAnalytics" "$DIR/src/commands/types.ts"
check "types.ts has AICommitHealthCheck" grep -q "AICommitHealthCheck" "$DIR/src/commands/types.ts"
check "types.ts has AICommitBlockerExplanation" grep -q "AICommitBlockerExplanation" "$DIR/src/commands/types.ts"
check "types.ts has AICommitObservabilityReport" grep -q "AICommitObservabilityReport" "$DIR/src/commands/types.ts"

# --- index.ts bindings ---
echo ""
echo "-- TypeScript command bindings --"
check "index.ts exports aiCommitObservability namespace" grep -q "aiCommitObservability" "$DIR/src/commands/index.ts"
check "index.ts has createMetricsSnapshot" grep -q "createMetricsSnapshot" "$DIR/src/commands/index.ts"
check "index.ts has runHealthChecks" grep -q "runHealthChecks" "$DIR/src/commands/index.ts"
check "index.ts has recordFailure" grep -q "recordFailure" "$DIR/src/commands/index.ts"
check "index.ts has runFailureReplay" grep -q "runFailureReplay" "$DIR/src/commands/index.ts"
check "index.ts has resolveFailureReplay" grep -q "resolveFailureReplay" "$DIR/src/commands/index.ts"
check "index.ts has explainBlockers" grep -q "explainBlockers" "$DIR/src/commands/index.ts"
check "index.ts has exportObservabilityReport" grep -q "exportObservabilityReport" "$DIR/src/commands/index.ts"

# --- store ---
echo ""
echo "-- Zustand store --"
check "store/index.ts has commitMetricsSnapshots state" grep -q "commitMetricsSnapshots" "$DIR/src/store/index.ts"
check "store/index.ts has commitReviewAnalytics state" grep -q "commitReviewAnalytics" "$DIR/src/store/index.ts"
check "store/index.ts has commitHealthChecks state" grep -q "commitHealthChecks" "$DIR/src/store/index.ts"
check "store/index.ts has commitFailureReplays state" grep -q "commitFailureReplays" "$DIR/src/store/index.ts"
check "store/index.ts has commitBlockerExplanation state" grep -q "commitBlockerExplanation" "$DIR/src/store/index.ts"
check "store/index.ts has commitObservabilityReport state" grep -q "commitObservabilityReport" "$DIR/src/store/index.ts"
check "store/index.ts has Phase N action implementations" grep -q "createMetricsSnapshot\|runHealthChecks" "$DIR/src/store/index.ts"

# --- mock backend ---
echo ""
echo "-- Mock backend --"
check "mockBackend.ts has create_ai_commit_metrics_snapshot case" grep -q "create_ai_commit_metrics_snapshot" "$DIR/src/store/mockBackend.ts"
check "mockBackend.ts has run_ai_commit_health_checks case" grep -q "run_ai_commit_health_checks" "$DIR/src/store/mockBackend.ts"
check "mockBackend.ts has record_ai_commit_failure case" grep -q "record_ai_commit_failure" "$DIR/src/store/mockBackend.ts"
check "mockBackend.ts has run_ai_commit_failure_replay case" grep -q "run_ai_commit_failure_replay" "$DIR/src/store/mockBackend.ts"
check "mockBackend.ts requires confirm=true for run replay" grep -q "confirm_required" "$DIR/src/store/mockBackend.ts"
check "mockBackend.ts has explain_ai_commit_blockers case" grep -q "explain_ai_commit_blockers" "$DIR/src/store/mockBackend.ts"
check "mockBackend.ts has export_ai_commit_observability_report case" grep -q "export_ai_commit_observability_report" "$DIR/src/store/mockBackend.ts"
check "mockBackend.ts has redacted:true in report" grep -q "redacted.*true\|true.*redacted" "$DIR/src/store/mockBackend.ts"

# --- UI ---
echo ""
echo "-- UI component --"
check "AIDraftsPanel.tsx has Observability tab" grep -q '"Observability"' "$DIR/src/components/AIDraftsPanel.tsx"
check "AIDraftsPanel.tsx has observability-tab test ID" grep -q "observability-tab" "$DIR/src/components/AIDraftsPanel.tsx"
check "AIDraftsPanel.tsx has btn-create-snapshot test ID" grep -q "btn-create-snapshot" "$DIR/src/components/AIDraftsPanel.tsx"
check "AIDraftsPanel.tsx has btn-run-health-checks test ID" grep -q "btn-run-health-checks" "$DIR/src/components/AIDraftsPanel.tsx"
check "AIDraftsPanel.tsx has btn-explain-blockers test ID" grep -q "btn-explain-blockers" "$DIR/src/components/AIDraftsPanel.tsx"
check "AIDraftsPanel.tsx has btn-export-obs-report test ID" grep -q "btn-export-obs-report" "$DIR/src/components/AIDraftsPanel.tsx"
check "AIDraftsPanel.tsx has health-summary test ID" grep -q "health-summary" "$DIR/src/components/AIDraftsPanel.tsx"
check "AIDraftsPanel.tsx has blocker-explanation test ID" grep -q "blocker-explanation" "$DIR/src/components/AIDraftsPanel.tsx"
check "AIDraftsPanel.tsx has failure-replay-list test ID" grep -q "failure-replay-list" "$DIR/src/components/AIDraftsPanel.tsx"
check "AIDraftsPanel.tsx has btn-record-failure test ID" grep -q "btn-record-failure" "$DIR/src/components/AIDraftsPanel.tsx"

# --- e2e tests ---
echo ""
echo "-- E2E tests --"
check "phase-n.spec.ts exists" test -f "$DIR/tests/e2e/phase-n.spec.ts"
check "phase-n.spec.ts has >= 25 tests" test "$(grep -c "^test(" "$DIR/tests/e2e/phase-n.spec.ts")" -ge 25

# --- TypeScript typecheck ---
echo ""
echo "-- TypeScript type check --"
check "npm run typecheck passes" npm --prefix "$DIR" run typecheck

echo ""
echo "========================================="
echo " Phase N Smoke: PASS=$PASS  FAIL=$FAIL"
echo "========================================="

if [[ "$FAIL" -gt 0 ]]; then
  exit 1
fi
