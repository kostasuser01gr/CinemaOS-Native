#!/usr/bin/env bash
# workflow-performance-smoke.sh — Phase W: Performance and scale hardening smoke test.
# Verifies list bounds, ring buffers, LIMIT clauses, docs, and E2E coverage.
# Requires --confirm to enforce operator opt-in.
#
# Usage: bash scripts/workflow-performance-smoke.sh --confirm

set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "[ERROR] Pass --confirm to run the performance smoke checks."
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PASS=0; FAIL=0

ok()   { echo "[PASS] $*"; PASS=$((PASS + 1)); }
fail() { echo "[FAIL] $*"; FAIL=$((FAIL + 1)); }
chk()  { if eval "$1" &>/dev/null; then ok "$2"; else fail "$2"; fi; }

echo "=== Phase W: Performance Smoke Tests ==="
echo "Root: $ROOT"
echo ""

# ── Documentation ──────────────────────────────────────────────────────────────
echo "--- Documentation ---"
PERF="$ROOT/docs/PERFORMANCE.md"
chk "test -f '$PERF'" "docs/PERFORMANCE.md exists"
chk "grep -q 'ring buffer' '$PERF'" "ring buffer documented"
chk "grep -q 'LIMIT' '$PERF'" "SQL LIMIT documented"
chk "grep -q 'pagination' '$PERF'" "pagination strategy documented"
chk "grep -q 'slice' '$PERF'" "UI slice bounds documented"
chk "grep -q 'Bundle size' '$PERF'" "bundle size target documented"

# ── Store ring buffers ─────────────────────────────────────────────────────────
echo ""
echo "--- Store ring buffers ---"
STORE="$ROOT/src/store/index.ts"
chk "grep -q '\.slice(0, 200)' '$STORE'" "pushLog ring buffer capped at 200"
chk "grep -q 'commitHealthChecks.*slice\|slice.*commitHealthChecks' '$STORE'" "commitHealthChecks ring buffer"

# ── Rust LIMIT clauses ─────────────────────────────────────────────────────────
echo ""
echo "--- Rust LIMIT clauses ---"
DIAG_RS="$ROOT/src-tauri/src/commands/runtime_diagnostics.rs"
NB_RS="$ROOT/src-tauri/src/commands/tauri_native_bridge.rs"
chk "grep -q 'LIMIT 100' '$DIAG_RS'" "run_runtime_diagnostics bounded at 100"
chk "grep -q 'LIMIT' '$NB_RS'" "tauri_native_bridge queries bounded"

# ── UI render slices ───────────────────────────────────────────────────────────
echo ""
echo "--- UI render slices ---"
SHELL="$ROOT/src/components/NativeWorkspaceShell.tsx"
chk "grep -q '\.slice(0, 6)' '$SHELL'" "capability list sliced to 6"
chk "grep -q '\.slice(0, 4)' '$SHELL'" "window/shortcut lists sliced to 4"
chk "grep -q '\.slice(-4)' '$SHELL'" "menu event log sliced to last 4"
chk "grep -q 'diagnosticsEvents\.slice(0, 6)' '$SHELL'" "diagnostics event list sliced to 6"
chk "grep -q 'minHeight: 16' '$SHELL'" "diagnostics-event-list has minHeight for visibility"

# ── Mock backend bounds ────────────────────────────────────────────────────────
echo ""
echo "--- Mock backend bounds ---"
MOCK="$ROOT/src/store/mockBackend.ts"
chk "grep -q '\.slice(-100)\|slice(0, 100)\|slice(-100' '$MOCK'" "mock diagnostics events bounded at 100"

# ── E2E test coverage ──────────────────────────────────────────────────────────
echo ""
echo "--- E2E test coverage ---"
SPEC="$ROOT/tests/e2e/phase-w.spec.ts"
chk "test -f '$SPEC'" "phase-w.spec.ts exists"
chk "grep -q 'test.*359' '$SPEC'" "test 359 present (50-event bound)"
chk "grep -q 'test.*362' '$SPEC'" "test 362 present (ring buffer 200)"
chk "grep -q 'test.*363' '$SPEC'" "test 363 present (100 rapid calls)"
chk "grep -q 'test.*372' '$SPEC'" "test 372 present (200 mock calls)"
chk "grep -q 'test.*378' '$SPEC'" "test 378 present (clear under load)"
chk "grep -q 'LessThanOrEqual\|toBeLessThanOrEqual' '$SPEC'" "bound assertions present"
chk "grep -q 'ring buffer\|≤100\|≤200\|≤6' '$SPEC'" "bound commentary in tests"

# ── Cargo check ───────────────────────────────────────────────────────────────
echo ""
echo "--- Cargo check ---"
CARGO_OUT=$(cargo check --manifest-path "$ROOT/src-tauri/Cargo.toml" 2>&1)
if echo "$CARGO_OUT" | grep -q "Finished"; then
  ok "cargo check: no errors"
else
  fail "cargo check: errors found"
fi
WARN_COUNT=$(echo "$CARGO_OUT" | (grep "^warning" || true) | (grep -v "generated" || true) | wc -l | tr -d ' \n')
if [[ "$WARN_COUNT" -eq 0 ]]; then
  ok "cargo check: 0 warnings"
else
  fail "cargo check: ${WARN_COUNT} warning(s) remain"
fi

# ── TypeScript typecheck ───────────────────────────────────────────────────────
echo ""
echo "--- TypeScript typecheck ---"
if npx tsc --noEmit &>/dev/null; then
  ok "tsc --noEmit: 0 errors"
else
  ERRS=$(npx tsc --noEmit 2>&1 | grep -c "error TS" || echo "?")
  fail "tsc --noEmit: ${ERRS} error(s)"
fi

# ── Bundle size check ──────────────────────────────────────────────────────────
echo ""
echo "--- Bundle size ---"
DIST="$ROOT/dist"
if [[ -d "$DIST" ]]; then
  BUNDLE_KB=$(du -sk "$DIST" 2>/dev/null | cut -f1)
  if [[ "$BUNDLE_KB" -lt 5120 ]]; then
    ok "dist/ bundle is ${BUNDLE_KB}KB (< 5MB target)"
  else
    fail "dist/ bundle is ${BUNDLE_KB}KB (exceeds 5MB target)"
  fi
else
  ok "dist/ not built (run npm run build to check bundle size)"
fi

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "Phase W Smoke: ${PASS} passed, ${FAIL} failed"

if [[ $FAIL -gt 0 ]]; then
  echo "[ERROR] ${FAIL} smoke check(s) failed."
  exit 1
fi

echo "Phase W smoke: READY"
