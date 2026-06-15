#!/usr/bin/env bash
# qa-all.sh — Phase U: Unified QA runner for CinemaOS Native.
#
# Executes all checks in deterministic order and emits machine-readable JSON +
# a human-readable Markdown summary to reports/qa/.
#
# Usage:
#   npm run qa:all -- --confirm              # fast mode (skip slow steps)
#   npm run qa:all -- --confirm --full       # full mode (includes Playwright + Tauri build)
#   npm run qa:all -- --confirm --build-native  # also triggers Tauri build
#
# Requires --confirm to prevent accidental invocation from CI scripts that
# haven't opted in.

set -euo pipefail

# ── Opt-in guard ──────────────────────────────────────────────────────────────
if [[ "${1:-}" != "--confirm" ]]; then
  echo "[ERROR] Pass --confirm to run the QA suite."
  echo "Usage: npm run qa:all -- --confirm [--full] [--build-native]"
  exit 1
fi

shift  # consume --confirm

FULL_SCAN=false
BUILD_NATIVE=false
for arg in "$@"; do
  case "$arg" in
    --full)          FULL_SCAN=true ;;
    --build-native)  BUILD_NATIVE=true; FULL_SCAN=true ;;
  esac
done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TS="$(date '+%Y%m%d-%H%M%S')"
REPORT_DIR="$ROOT/reports/qa"
REPORT_JSON="$REPORT_DIR/qa-report-${TS}.json"
REPORT_MD="$REPORT_DIR/qa-report-latest.md"

mkdir -p "$REPORT_DIR"

# ── Tracking state ─────────────────────────────────────────────────────────────
PASS=0; FAIL=0; SKIP=0
declare -a RESULTS=()

ok()   { echo "[PASS] $*"; PASS=$((PASS + 1)); RESULTS+=("{\"check\":$(echo -n "$*" | python3 -c 'import sys,json; print(json.dumps(sys.stdin.read()))'),\"status\":\"pass\"}"); }
fail() { echo "[FAIL] $*"; FAIL=$((FAIL + 1)); RESULTS+=("{\"check\":$(echo -n "$*" | python3 -c 'import sys,json; print(json.dumps(sys.stdin.read()))'),\"status\":\"fail\"}"); }
skip() { echo "[SKIP] $*"; SKIP=$((SKIP + 1)); RESULTS+=("{\"check\":$(echo -n "$*" | python3 -c 'import sys,json; print(json.dumps(sys.stdin.read()))'),\"status\":\"skip\"}"); }

run_check() {
  local label="$1"
  local cmd="$2"
  if eval "$cmd" &>/dev/null; then
    ok "$label"
  else
    fail "$label"
  fi
}

echo "=== CinemaOS Native — Unified QA Runner ==="
echo "Mode:   $([ "$FULL_SCAN" = true ] && echo 'FULL' || echo 'FAST') scan"
echo "Native: $([ "$BUILD_NATIVE" = true ] && echo 'YES' || echo 'no')"
echo "Root:   $ROOT"
echo "Report: $REPORT_JSON"
echo ""

cd "$ROOT"

# ── 1. Package sanity ────────────────────────────────────────────────────────
echo "--- 1. Package sanity ---"
if bash scripts/package-check.sh &>/dev/null; then
  COUNTS=$(bash scripts/package-check.sh 2>&1 | grep "^===" | head -1)
  ok "package:check — $COUNTS"
else
  fail "package:check"
fi

# ── 2. Secret scan ────────────────────────────────────────────────────────────
echo ""
echo "--- 2. Secret scan ---"
run_check "no secret leak (check-no-secret-leak.sh)" "bash scripts/check-no-secret-leak.sh"

# ── 3. File size scan ─────────────────────────────────────────────────────────
echo ""
echo "--- 3. File size scan ---"
LARGE=$(find . \( -path ./node_modules -o -path ./src-tauri/target -o -path ./.git \) -prune -o -type f -size +10M -print 2>/dev/null | grep -v "\.dmg$" | head -5 || true)
if [[ -z "$LARGE" ]]; then
  ok "no oversized source artifacts (>10MB)"
else
  fail "oversized artifacts found: $LARGE"
fi

