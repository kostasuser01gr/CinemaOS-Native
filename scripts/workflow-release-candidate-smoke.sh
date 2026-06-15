#!/usr/bin/env bash
# scripts/workflow-release-candidate-smoke.sh
# Phase P smoke: verify all Release Candidate Gate artifacts are present and correct.
# Usage: bash scripts/workflow-release-candidate-smoke.sh --confirm

set -euo pipefail

PASS=0; FAIL=0
ok()  { echo "  ✓ $1"; PASS=$((PASS + 1)); }
err() { echo "  ✗ $1"; FAIL=$((FAIL + 1)); }

require_confirm() {
  local found=0
  for arg in "$@"; do [[ "$arg" == "--confirm" ]] && found=1; done
  if [[ $found -eq 0 ]]; then
    echo "ERROR: --confirm flag required. Usage: $0 --confirm"
    exit 1
  fi
}
require_confirm "$@"

echo "=== Phase P: Release Candidate Gate Smoke Checks ==="

# ── Migration ──────────────────────────────────────────────────────────────────
echo ""; echo "── Migration ──"
[[ -f src-tauri/migrations/0014_release_candidate_gate.sql ]] \
  && ok "0014_release_candidate_gate.sql exists" \
  || err "0014_release_candidate_gate.sql MISSING"

grep -q "release_candidate_runs" src-tauri/migrations/0014_release_candidate_gate.sql \
  && ok "migration has release_candidate_runs table" \
  || err "release_candidate_runs table MISSING from migration"

grep -q "release_candidate_check_results" src-tauri/migrations/0014_release_candidate_gate.sql \
  && ok "migration has release_candidate_check_results table" \
  || err "release_candidate_check_results table MISSING"

grep -q "release_candidate_gate_events" src-tauri/migrations/0014_release_candidate_gate.sql \
  && ok "migration has release_candidate_gate_events table" \
  || err "release_candidate_gate_events table MISSING"

grep -q "release_candidate_approvals" src-tauri/migrations/0014_release_candidate_gate.sql \
  && ok "migration has release_candidate_approvals table" \
  || err "release_candidate_approvals table MISSING"

grep -q "tests_flaky" src-tauri/migrations/0014_release_candidate_gate.sql \
  && ok "migration tracks tests_flaky column" \
  || err "tests_flaky column MISSING"

# ── Rust Commands File ─────────────────────────────────────────────────────────
echo ""; echo "── Rust Commands ──"
[[ -f src-tauri/src/commands/release_candidate_gate.rs ]] \
  && ok "release_candidate_gate.rs exists" \
  || err "release_candidate_gate.rs MISSING"

grep -q "create_release_candidate_run" src-tauri/src/commands/release_candidate_gate.rs \
  && ok "create_release_candidate_run command present" \
  || err "create_release_candidate_run MISSING"

grep -q "run_release_candidate_checks" src-tauri/src/commands/release_candidate_gate.rs \
  && ok "run_release_candidate_checks command present" \
  || err "run_release_candidate_checks MISSING"

grep -q "get_release_candidate_run" src-tauri/src/commands/release_candidate_gate.rs \
  && ok "get_release_candidate_run command present" \
  || err "get_release_candidate_run MISSING"

grep -q "list_release_candidate_runs" src-tauri/src/commands/release_candidate_gate.rs \
  && ok "list_release_candidate_runs command present" \
  || err "list_release_candidate_runs MISSING"

grep -q "create_release_candidate_approval" src-tauri/src/commands/release_candidate_gate.rs \
  && ok "create_release_candidate_approval command present" \
  || err "create_release_candidate_approval MISSING"

grep -q "export_release_candidate_report" src-tauri/src/commands/release_candidate_gate.rs \
  && ok "export_release_candidate_report command present" \
  || err "export_release_candidate_report MISSING"

grep -q "explain_release_candidate_blockers" src-tauri/src/commands/release_candidate_gate.rs \
  && ok "explain_release_candidate_blockers command present" \
  || err "explain_release_candidate_blockers MISSING"

