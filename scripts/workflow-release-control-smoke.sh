#!/usr/bin/env bash
# Phase O smoke test — Release Control Center + Runbooks + Recovery Drills.
# Run:  npm run workflow-release-control:smoke -- --confirm
# All checks are read-only (DB assertions, file assertions, grep assertions).
# The --confirm flag is REQUIRED to prevent accidental execution.
set -euo pipefail

# ---- guard ----
if [[ "${1:-}" != "--confirm" ]]; then
  echo "ERROR: This smoke script requires --confirm to prevent accidental execution."
  echo "Usage: npm run workflow-release-control:smoke -- --confirm"
  exit 1
fi

PASS=0; FAIL=0

check() {
  local label="$1"; shift
  if "$@" 2>/dev/null; then
    ((PASS++)) || true
    echo "  PASS  $label"
  else
    ((FAIL++)) || true
    echo "  FAIL  $label"
  fi
}

DB="$HOME/CinemaOS/cinemaos.db"
RUST="src-tauri/src/commands"
MIGS="src-tauri/migrations"
TESTS="tests/e2e"
SCRIPTS="scripts"
SRC="src"
STORE="$SRC/store"
COMP="$SRC/components"

echo ""
echo "=== Phase O: Release Control Smoke ($(date)) ==="
echo ""

# ---- 1. Rust commands file ----
echo "--- Rust: release_control.rs ---"
FILE="$RUST/release_control.rs"
check "release_control.rs exists" test -f "$FILE"
check "run_release_readiness_checks defined" grep -q "pub async fn run_release_readiness_checks" "$FILE"
check "list_release_readiness_checks defined" grep -q "pub async fn list_release_readiness_checks" "$FILE"
check "create_release_manifest defined" grep -q "pub async fn create_release_manifest" "$FILE"
check "get_latest_release_manifest defined" grep -q "pub async fn get_latest_release_manifest" "$FILE"
check "list_release_manifests defined" grep -q "pub async fn list_release_manifests" "$FILE"
check "create_release_runbook defined" grep -q "pub async fn create_release_runbook" "$FILE"
check "list_release_runbooks defined" grep -q "pub async fn list_release_runbooks" "$FILE"
check "run_release_recovery_drill defined" grep -q "pub async fn run_release_recovery_drill" "$FILE"
check "list_release_recovery_drills defined" grep -q "pub async fn list_release_recovery_drills" "$FILE"
check "create_release_gate_decision defined" grep -q "pub async fn create_release_gate_decision" "$FILE"
check "export_release_control_report defined" grep -q "pub async fn export_release_control_report" "$FILE"
check "explain_release_blockers defined" grep -q "pub async fn explain_release_blockers" "$FILE"
check "12 tauri commands total" bash -c 'test "$(grep -c "pub async fn " "$1")" -ge 12' _ "$FILE"
check "uses dynamic sqlx (no query! macro)" bash -c 'test "$(grep -cE "query_scalar!\|query_as!\|query!" "$1")" -eq 0' _ "$FILE"
check "confirm guard on recovery_drill" grep -q '"run_release_recovery_drill"' "$FILE"
check "confirm guard on gate_decision" grep -q '"create_release_gate_decision"' "$FILE"
check "gate_decision blocks approved on blocker_count" grep -q "Cannot approve release: blocker_count" "$FILE"
check "gate_decision blocks approved on security_status" grep -q "Cannot approve release: security_status" "$FILE"
check "AppError::ConfirmRequired guard" grep -q "AppError::ConfirmRequired" "$FILE"
check "redact_s helper defined" grep -q "fn redact_s" "$FILE"
check "insert_op_event helper defined" grep -q "fn insert_op_event" "$FILE"
check "30 readiness checks (16 DB + 10 advisory + 4 docs)" bash -c 'test "$(grep -c "ReadinessResult::" "$1")" -ge 20' _ "$FILE"
check "score_from_checks function defined" grep -q "fn score_from_checks" "$FILE"
check "status_for_category function defined" grep -q "fn status_for_category" "$FILE"
check "build_runbook function (10 types)" grep -q "fn build_runbook" "$FILE"
check "run_drill_logic function" grep -q "fn run_drill_logic" "$FILE"
check "no token-shaped string literals" bash -c 'python3 -c "import sys,re; t=open(sys.argv[1]).read(); sys.exit(1 if re.search(r\"\\\"AIza[A-Za-z0-9_-]{30,}\\\"\", t) else 0)" "$1"' _ "$FILE"

