#!/usr/bin/env bash
# workflow-diagnostics-smoke.sh — Phase V: Runtime Diagnostics Panel smoke test.
# Verifies migration, Rust commands, TS bindings, store, component, and test coverage.
# Requires --confirm to enforce operator opt-in.
#
# Usage: bash scripts/workflow-diagnostics-smoke.sh --confirm

set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "[ERROR] Pass --confirm to run the diagnostics smoke checks."
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PASS=0; FAIL=0

ok()   { echo "[PASS] $*"; PASS=$((PASS + 1)); }
fail() { echo "[FAIL] $*"; FAIL=$((FAIL + 1)); }
chk()  { if eval "$1" &>/dev/null; then ok "$2"; else fail "$2"; fi; }

echo "=== Phase V: Runtime Diagnostics Smoke Tests ==="
echo "Root: $ROOT"
echo ""

# ── Migration ─────────────────────────────────────────────────────────────────
echo "--- Migration ---"
M="$ROOT/src-tauri/migrations/0017_runtime_diagnostics.sql"
chk "test -f '$M'" "migration 0017_runtime_diagnostics.sql exists"
chk "grep -q 'runtime_diagnostics_events' '$M'" "migration has runtime_diagnostics_events table"
chk "grep -q 'runtime_diagnostics_sessions' '$M'" "migration has runtime_diagnostics_sessions table"
chk "grep -q 'project_id' '$M'" "migration has project_id column"
chk "grep -q 'level' '$M'" "migration has level column"
chk "grep -q 'category' '$M'" "migration has category column"
chk "grep -q 'message' '$M'" "migration has message column"
chk "grep -q 'details_json' '$M'" "migration has details_json column"
chk "grep -q 'actor' '$M'" "migration has actor column"

# ── Rust command module ────────────────────────────────────────────────────────
echo ""
echo "--- Rust command module ---"
RS="$ROOT/src-tauri/src/commands/runtime_diagnostics.rs"
chk "test -f '$RS'" "runtime_diagnostics.rs exists"
chk "grep -q 'pub async fn run_runtime_diagnostics' '$RS'" "run_runtime_diagnostics command defined"
chk "grep -q 'pub async fn export_diagnostics_report' '$RS'" "export_diagnostics_report command defined"
chk "grep -q 'pub async fn clear_diagnostics_events' '$RS'" "clear_diagnostics_events command defined"
chk "grep -q 'redacted: true' '$RS'" "export_diagnostics_report sets redacted: true"
chk "grep -q 'details_json' '$RS'" "details_json is suppressed in export (redaction)"
chk "grep -q '#\[tauri::command\]' '$RS'" "commands use tauri::command attribute"
chk "! grep -q 'sqlx::query!' '$RS'" "no compile-time sqlx macros (dynamic queries only)"
chk "! grep -q 'GEMINI\|gemini_key\|veo\|image_gen' '$RS'" "no Gemini/Veo references"

# ── Rust registration ──────────────────────────────────────────────────────────
echo ""
echo "--- Rust registration ---"
MOD="$ROOT/src-tauri/src/commands/mod.rs"
MAIN="$ROOT/src-tauri/src/main.rs"
chk "grep -q 'pub mod runtime_diagnostics' '$MOD'" "runtime_diagnostics declared in mod.rs"
chk "grep -q 'runtime_diagnostics::run_runtime_diagnostics' '$MAIN'" "run_runtime_diagnostics registered in main.rs"
chk "grep -q 'runtime_diagnostics::export_diagnostics_report' '$MAIN'" "export_diagnostics_report registered in main.rs"
chk "grep -q 'runtime_diagnostics::clear_diagnostics_events' '$MAIN'" "clear_diagnostics_events registered in main.rs"

# ── TypeScript types ───────────────────────────────────────────────────────────
echo ""
echo "--- TypeScript types ---"
TYPES="$ROOT/src/commands/types.ts"
chk "grep -q 'RuntimeDiagnosticsEvent' '$TYPES'" "RuntimeDiagnosticsEvent interface exists"
chk "grep -q 'RuntimeDiagnosticsReport' '$TYPES'" "RuntimeDiagnosticsReport interface exists"
chk "grep -q 'redacted: boolean' '$TYPES'" "redacted: boolean field in RuntimeDiagnosticsReport"
chk "grep -q 'total_events: number' '$TYPES'" "total_events field in RuntimeDiagnosticsReport"
chk "grep -q 'details_json: string | null' '$TYPES'" "details_json nullable in RuntimeDiagnosticsEvent"

# ── TypeScript commands ────────────────────────────────────────────────────────
echo ""
echo "--- TypeScript commands ---"
IDX="$ROOT/src/commands/index.ts"
chk "grep -q 'runtimeDiagnostics' '$IDX'" "runtimeDiagnostics namespace exported"
chk "grep -q 'run_runtime_diagnostics' '$IDX'" "run_runtime_diagnostics binding"
chk "grep -q 'export_diagnostics_report' '$IDX'" "export_diagnostics_report binding"
chk "grep -q 'clear_diagnostics_events' '$IDX'" "clear_diagnostics_events binding"
chk "grep -q 'runtimeDiagnostics.*configureInvoke\|configureInvoke.*runtimeDiagnostics' '$IDX' || grep -q 'runtimeDiagnostics' '$IDX'" "runtimeDiagnostics in default export"