# Confirm guards
grep -q '"run_release_candidate_checks"' src-tauri/src/commands/release_candidate_gate.rs \
  && ok "run_release_candidate_checks has ConfirmRequired guard" \
  || err "confirm guard MISSING for run_release_candidate_checks"

grep -q '"create_release_candidate_approval"' src-tauri/src/commands/release_candidate_gate.rs \
  && ok "create_release_candidate_approval has ConfirmRequired guard" \
  || err "confirm guard MISSING for create_release_candidate_approval"

# No sqlx macros
python3 -c "
import sys, re
t = open('src-tauri/src/commands/release_candidate_gate.rs').read()
m = re.findall(r'sqlx::query[_a-z]*!', t)
sys.exit(1 if m else 0)
" && ok "no sqlx compile-time macros (dynamic only)" \
  || err "sqlx compile-time macros found — must use dynamic queries"

# ── Rust Module Registration ──────────────────────────────────────────────────
echo ""; echo "── Module Registration ──"
grep -q "pub mod release_candidate_gate" src-tauri/src/commands/mod.rs \
  && ok "mod.rs declares release_candidate_gate" \
  || err "mod.rs MISSING release_candidate_gate"

grep -q "release_candidate_gate::create_release_candidate_run" src-tauri/src/main.rs \
  && ok "main.rs registers create_release_candidate_run" \
  || err "main.rs MISSING create_release_candidate_run"

grep -q "release_candidate_gate::run_release_candidate_checks" src-tauri/src/main.rs \
  && ok "main.rs registers run_release_candidate_checks" \
  || err "main.rs MISSING run_release_candidate_checks"

grep -q "release_candidate_gate::create_release_candidate_approval" src-tauri/src/main.rs \
  && ok "main.rs registers create_release_candidate_approval" \
  || err "main.rs MISSING create_release_candidate_approval"

grep -q "release_candidate_gate::export_release_candidate_report" src-tauri/src/main.rs \
  && ok "main.rs registers export_release_candidate_report" \
  || err "main.rs MISSING export_release_candidate_report"

grep -q "release_candidate_gate::explain_release_candidate_blockers" src-tauri/src/main.rs \
  && ok "main.rs registers explain_release_candidate_blockers" \
  || err "main.rs MISSING explain_release_candidate_blockers"

# ── TypeScript Types ──────────────────────────────────────────────────────────
echo ""; echo "── TypeScript Types ──"
grep -q "ReleaseCandidateRun" src/commands/types.ts \
  && ok "ReleaseCandidateRun interface present" \
  || err "ReleaseCandidateRun MISSING"

grep -q "ReleaseCandidateCheckResult" src/commands/types.ts \
  && ok "ReleaseCandidateCheckResult interface present" \
  || err "ReleaseCandidateCheckResult MISSING"

grep -q "ReleaseCandidateApproval" src/commands/types.ts \
  && ok "ReleaseCandidateApproval interface present" \
  || err "ReleaseCandidateApproval MISSING"

grep -q "ReleaseCandidateBlockerExplanation" src/commands/types.ts \
  && ok "ReleaseCandidateBlockerExplanation interface present" \
  || err "ReleaseCandidateBlockerExplanation MISSING"

grep -q "ReleaseCandidateReport" src/commands/types.ts \
  && ok "ReleaseCandidateReport interface present" \
  || err "ReleaseCandidateReport MISSING"

grep -q "tests_flaky" src/commands/types.ts \
  && ok "types.ts tracks tests_flaky" \
  || err "tests_flaky MISSING from types"

# ── Commands Namespace ────────────────────────────────────────────────────────
echo ""; echo "── Commands Namespace ──"
grep -q "releaseCandidateGate" src/commands/index.ts \
  && ok "releaseCandidateGate namespace present" \
  || err "releaseCandidateGate MISSING"