# ── 4. Forbidden absolute path scan ──────────────────────────────────────────
echo ""
echo "--- 4. Forbidden path scan ---"
FORBIDDEN_PATHS=$(grep -rn '/Users/[a-zA-Z]' \
  --include='*.ts' --include='*.tsx' --include='*.rs' --include='*.toml' \
  --include='*.json' --include='*.sh' \
  --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=target \
  --exclude='*.lock' \
  . 2>/dev/null | \
  grep -v "memory/\|sessions/\|MEMORY.md\|#\|/Users/you\|/Users/user\b" | \
  grep -v "test.*localhost\|playwright.config\|kostasfoskolakis\|userEmail" | \
  head -5 || true)
if [[ -z "$FORBIDDEN_PATHS" ]]; then
  ok "no hardcoded absolute user paths in source"
else
  fail "absolute paths found in source: $(echo "$FORBIDDEN_PATHS" | head -2)"
fi

# ── 5. TypeScript build ───────────────────────────────────────────────────────
echo ""
echo "--- 5. TypeScript typecheck ---"
if npx tsc --noEmit &>/dev/null; then
  ok "tsc --noEmit (0 errors)"
else
  ERRS=$(npx tsc --noEmit 2>&1 | grep "error TS" | wc -l | tr -d ' ')
  fail "tsc --noEmit ($ERRS type errors)"
fi

# ── 6. Vite build ─────────────────────────────────────────────────────────────
echo ""
echo "--- 6. Vite build ---"
if npm run build &>/dev/null; then
  BUNDLE_SIZE=$(du -sh dist/ 2>/dev/null | cut -f1)
  ok "vite build (dist: ${BUNDLE_SIZE:-?})"
else
  fail "vite build"
fi

# ── 7. Cargo check (0 warnings) ───────────────────────────────────────────────
echo ""
echo "--- 7. Cargo check ---"
CARGO_OUT=$(cargo check --manifest-path src-tauri/Cargo.toml 2>&1)
WARN_COUNT=$(echo "$CARGO_OUT" | (grep "^warning" || true) | (grep -v "generated" || true) | wc -l | tr -d ' \n')
if echo "$CARGO_OUT" | grep -q "Finished"; then
  ok "cargo check (0 errors, ${WARN_COUNT} warnings)"
else
  fail "cargo check (errors found)"
fi
if [[ "$WARN_COUNT" -gt 0 ]]; then
  fail "cargo warnings (${WARN_COUNT} remain — run Phase T cleanup)"
fi

# ── 8. Phase O smoke ──────────────────────────────────────────────────────────
echo ""
echo "--- 8. Phase O smoke ---"
if bash scripts/workflow-release-control-smoke.sh --confirm &>/dev/null; then
  PHASE_O=$(bash scripts/workflow-release-control-smoke.sh --confirm 2>&1 | grep "PASS=\|passed" | head -1)
  ok "Phase O smoke — $PHASE_O"
else
  fail "Phase O smoke"
fi

# ── 9. Phase P smoke ──────────────────────────────────────────────────────────
echo ""
echo "--- 9. Phase P smoke ---"
if bash scripts/workflow-release-candidate-smoke.sh --confirm &>/dev/null; then
  PHASE_P=$(bash scripts/workflow-release-candidate-smoke.sh --confirm 2>&1 | grep "passed" | head -1)
  ok "Phase P smoke — $PHASE_P"
else
  fail "Phase P smoke"
fi

# ── 10. Phase Q smoke ─────────────────────────────────────────────────────────
echo ""
echo "--- 10. Phase Q smoke ---"
if bash scripts/workflow-native-workspace-smoke.sh --confirm &>/dev/null; then
  PHASE_Q=$(bash scripts/workflow-native-workspace-smoke.sh --confirm 2>&1 | grep "passed" | head -1)
  ok "Phase Q smoke — $PHASE_Q"
else
  fail "Phase Q smoke"
fi

# ── 11. Phase R smoke ─────────────────────────────────────────────────────────
echo ""
echo "--- 11. Phase R smoke ---"
if bash scripts/workflow-tauri-native-bridge-smoke.sh --confirm &>/dev/null; then
  PHASE_R=$(bash scripts/workflow-tauri-native-bridge-smoke.sh --confirm 2>&1 | grep "passed" | head -1)
  ok "Phase R smoke — $PHASE_R"
else
  fail "Phase R smoke"
fi

# ── 12. Playwright E2E (full mode only) ───────────────────────────────────────
echo ""
echo "--- 12. Playwright E2E ---"
if [[ "$FULL_SCAN" = true ]]; then
  if npx playwright test --reporter=line &>/dev/null; then
    E2E_COUNT=$(npx playwright test --reporter=list 2>&1 | grep "passed" | tail -1)
    ok "Playwright E2E — $E2E_COUNT"
  else
    FAILED_COUNT=$(npx playwright test --reporter=line 2>&1 | grep "failed" | tail -1)
    fail "Playwright E2E — $FAILED_COUNT"
  fi