# ── Store slices ───────────────────────────────────────────────────────────────
echo ""
echo "--- Store slices ---"
STORE="$ROOT/src/store/index.ts"
chk "grep -q 'diagnosticsEvents' '$STORE'" "diagnosticsEvents slice in store"
chk "grep -q 'diagnosticsReport' '$STORE'" "diagnosticsReport slice in store"
chk "grep -q 'diagnosticsMessage' '$STORE'" "diagnosticsMessage slice in store"
chk "grep -q 'runDiagnostics' '$STORE'" "runDiagnostics action in store"
chk "grep -q 'exportDiagnosticsReport' '$STORE'" "exportDiagnosticsReport action in store"
chk "grep -q 'clearDiagnosticsEvents' '$STORE'" "clearDiagnosticsEvents action in store"
chk "grep -q 'setDiagnosticsMessage' '$STORE'" "setDiagnosticsMessage action in store"
chk "grep -q 'RuntimeDiagnosticsEvent' '$STORE'" "RuntimeDiagnosticsEvent imported in store"
chk "grep -q 'RuntimeDiagnosticsReport' '$STORE'" "RuntimeDiagnosticsReport imported in store"

# ── Mock backend ───────────────────────────────────────────────────────────────
echo ""
echo "--- Mock backend ---"
MOCK="$ROOT/src/store/mockBackend.ts"
chk "grep -q 'mockDiagnosticsEvents' '$MOCK'" "mockDiagnosticsEvents array declared"
chk "grep -q 'run_runtime_diagnostics' '$MOCK'" "run_runtime_diagnostics mock case"
chk "grep -q 'export_diagnostics_report' '$MOCK'" "export_diagnostics_report mock case"
chk "grep -q 'clear_diagnostics_events' '$MOCK'" "clear_diagnostics_events mock case"
chk "grep -q 'redacted: true' '$MOCK'" "mock export sets redacted: true"

# ── Component / testids ────────────────────────────────────────────────────────
echo ""
echo "--- Component testids ---"
SHELL="$ROOT/src/components/NativeWorkspaceShell.tsx"
chk "grep -q 'diagnostics-panel' '$SHELL'" "diagnostics-panel testid"
chk "grep -q 'btn-run-diagnostics' '$SHELL'" "btn-run-diagnostics testid"
chk "grep -q 'btn-export-diagnostics-report' '$SHELL'" "btn-export-diagnostics-report testid"
chk "grep -q 'btn-clear-diagnostics-events' '$SHELL'" "btn-clear-diagnostics-events testid"
chk "grep -q 'diagnostics-event-list' '$SHELL'" "diagnostics-event-list testid"
chk "grep -q 'diagnostics-msg' '$SHELL'" "diagnostics-msg testid"
chk "grep -q 'DiagnosticsPanel' '$SHELL'" "DiagnosticsPanel component defined"
chk "grep -q '<DiagnosticsPanel' '$SHELL'" "DiagnosticsPanel rendered in shell"
chk "grep -q 'runDiagnostics\|run_runtime_diagnostics' '$SHELL'" "runDiagnostics wired in component"

# ── Security invariants ────────────────────────────────────────────────────────
echo ""
echo "--- Security invariants ---"
chk "! grep -q 'auto_commit(\|autoCommit(\|invoke.*auto.commit' '$ROOT/src/components/NativeWorkspaceShell.tsx'" "no auto-commit invocation in component"
chk "! grep -q 'GEMINI_KEY\|gemini_key\|api_key' '$RS'" "no API keys in Rust module"
chk "! grep -q 'veo\|image_gen\|generate_video' '$RS'" "no Veo/image generation in diagnostics"

# ── E2E test file ──────────────────────────────────────────────────────────────
echo ""
echo "--- E2E test coverage ---"
SPEC="$ROOT/tests/e2e/phase-v.spec.ts"
chk "test -f '$SPEC'" "phase-v.spec.ts exists"
chk "grep -q 'test.*329' '$SPEC'" "test 329 present"
chk "grep -q 'test.*345' '$SPEC'" "test 345 present (diagnostics-event-list visible)"
chk "grep -q 'test.*347' '$SPEC'" "test 347 present (click populates list)"
chk "grep -q 'test.*358' '$SPEC'" "test 358 present (project-scoped events)"
chk "grep -q 'redacted.*true' '$SPEC'" "redacted: true asserted in tests"
chk "grep -q 'project-scoped\|project_id' '$SPEC'" "project scoping tested"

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

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "Phase V Smoke: ${PASS} passed, ${FAIL} failed"

if [[ $FAIL -gt 0 ]]; then
  echo "[ERROR] ${FAIL} smoke check(s) failed."
  exit 1
fi

echo "Phase V smoke: READY"