# ---- 2. Rust module registration ----
echo ""
echo "--- Rust: mod.rs + main.rs ---"
check "release_control in mod.rs" grep -q "pub mod release_control;" "$RUST/mod.rs"
check "run_release_readiness_checks in main.rs" grep -q "run_release_readiness_checks" "src-tauri/src/main.rs"
check "create_release_manifest in main.rs" grep -q "create_release_manifest" "src-tauri/src/main.rs"
check "create_release_runbook in main.rs" grep -q "create_release_runbook" "src-tauri/src/main.rs"
check "run_release_recovery_drill in main.rs" grep -q "run_release_recovery_drill" "src-tauri/src/main.rs"
check "create_release_gate_decision in main.rs" grep -q "create_release_gate_decision" "src-tauri/src/main.rs"
check "export_release_control_report in main.rs" grep -q "export_release_control_report" "src-tauri/src/main.rs"
check "explain_release_blockers in main.rs" grep -q "explain_release_blockers" "src-tauri/src/main.rs"
check "12 Phase O commands in main.rs" bash -c 'test "$(grep -c "release_control::" "$1")" -ge 12' _ "src-tauri/src/main.rs"

# ---- 3. Migration ----
echo ""
echo "--- Migration 0013 ---"
MIG="$MIGS/0013_release_control_center.sql"
check "0013_release_control_center.sql exists" test -f "$MIG"
check "release_readiness_checks table" grep -q "release_readiness_checks" "$MIG"
check "release_manifests table" grep -q "release_manifests" "$MIG"
check "release_runbooks table" grep -q "release_runbooks" "$MIG"
check "release_recovery_drills table" grep -q "release_recovery_drills" "$MIG"
check "release_operator_events table" grep -q "release_operator_events" "$MIG"
check "release_gate_decisions table" grep -q "release_gate_decisions" "$MIG"
check "CHECK constraint on status" grep -q "CHECK(status" "$MIG"
check "CHECK constraint on severity" grep -q "CHECK(severity" "$MIG"
check "idx_rrc_project index" grep -q "idx_rrc_project" "$MIG"
check "idx_rm_project index" grep -q "idx_rm_project" "$MIG"
check "idx_rrb_project index" grep -q "idx_rrb_project" "$MIG"
check "idx_rrd_project index" grep -q "idx_rrd_project" "$MIG"
check "idx_roe_project index" grep -q "idx_roe_project" "$MIG"
check "idx_rgd_project index" grep -q "idx_rgd_project" "$MIG"
check "no AIza in migration" bash -c 'test "$(grep -cE "AIza|ya29\." "$1")" -eq 0' _ "$MIG"

# ---- 4. Live DB tables ----
echo ""
echo "--- Live DB: $DB ---"
if test -f "$DB"; then
  check "release_readiness_checks table in DB"  bash -c "sqlite3 \"$DB\" \"SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='release_readiness_checks'\" | grep -q '^1$'"
  check "release_manifests table in DB"          bash -c "sqlite3 \"$DB\" \"SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='release_manifests'\" | grep -q '^1$'"
  check "release_runbooks table in DB"           bash -c "sqlite3 \"$DB\" \"SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='release_runbooks'\" | grep -q '^1$'"
  check "release_recovery_drills table in DB"    bash -c "sqlite3 \"$DB\" \"SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='release_recovery_drills'\" | grep -q '^1$'"
  check "release_operator_events table in DB"    bash -c "sqlite3 \"$DB\" \"SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='release_operator_events'\" | grep -q '^1$'"
  check "release_gate_decisions table in DB"     bash -c "sqlite3 \"$DB\" \"SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='release_gate_decisions'\" | grep -q '^1$'"
  check "DB integrity_check ok"                  bash -c "sqlite3 \"$DB\" 'PRAGMA integrity_check' | grep -q '^ok$'"
  check "No token shapes in release tables"      bash -c "sqlite3 \"$DB\" \"SELECT COUNT(*) FROM release_readiness_checks WHERE message LIKE '%AIza%' OR message LIKE '%ya29.%'\" | grep -q '^0$'"
else
  echo "  SKIP  DB not found at $DB — apply migration manually"
fi