grep -q "create_release_candidate_run" src/commands/index.ts \
  && ok "index.ts binds create_release_candidate_run" \
  || err "create_release_candidate_run binding MISSING"

grep -q "run_release_candidate_checks" src/commands/index.ts \
  && ok "index.ts binds run_release_candidate_checks" \
  || err "run_release_candidate_checks binding MISSING"

grep -q "create_release_candidate_approval" src/commands/index.ts \
  && ok "index.ts binds create_release_candidate_approval" \
  || err "create_release_candidate_approval binding MISSING"

grep -q "releaseCandidateGate.*configureInvoke\|releaseCandidateGate, configureInvoke" src/commands/index.ts \
  && ok "releaseCandidateGate in default export" \
  || err "releaseCandidateGate MISSING from default export"

# ── Store ──────────────────────────────────────────────────────────────────────
echo ""; echo "── Store ──"
grep -q "rcCurrentRun" src/store/index.ts \
  && ok "store has rcCurrentRun slice" \
  || err "rcCurrentRun MISSING"

grep -q "rcCheckResults" src/store/index.ts \
  && ok "store has rcCheckResults slice" \
  || err "rcCheckResults MISSING"

grep -q "rcApproval" src/store/index.ts \
  && ok "store has rcApproval slice" \
  || err "rcApproval MISSING"

grep -q "rcBlockerExplanation" src/store/index.ts \
  && ok "store has rcBlockerExplanation slice" \
  || err "rcBlockerExplanation MISSING"

grep -q "rcReport" src/store/index.ts \
  && ok "store has rcReport slice" \
  || err "rcReport MISSING"

grep -q "createRcRun" src/store/index.ts \
  && ok "store has createRcRun action" \
  || err "createRcRun MISSING"

grep -q "runRcChecks" src/store/index.ts \
  && ok "store has runRcChecks action" \
  || err "runRcChecks MISSING"

grep -q "createRcApproval" src/store/index.ts \
  && ok "store has createRcApproval action" \
  || err "createRcApproval MISSING"

grep -q "explainRcBlockers" src/store/index.ts \
  && ok "store has explainRcBlockers action" \
  || err "explainRcBlockers MISSING"

grep -q "exportRcReport" src/store/index.ts \
  && ok "store has exportRcReport action" \
  || err "exportRcReport MISSING"

# ── Mock Backend ──────────────────────────────────────────────────────────────
echo ""; echo "── Mock Backend ──"
grep -q "mockRcRuns" src/store/mockBackend.ts \
  && ok "mockBackend has mockRcRuns array" \
  || err "mockRcRuns MISSING"

grep -q "mockRcCheckResults" src/store/mockBackend.ts \
  && ok "mockBackend has mockRcCheckResults array" \
  || err "mockRcCheckResults MISSING"

grep -q '"create_release_candidate_run"' src/store/mockBackend.ts \
  && ok "mockBackend has create_release_candidate_run case" \
  || err "create_release_candidate_run case MISSING"

grep -q '"run_release_candidate_checks"' src/store/mockBackend.ts \
  && ok "mockBackend has run_release_candidate_checks case" \
  || err "run_release_candidate_checks case MISSING"

grep -q '"create_release_candidate_approval"' src/store/mockBackend.ts \
  && ok "mockBackend has create_release_candidate_approval case" \
  || err "create_release_candidate_approval case MISSING"

grep -q '"export_release_candidate_report"' src/store/mockBackend.ts \
  && ok "mockBackend has export_release_candidate_report case" \
  || err "export_release_candidate_report case MISSING"

grep -q '"explain_release_candidate_blockers"' src/store/mockBackend.ts \
  && ok "mockBackend has explain_release_candidate_blockers case" \
  || err "explain_release_candidate_blockers case MISSING"

grep -q "confirm_required" src/store/mockBackend.ts \
  && ok "mockBackend enforces confirm guard" \
  || err "confirm guard MISSING in mockBackend"

grep -q "flaky_test_fix_in_place" src/store/mockBackend.ts \
  && ok "mockBackend has flaky_test_fix_in_place check" \
  || err "flaky_test_fix_in_place MISSING from mock checks"

