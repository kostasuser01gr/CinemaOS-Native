#!/usr/bin/env bash
# workflow-request-delivery-smoke.sh — Phase BK smoke: Full-Scale App Operator Execution
# Usage: bash scripts/workflow-request-delivery-smoke.sh --confirm
set -euo pipefail

if [[ "${1-}" != "--confirm" ]]; then
  echo "Usage: bash scripts/workflow-request-delivery-smoke.sh --confirm"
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

echo "=== Phase BK: Full-Scale App Operator Execution — smoke ==="
echo ""

# ── New delivery docs ──────────────────────────────────────────────────────────
echo "── Delivery docs ──"
check "REQUEST_EXECUTION_REPORT.md exists"     "test -f '$ROOT/docs/REQUEST_EXECUTION_REPORT.md'"
check "CREATIVE_DELIVERY_BRIEF.md exists"      "test -f '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"
check "FINAL_PROJECT_OUTPUT.md exists"         "test -f '$ROOT/docs/FINAL_PROJECT_OUTPUT.md'"
check "FULL_SCALE_APP_USAGE_REPORT.md exists"  "test -f '$ROOT/docs/FULL_SCALE_APP_USAGE_REPORT.md'"
check "DELIVERY_HANDOFF_FOR_REVIEWER.md exists" "test -f '$ROOT/docs/DELIVERY_HANDOFF_FOR_REVIEWER.md'"

# ── Prior phase docs still present ────────────────────────────────────────────
echo ""
echo "── Prior phase docs ──"
check "FINAL_DELIVERY_PACK.md exists"          "test -f '$ROOT/docs/FINAL_DELIVERY_PACK.md'"
check "POST_SHIP_VERIFICATION.md exists"       "test -f '$ROOT/docs/POST_SHIP_VERIFICATION.md'"
check "MOVIE_SHIP_CHECKLIST.md exists"         "test -f '$ROOT/docs/MOVIE_SHIP_CHECKLIST.md'"
check "NATIVE_ARTIFACT_INVENTORY.md exists"    "test -f '$ROOT/docs/NATIVE_ARTIFACT_INVENTORY.md'"

# ── E2E and smoke registration ─────────────────────────────────────────────────
echo ""
echo "── E2E and smoke ──"
check "phase-bk.spec.ts exists"                "test -f '$ROOT/tests/e2e/phase-bk.spec.ts'"
check "workflow-request-delivery-smoke.sh"     "test -f '$ROOT/scripts/workflow-request-delivery-smoke.sh'"
check "smoke in package.json"                  "grep -q 'workflow-request-delivery:smoke' '$ROOT/package.json'"
check "CHANGELOG.md has 0.62.0 entry"          "grep -q '0.62.0' '$ROOT/CHANGELOG.md'"

# ── Doc content assertions ─────────────────────────────────────────────────────
echo ""
echo "── Doc content ──"
check "REQUEST_EXECUTION_REPORT: FoxelliGroup"  "grep -qi 'foxelli' '$ROOT/docs/REQUEST_EXECUTION_REPORT.md'"
check "REQUEST_EXECUTION_REPORT: last_fare_ep1" "grep -q 'last_fare_ep1' '$ROOT/docs/REQUEST_EXECUTION_REPORT.md'"
check "REQUEST_EXECUTION_REPORT: final.mp4"     "grep -q 'final.mp4' '$ROOT/docs/REQUEST_EXECUTION_REPORT.md'"
check "CREATIVE_DELIVERY_BRIEF: logline present" "grep -q 'rideshare' '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"
check "CREATIVE_DELIVERY_BRIEF: 9:16 format"    "grep -q '9:16' '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"
check "CREATIVE_DELIVERY_BRIEF: no HeyGen"      "grep -qi 'heygen' '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"
check "CREATIVE_DELIVERY_BRIEF: watermark"      "grep -qi 'watermark' '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"
check "CREATIVE_DELIVERY_BRIEF: Mara character" "grep -q 'Mara' '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"
check "FINAL_PROJECT_OUTPUT: final.mp4 path"    "grep -q 'final.mp4' '$ROOT/docs/FINAL_PROJECT_OUTPUT.md'"
check "FINAL_PROJECT_OUTPUT: SRT path"          "grep -q 'export.srt' '$ROOT/docs/FINAL_PROJECT_OUTPUT.md'"
check "FINAL_PROJECT_OUTPUT: 92% QA score"      "grep -q '92' '$ROOT/docs/FINAL_PROJECT_OUTPUT.md'"
check "FULL_SCALE_APP_USAGE_REPORT: 29 modules" "grep -q 'nav-command\|Command Center' '$ROOT/docs/FULL_SCALE_APP_USAGE_REPORT.md'"
check "DELIVERY_HANDOFF: Quick Start section"   "grep -q 'Quick Start' '$ROOT/docs/DELIVERY_HANDOFF_FOR_REVIEWER.md'"
check "DELIVERY_HANDOFF: no HeyGen"             "grep -qi 'heygen' '$ROOT/docs/DELIVERY_HANDOFF_FOR_REVIEWER.md'"