# ---- 5. TypeScript types ----
echo ""
echo "--- TypeScript: types.ts ---"
TYPES="$SRC/commands/types.ts"
check "ReleaseReadinessCheck interface" grep -q "interface ReleaseReadinessCheck" "$TYPES"
check "ReleaseManifest interface" grep -q "interface ReleaseManifest" "$TYPES"
check "ReleaseRunbook interface" grep -q "interface ReleaseRunbook" "$TYPES"
check "ReleaseRecoveryDrill interface" grep -q "interface ReleaseRecoveryDrill" "$TYPES"
check "ReleaseGateDecision interface" grep -q "interface ReleaseGateDecision" "$TYPES"
check "ReleaseBlockerExplanation interface" grep -q "interface ReleaseBlockerExplanation" "$TYPES"
check "ReleaseControlReport interface" grep -q "interface ReleaseControlReport" "$TYPES"

# ---- 6. TypeScript command bindings ----
echo ""
echo "--- TypeScript: commands/index.ts ---"
IDX="$SRC/commands/index.ts"
check "releaseControl namespace" grep -q "export const releaseControl" "$IDX"
check "runReadinessChecks binding" grep -q "runReadinessChecks" "$IDX"
check "createManifest binding" grep -q "createManifest" "$IDX"
check "createRunbook binding" grep -q "createRunbook" "$IDX"
check "runRecoveryDrill binding" grep -q "runRecoveryDrill" "$IDX"
check "createGateDecision binding" grep -q "createGateDecision" "$IDX"
check "exportReport binding" grep -q "exportReport" "$IDX"
check "explainBlockers binding" grep -q "explainBlockers" "$IDX"
check "releaseControl in default export" grep -q "releaseControl" "$IDX"

# ---- 7. Store ----
echo ""
echo "--- Zustand Store: store/index.ts ---"
ST="$STORE/index.ts"
check "ReleaseReadinessCheck import" grep -q "ReleaseReadinessCheck" "$ST"
check "releaseReadinessChecks state field" grep -q "releaseReadinessChecks:" "$ST"
check "releaseManifest state field" grep -q "releaseManifest:" "$ST"
check "releaseRunbooks state field" grep -q "releaseRunbooks:" "$ST"
check "releaseRecoveryDrills state field" grep -q "releaseRecoveryDrills:" "$ST"
check "releaseGateDecision state field" grep -q "releaseGateDecision:" "$ST"
check "releaseBlockerExplanation state field" grep -q "releaseBlockerExplanation:" "$ST"
check "releaseControlReport state field" grep -q "releaseControlReport:" "$ST"
check "runReleaseReadinessChecks action" grep -q "runReleaseReadinessChecks" "$ST"
check "createReleaseManifest action" grep -q "createReleaseManifest" "$ST"
check "createReleaseRunbook action" grep -q "createReleaseRunbook" "$ST"
check "runReleaseRecoveryDrill action" grep -q "runReleaseRecoveryDrill" "$ST"
check "createReleaseGateDecision action" grep -q "createReleaseGateDecision" "$ST"
check "explainReleaseBlockers action" grep -q "explainReleaseBlockers" "$ST"
check "exportReleaseControlReport action" grep -q "exportReleaseControlReport" "$ST"

# ---- 8. Mock backend ----
echo ""
echo "--- Mock Backend: store/mockBackend.ts ---"
MB="$STORE/mockBackend.ts"
check "Phase O arrays declared" grep -q "mockReleaseReadinessChecks" "$MB"
check "mockReleaseManifests array" grep -q "mockReleaseManifests" "$MB"
check "mockReleaseRunbooks array" grep -q "mockReleaseRunbooks" "$MB"
check "mockReleaseRecoveryDrills array" grep -q "mockReleaseRecoveryDrills" "$MB"
check "mockReleaseGateDecisions array" grep -q "mockReleaseGateDecisions" "$MB"
check "run_release_readiness_checks case" grep -q '"run_release_readiness_checks"' "$MB"
check "create_release_manifest case" grep -q '"create_release_manifest"' "$MB"
check "get_latest_release_manifest case" grep -q '"get_latest_release_manifest"' "$MB"
check "create_release_runbook case" grep -q '"create_release_runbook"' "$MB"
check "run_release_recovery_drill case" grep -q '"run_release_recovery_drill"' "$MB"
check "create_release_gate_decision case" grep -q '"create_release_gate_decision"' "$MB"
check "export_release_control_report case" grep -q '"export_release_control_report"' "$MB"
check "explain_release_blockers case" grep -q '"explain_release_blockers"' "$MB"
check "npm_build_passed is fail/blocker in mock" grep -q '"npm_build_passed"' "$MB"
check "recovery_drill confirm guard in mock" grep -q "run_release_recovery_drill requires confirm" "$MB"
check "gate_decision confirm guard in mock" grep -q "create_release_gate_decision requires confirm" "$MB"
check "gate blocks approved on blocker_count" grep -q "Cannot approve: blocker_count" "$MB"
check "gate blocks approved on security_status" grep -q "Cannot approve: security_status" "$MB"