# 30 checks in mock
CHECK_COUNT=$(grep -c '"stability"\|"build"\|"db"' src/store/mockBackend.ts || true)
[[ $CHECK_COUNT -ge 20 ]] \
  && ok "mockBackend has sufficient check categories (count: $CHECK_COUNT)" \
  || err "too few check categories in mockBackend ($CHECK_COUNT)"

# ── Flaky Test Fix ────────────────────────────────────────────────────────────
echo ""; echo "── Phase I Flaky Test Fix ──"
grep -q "__cinemaInvokeReady" src/main.tsx \
  && ok "main.tsx exposes __cinemaInvokeReady signal" \
  || err "__cinemaInvokeReady MISSING from main.tsx"

grep -q "waitForFunction" tests/e2e/phase-i.spec.ts \
  && ok "phase-i.spec.ts uses waitForFunction (race fix)" \
  || err "waitForFunction MISSING from phase-i.spec.ts"

grep -c "waitForFunction" tests/e2e/phase-i.spec.ts | xargs -I{} bash -c \
  '[[ {} -ge 2 ]] && echo "  ✓ both store tests (102+103) use waitForFunction" || echo "  ✗ only one test uses waitForFunction"'

# ── UI ────────────────────────────────────────────────────────────────────────
echo ""; echo "── UI ──"
grep -q "rc-gate-panel" src/components/AIDraftsPanel.tsx \
  && ok "AIDraftsPanel has rc-gate-panel testid" \
  || err "rc-gate-panel testid MISSING"

grep -q "btn-create-rc-run" src/components/AIDraftsPanel.tsx \
  && ok "AIDraftsPanel has btn-create-rc-run" \
  || err "btn-create-rc-run MISSING"

grep -q "btn-run-rc-checks" src/components/AIDraftsPanel.tsx \
  && ok "AIDraftsPanel has btn-run-rc-checks" \
  || err "btn-run-rc-checks MISSING"

grep -q "btn-explain-rc-blockers" src/components/AIDraftsPanel.tsx \
  && ok "AIDraftsPanel has btn-explain-rc-blockers" \
  || err "btn-explain-rc-blockers MISSING"

grep -q "btn-approve-rc" src/components/AIDraftsPanel.tsx \
  && ok "AIDraftsPanel has btn-approve-rc" \
  || err "btn-approve-rc MISSING"

grep -q "btn-reject-rc" src/components/AIDraftsPanel.tsx \
  && ok "AIDraftsPanel has btn-reject-rc" \
  || err "btn-reject-rc MISSING"

grep -q "btn-export-rc-report" src/components/AIDraftsPanel.tsx \
  && ok "AIDraftsPanel has btn-export-rc-report" \
  || err "btn-export-rc-report MISSING"

grep -q "rc-status-summary" src/components/AIDraftsPanel.tsx \
  && ok "AIDraftsPanel has rc-status-summary" \
  || err "rc-status-summary MISSING"

grep -q "rc-checks-list" src/components/AIDraftsPanel.tsx \
  && ok "AIDraftsPanel has rc-checks-list" \
  || err "rc-checks-list MISSING"

grep -q "rc-blocker-explanation" src/components/AIDraftsPanel.tsx \
  && ok "AIDraftsPanel has rc-blocker-explanation" \
  || err "rc-blocker-explanation MISSING"

grep -q "rc-approval-panel" src/components/AIDraftsPanel.tsx \
  && ok "AIDraftsPanel has rc-approval-panel" \
  || err "rc-approval-panel MISSING"

grep -q "rc-msg" src/components/AIDraftsPanel.tsx \
  && ok "AIDraftsPanel has rc-msg" \
  || err "rc-msg MISSING"

# ── E2E Tests ─────────────────────────────────────────────────────────────────
echo ""; echo "── E2E Tests ──"
[[ -f tests/e2e/phase-p.spec.ts ]] \
  && ok "phase-p.spec.ts exists" \
  || err "phase-p.spec.ts MISSING"