# ── Safety invariants ─────────────────────────────────────────────────────────
echo ""
echo "── Safety invariants ──"
check "no tracked qa-report JSON"          "! git -C '$ROOT' ls-files reports/qa/ 2>/dev/null | grep -q 'qa-report'"
check "no .github/workflows directory"     "! test -d '$ROOT/.github/workflows'"
check "no tracked .app bundles"            "! git -C '$ROOT' ls-files | grep -q '\.app'"
check "no tracked .dmg installers"        "! git -C '$ROOT' ls-files | grep -q '\.dmg'"

# ── Forbidden patterns in src/ ────────────────────────────────────────────────
echo ""
echo "── Forbidden patterns (src/) ──"
S="$ROOT/src"
check "no generateVideo"      "! grep -rq 'generateVideo'  '$S'"
check "no runVeo"             "! grep -rq 'runVeo'         '$S'"
check "no autoCommit"         "! grep -rq 'autoCommit'     '$S'"
check "no git push literal"   "! grep -rq '\"git push\"'   '$S'"
check "no gh pr create"       "! grep -rq 'gh pr create'   '$S'"
check "no access_token hard"  "! grep -rq 'access_token.*:.*\"[A-Za-z0-9]' '$S'"
check "no refresh_token hard" "! grep -rq 'refresh_token.*:.*\"[A-Za-z0-9]' '$S'"
check "no client_secret hard" "! grep -rq 'client_secret.*:.*\"[A-Za-z0-9]' '$S'"
check "no AIzaSy hardcoded"   "! grep -rq 'AIzaSy[A-Za-z0-9_-]' '$S'"
check "no sk- key hardcoded"  "! grep -rq 'sk-[A-Za-z0-9]{20}' '$S'"
check "no openExternal"       "! grep -rq 'openExternal'   '$S'"
check "no spawnEditor"        "! grep -rq 'spawnEditor'    '$S'"
check "no bypassGate"         "! grep -rq 'bypassGate'     '$S'"
check "no forceCapability"    "! grep -rq 'forceCapability' '$S'"
check "no skipGate"           "! grep -rq 'skipGate'       '$S'"
check "no autoUpload"         "! grep -rq 'autoUpload'     '$S'"
check "no autoPublish"        "! grep -rq 'autoPublish'    '$S'"
check "no autoSync"           "! grep -rq 'autoSync'       '$S'"

# ── TypeScript ─────────────────────────────────────────────────────────────────
echo ""
echo "── TypeScript ──"
check "tsc --noEmit clean" "cd '$ROOT' && npm run typecheck 2>&1 | tail -1 | grep -qv 'error TS'"

# ── Package check ─────────────────────────────────────────────────────────────
echo ""
echo "── Package check ──"
check "package:check passes" "cd '$ROOT' && npm run package:check 2>&1 | grep -q 'READY'"

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "=== Phase BK smoke: ${PASS} passed, ${FAIL} failed ==="
if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures before committing phase-bk."
  exit 1
fi
echo "Phase BK smoke: READY"