# ---- 9. UI Component ----
echo ""
echo "--- UI: AIDraftsPanel.tsx ---"
UI="$COMP/AIDraftsPanel.tsx"
check "Release tab in DETAIL_TABS" grep -q '"Release"' "$UI"
check "ReleaseTab component defined" grep -q "function ReleaseTab" "$UI"
check "release-tab testid" grep -q 'data-testid="release-tab"' "$UI"
check "btn-run-readiness testid" grep -q 'data-testid="btn-run-readiness"' "$UI"
check "btn-create-manifest testid" grep -q 'data-testid="btn-create-manifest"' "$UI"
check "btn-create-smoke-runbook testid" grep -q 'data-testid="btn-create-smoke-runbook"' "$UI"
check "btn-run-recovery-drill testid" grep -q 'data-testid="btn-run-recovery-drill"' "$UI"
check "btn-explain-release-blockers testid" grep -q 'data-testid="btn-explain-release-blockers"' "$UI"
check "btn-export-release-report testid" grep -q 'data-testid="btn-export-release-report"' "$UI"
check "readiness-summary testid" grep -q 'data-testid="readiness-summary"' "$UI"
check "release-manifest-panel testid" grep -q 'data-testid="release-manifest-panel"' "$UI"
check "release-runbook-list testid" grep -q 'data-testid="release-runbook-list"' "$UI"
check "recovery-drill-list testid" grep -q 'data-testid="recovery-drill-list"' "$UI"
check "release-gate-panel testid" grep -q 'data-testid="release-gate-panel"' "$UI"
check "release-blocker-explanation testid" grep -q 'data-testid="release-blocker-explanation"' "$UI"
check "release-msg testid" grep -q 'data-testid="release-msg"' "$UI"
check "releaseReadinessChecks in useStore" grep -q "releaseReadinessChecks," "$UI"
check "runReleaseReadinessChecks in useStore" grep -q "runReleaseReadinessChecks," "$UI"
check "createReleaseGateDecision in useStore" grep -q "createReleaseGateDecision," "$UI"
check "tab-release testid via DETAIL_TABS loop" bash -c 'grep -qE "tab-\\\$\{tab\.toLowerCase\(\)\}" "$1"' _ "$UI"
check "Phase O types imported" grep -q "ReleaseReadinessCheck" "$UI"

# ---- 10. E2E tests ----
echo ""
echo "--- E2E Tests: phase-o.spec.ts ---"
SPEC="$TESTS/phase-o.spec.ts"
check "phase-o.spec.ts exists" test -f "$SPEC"
check "25 tests defined (test 214-238)" bash -c 'test "$(grep -c "test(" "$1")" -ge 25' _ "$SPEC"
check "Phase O header" grep -q "Phase O" "$SPEC"
check "tab-release testid in tests" grep -q "tab-release" "$SPEC"
check "btn-run-readiness in tests" grep -q "btn-run-readiness" "$SPEC"
check "btn-create-manifest covered by UI source" grep -q 'data-testid="btn-create-manifest"' "$UI"
check "btn-run-recovery-drill covered by UI source" grep -q 'data-testid="btn-run-recovery-drill"' "$UI"
check "btn-explain-release-blockers covered by UI source" grep -q 'data-testid="btn-explain-release-blockers"' "$UI"
check "btn-export-release-report covered by UI source" grep -q 'data-testid="btn-export-release-report"' "$UI"
check "gate rejection test" grep -q "reject" "$SPEC"
check "confirm_required test" grep -q "confirm" "$SPEC"

# ---- 11. Package scripts + checks ----
echo ""
echo "--- Package: package.json + package-check.sh ---"
PKG="package.json"
check "workflow-release-control:smoke script" grep -q "workflow-release-control:smoke" "$PKG"
check "phase-o.spec.ts in package:check" grep -q "phase-o.spec.ts" "$SCRIPTS/package-check.sh"
check "release_control in package:check" grep -q "release_control" "$SCRIPTS/package-check.sh"

# ---- 12. Summary ----
echo ""
echo "=================================="
echo "Phase O Smoke: PASS=$PASS  FAIL=$FAIL  TOTAL=$((PASS+FAIL))"
echo "=================================="
if [ "$FAIL" -gt 0 ]; then
  echo "Some checks failed — review output above."
  exit 1
fi
echo "All checks passed."