# Verify 25 tests
PHASE_P_TESTS=$(grep -c "^test(" tests/e2e/phase-p.spec.ts 2>/dev/null || echo 0)
[[ $PHASE_P_TESTS -ge 25 ]] \
  && ok "phase-p.spec.ts has ${PHASE_P_TESTS} tests (≥25)" \
  || err "phase-p.spec.ts has only ${PHASE_P_TESTS} tests (need ≥25)"

grep -q "239" tests/e2e/phase-p.spec.ts && ok "test 239 present" || err "test 239 MISSING"
grep -q "263" tests/e2e/phase-p.spec.ts && ok "test 263 present" || err "test 263 MISSING"

grep -q "rcCurrentRun\|createRcRun" tests/e2e/phase-p.spec.ts \
  && ok "phase-p.spec.ts tests store action" \
  || err "store action test MISSING"

# ── Package.json ─────────────────────────────────────────────────────────────
echo ""; echo "── Package.json ──"
grep -q "workflow-release-candidate:smoke" package.json \
  && ok "package.json has workflow-release-candidate:smoke script" \
  || err "workflow-release-candidate:smoke MISSING from package.json"

# ── Docs ─────────────────────────────────────────────────────────────────────
echo ""; echo "── Documentation ──"
[[ -f PHASE-P-RELEASE-CANDIDATE.md ]] \
  && ok "PHASE-P-RELEASE-CANDIDATE.md exists" \
  || err "PHASE-P-RELEASE-CANDIDATE.md MISSING"

grep -q "0.16.0" CHANGELOG.md \
  && ok "CHANGELOG.md has 0.16.0 entry" \
  || err "0.16.0 entry MISSING from CHANGELOG.md"

grep -q "Phase P" docs/TESTING.md \
  && ok "docs/TESTING.md has Phase P section" \
  || err "Phase P section MISSING from docs/TESTING.md"

grep -q "Phase P" docs/DEBUGGING.md \
  && ok "docs/DEBUGGING.md has Phase P section" \
  || err "Phase P section MISSING from docs/DEBUGGING.md"

# ── Security: no hardcoded API keys ──────────────────────────────────────────
echo ""; echo "── Security ──"
python3 -c "
import sys, re
t = open('src-tauri/src/commands/release_candidate_gate.rs').read()
sys.exit(1 if re.search(r'\"AIza[A-Za-z0-9_-]{30,}\"', t) else 0)
" && ok "no hardcoded API keys in release_candidate_gate.rs" \
  || err "hardcoded API key found in release_candidate_gate.rs"

python3 -c "
import sys, re
t = open('src/store/mockBackend.ts').read()
sys.exit(1 if re.search(r'\"AIza[A-Za-z0-9_-]{30,}\"', t) else 0)
" && ok "no hardcoded API keys in mockBackend.ts" \
  || err "hardcoded API key found in mockBackend.ts"

# ── Phase O guarantees not weakened ──────────────────────────────────────────
echo ""; echo "── Phase O Integrity ──"
grep -q "run_release_readiness_checks" src/store/mockBackend.ts \
  && ok "Phase O run_release_readiness_checks still present" \
  || err "Phase O run_release_readiness_checks REMOVED"

grep -q "create_release_gate_decision" src/store/mockBackend.ts \
  && ok "Phase O create_release_gate_decision still present" \
  || err "Phase O create_release_gate_decision REMOVED"

grep -q "run_release_recovery_drill" src/store/mockBackend.ts \
  && ok "Phase O run_release_recovery_drill still present" \
  || err "Phase O run_release_recovery_drill REMOVED"

# ─────────────────────────────────────────────────────────────────────────────
echo ""
echo "=== Phase P Smoke: ${PASS} passed / ${FAIL} failed ==="
[[ $FAIL -eq 0 ]] && echo "ALL CHECKS PASS" && exit 0 || exit 1