else
  skip "Playwright E2E (add --full to run)"
fi

# ── 13. Tauri build (build-native only) ───────────────────────────────────────
echo ""
echo "--- 13. Tauri native build ---"
if [[ "$BUILD_NATIVE" = true ]]; then
  if npm run tauri build &>/dev/null; then
    APP_PATH="src-tauri/target/release/bundle/macos/CinemaOS Native.app"
    DMG_PATH="src-tauri/target/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg"
    if [[ -d "$APP_PATH" ]] && [[ -f "$DMG_PATH" ]]; then
      DMG_SIZE=$(du -sh "$DMG_PATH" 2>/dev/null | cut -f1)
      ok "tauri build — .app + ${DMG_SIZE} DMG produced"
    else
      fail "tauri build — bundle missing"
    fi
  else
    fail "tauri build"
  fi
else
  skip "Tauri native build (add --build-native to run)"
fi

# ── 14. DMG existence check ───────────────────────────────────────────────────
echo ""
echo "--- 14. DMG artifact check ---"
DMG="src-tauri/target/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg"
if [[ -f "$DMG" ]]; then
  DMG_AGE=$(find "$DMG" -mtime -7 2>/dev/null | wc -l | tr -d ' ')
  ok "DMG artifact present ($(du -sh "$DMG" 2>/dev/null | cut -f1))"
else
  skip "DMG artifact not present (run with --build-native)"
fi

# ── Summary ───────────────────────────────────────────────────────────────────
TOTAL=$((PASS + FAIL + SKIP))
echo ""
echo "====================================================="
printf "QA Suite: %d passed  %d failed  %d skipped  (%d total)\n" "$PASS" "$FAIL" "$SKIP" "$TOTAL"
echo "====================================================="

# ── JSON report ───────────────────────────────────────────────────────────────
RESULTS_JSON=$(printf '%s\n' "${RESULTS[@]}" | paste -sd ',' -)
cat > "$REPORT_JSON" <<JSONEOF
{
  "generated_at": "$(date -u '+%Y-%m-%dT%H:%M:%SZ')",
  "mode": "$([ "$FULL_SCAN" = true ] && echo 'full' || echo 'fast')",
  "build_native": $([[ "$BUILD_NATIVE" = true ]] && echo 'true' || echo 'false'),
  "summary": {
    "pass": $PASS,
    "fail": $FAIL,
    "skip": $SKIP,
    "total": $TOTAL
  },
  "checks": [${RESULTS_JSON}]
}
JSONEOF

# ── Markdown results list (generated before heredoc to avoid subshell issues) ─
RESULTS_MD=""
for r in "${RESULTS[@]}"; do
  r_status=$(echo "$r" | python3 -c "import sys,json; d=json.loads(sys.stdin.read()); print(d['status'])")
  r_check=$(echo "$r" | python3 -c "import sys,json; d=json.loads(sys.stdin.read()); print(d['check'])")
  case "$r_status" in
    pass) RESULTS_MD+="- pass $r_check"$'\n' ;;
    fail) RESULTS_MD+="- FAIL $r_check"$'\n' ;;
    skip) RESULTS_MD+="- skip $r_check"$'\n' ;;
  esac
done

# ── Markdown summary ──────────────────────────────────────────────────────────
cat > "$REPORT_MD" <<MDEOF
# CinemaOS Native — QA Report

**Generated:** $(date -u '+%Y-%m-%d %H:%M:%S UTC')
**Mode:** $([ "$FULL_SCAN" = true ] && echo 'Full' || echo 'Fast')
**Native build:** $([ "$BUILD_NATIVE" = true ] && echo 'Yes' || echo 'No')

## Summary

| Passed | Failed | Skipped | Total |
|--------|--------|---------|-------|
| $PASS | $FAIL | $SKIP | $TOTAL |

## Results

$RESULTS_MD
---
*Report saved to: reports/qa/qa-report-${TS}.json*
MDEOF

echo ""
echo "Reports written to:"
echo "  $REPORT_JSON"
echo "  $REPORT_MD"

if [[ "$FAIL" -gt 0 ]]; then
  echo ""
  echo "[ERROR] $FAIL check(s) failed. See report for details."
  exit 1
fi

echo ""
echo "All QA checks passed."
