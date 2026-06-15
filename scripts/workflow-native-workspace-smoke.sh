#!/usr/bin/env bash
# workflow-native-workspace-smoke.sh — Phase Q: Native Workspace Layer smoke test.
# Verifies migration, Rust commands, TS bindings, store, component, and test coverage.
# Requires --confirm to enforce operator opt-in (mirrors confirm=true gate on Rust side).
#
# Usage: bash scripts/workflow-native-workspace-smoke.sh --confirm

set -euo pipefail

# ── Opt-in guard ─────────────────────────────────────────────────────────────
if [[ "${1:-}" != "--confirm" ]]; then
  echo "[ERROR] Pass --confirm to run the native workspace smoke checks."
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PASS=0; FAIL=0

ok()   { echo "[PASS] $*"; PASS=$((PASS + 1)); }
fail() { echo "[FAIL] $*"; FAIL=$((FAIL + 1)); }
chk()  { if eval "$1" &>/dev/null; then ok "$2"; else fail "$2"; fi; }

echo "=== Phase Q: Native Workspace Layer Smoke Tests ==="
echo "Root: $ROOT"
echo ""

# ── Migration ─────────────────────────────────────────────────────────────────
echo "--- Migration ---"
M="$ROOT/src-tauri/migrations/0015_native_workspace.sql"
chk "test -f '$M'" "migration 0015_native_workspace.sql exists"
chk "grep -q 'native_workspace_layouts' '$M'" "migration has native_workspace_layouts table"
chk "grep -q 'native_workspace_windows' '$M'" "migration has native_workspace_windows table"
chk "grep -q 'native_workspace_shortcuts' '$M'" "migration has native_workspace_shortcuts table"
chk "grep -q 'native_workspace_events' '$M'" "migration has native_workspace_events table"
chk "grep -q 'native_workspace_recovery_points' '$M'" "migration has native_workspace_recovery_points table"

# ── Rust commands ─────────────────────────────────────────────────────────────
echo ""
echo "--- Rust commands ---"
NW="$ROOT/src-tauri/src/commands/native_workspace.rs"
chk "test -f '$NW'" "native_workspace.rs exists"
chk "grep -q 'save_native_workspace_layout' '$NW'" "command: save_native_workspace_layout"
chk "grep -q 'list_native_workspace_layouts' '$NW'" "command: list_native_workspace_layouts"
chk "grep -q 'load_native_workspace_layout' '$NW'" "command: load_native_workspace_layout"
chk "grep -q 'save_native_workspace_window' '$NW'" "command: save_native_workspace_window"
chk "grep -q 'list_native_workspace_windows' '$NW'" "command: list_native_workspace_windows"
chk "grep -q 'create_native_workspace_recovery_point' '$NW'" "command: create_native_workspace_recovery_point"
chk "grep -q 'restore_native_workspace_recovery_point' '$NW'" "command: restore_native_workspace_recovery_point"
chk "grep -q 'register_native_workspace_shortcut' '$NW'" "command: register_native_workspace_shortcut"
chk "grep -q 'list_native_workspace_shortcuts' '$NW'" "command: list_native_workspace_shortcuts"
chk "grep -q 'export_native_workspace_report' '$NW'" "command: export_native_workspace_report"
chk "grep -q 'ConfirmRequired' '$NW'" "confirm guard present in native_workspace.rs"
chk "grep -q 'AppError::Invalid' '$NW'" "invalid error guard present"

# ── mod.rs + main.rs registration ─────────────────────────────────────────────
echo ""
echo "--- Rust registration ---"
chk "grep -q 'pub mod native_workspace' '$ROOT/src-tauri/src/commands/mod.rs'" "mod.rs: pub mod native_workspace"
chk "grep -q 'native_workspace::save_native_workspace_layout' '$ROOT/src-tauri/src/main.rs'" "main.rs: save_native_workspace_layout registered"
chk "grep -q 'native_workspace::restore_native_workspace_recovery_point' '$ROOT/src-tauri/src/main.rs'" "main.rs: restore command registered"
chk "grep -q 'native_workspace::export_native_workspace_report' '$ROOT/src-tauri/src/main.rs'" "main.rs: export command registered"

# ── TypeScript types ──────────────────────────────────────────────────────────
echo ""
echo "--- TypeScript types ---"
T="$ROOT/src/commands/types.ts"
chk "grep -q 'NativeWorkspaceLayout' '$T'" "types.ts: NativeWorkspaceLayout"
chk "grep -q 'NativeWorkspaceWindow' '$T'" "types.ts: NativeWorkspaceWindow"
chk "grep -q 'NativeWorkspaceShortcut' '$T'" "types.ts: NativeWorkspaceShortcut"
chk "grep -q 'NativeWorkspaceEvent' '$T'" "types.ts: NativeWorkspaceEvent"
chk "grep -q 'NativeWorkspaceRecoveryPoint' '$T'" "types.ts: NativeWorkspaceRecoveryPoint"
chk "grep -q 'NativeWorkspaceReport' '$T'" "types.ts: NativeWorkspaceReport"

# ── commands/index.ts namespace ───────────────────────────────────────────────
echo ""
echo "--- commands/index.ts ---"
I="$ROOT/src/commands/index.ts"
chk "grep -q 'nativeWorkspace' '$I'" "commands/index.ts: nativeWorkspace namespace"
chk "grep -q 'saveLayout' '$I'" "commands/index.ts: saveLayout binding"
chk "grep -q 'restoreRecoveryPoint' '$I'" "commands/index.ts: restoreRecoveryPoint binding"
chk "grep -q 'export_native_workspace_report' '$I'" "commands/index.ts: exportReport binding"

# ── store/index.ts slices + actions ──────────────────────────────────────────
echo ""
echo "--- store/index.ts ---"
S="$ROOT/src/store/index.ts"
chk "grep -q 'workspaceLayouts' '$S'" "store: workspaceLayouts slice"
chk "grep -q 'workspaceWindows' '$S'" "store: workspaceWindows slice"
chk "grep -q 'workspaceShortcuts' '$S'" "store: workspaceShortcuts slice"
chk "grep -q 'floatingPanels' '$S'" "store: floatingPanels slice"
chk "grep -q 'FloatingPanel' '$S'" "store: FloatingPanel interface exported"
chk "grep -q 'saveWorkspaceLayout' '$S'" "store: saveWorkspaceLayout action"
chk "grep -q 'openFloatingPanel' '$S'" "store: openFloatingPanel action"
chk "grep -q 'closeFloatingPanel' '$S'" "store: closeFloatingPanel action"
chk "grep -q 'minimizeFloatingPanel' '$S'" "store: minimizeFloatingPanel action"
chk "grep -q 'bringPanelToFront' '$S'" "store: bringPanelToFront action"
chk "grep -q 'workspacePaletteOpen' '$S'" "store: workspacePaletteOpen slice"
chk "grep -q 'recoveryPanelOpen' '$S'" "store: recoveryPanelOpen slice"

# ── mockBackend.ts ─────────────────────────────────────────────────────────────
echo ""
echo "--- mockBackend.ts ---"
MB="$ROOT/src/store/mockBackend.ts"
chk "grep -q 'mockWorkspaceLayouts' '$MB'" "mock: mockWorkspaceLayouts array"
chk "grep -q 'mockWorkspaceWindows' '$MB'" "mock: mockWorkspaceWindows array"
chk "grep -q 'mockWorkspaceShortcuts' '$MB'" "mock: mockWorkspaceShortcuts array"
chk "grep -q 'mockWorkspaceRecoveryPoints' '$MB'" "mock: mockWorkspaceRecoveryPoints array"
chk "grep -q 'save_native_workspace_layout' '$MB'" "mock: save_native_workspace_layout case"
chk "grep -q 'list_native_workspace_layouts' '$MB'" "mock: list_native_workspace_layouts case"
chk "grep -q 'restore_native_workspace_recovery_point' '$MB'" "mock: restore recovery point case"
chk "grep -q 'export_native_workspace_report' '$MB'" "mock: export_native_workspace_report case"

# ── NativeWorkspaceShell component ───────────────────────────────────────────
echo ""
echo "--- NativeWorkspaceShell component ---"
C="$ROOT/src/components/NativeWorkspaceShell.tsx"
chk "test -f '$C'" "NativeWorkspaceShell.tsx exists"
chk "grep -q 'native-workspace-shell' '$C'" "testid: native-workspace-shell"
chk "grep -q 'native-toolbar' '$C'" "testid: native-toolbar"
chk "grep -q 'btn-workspace-palette' '$C'" "testid: btn-workspace-palette"
chk "grep -q 'btn-save-layout' '$C'" "testid: btn-save-layout"
chk "grep -q 'btn-load-layout' '$C'" "testid: btn-load-layout"
chk "grep -q 'btn-recovery-panel' '$C'" "testid: btn-recovery-panel"
chk "grep -q 'workspace-command-palette' '$C'" "testid: workspace-command-palette"
chk "grep -q 'floating-window-host' '$C'" "testid: floating-window-host"
chk "grep -q 'btn-open-float-release' '$C'" "testid: btn-open-float-release"
chk "grep -q 'btn-open-float-rc' '$C'" "testid: btn-open-float-rc"
chk "grep -q 'float-panel' '$C'" "testid: float-panel"
chk "grep -q 'float-panel-minimize' '$C'" "testid: float-panel-minimize"
chk "grep -q 'float-panel-pin' '$C'" "testid: float-panel-pin"
chk "grep -q 'float-panel-close' '$C'" "testid: float-panel-close"
chk "grep -q 'workspace-recovery-panel' '$C'" "testid: workspace-recovery-panel"
chk "grep -q 'native-shortcut-overlay' '$C'" "testid: native-shortcut-overlay"
chk "grep -q 'workspace-switcher' '$C'" "testid: workspace-switcher"
chk "grep -q 'window-state-inspector' '$C'" "testid: window-state-inspector"

# ── App.tsx integration ───────────────────────────────────────────────────────
echo ""
echo "--- App.tsx integration ---"
A="$ROOT/src/App.tsx"
chk "grep -q 'NativeWorkspaceShell' '$A'" "App.tsx imports NativeWorkspaceShell"
chk "grep -q '<NativeWorkspaceShell>' '$A'" "App.tsx wraps content in NativeWorkspaceShell"

# ── E2E tests ────────────────────────────────────────────────────────────────
echo ""
echo "--- E2E tests ---"
SPEC="$ROOT/tests/e2e/phase-q.spec.ts"
chk "test -f '$SPEC'" "phase-q.spec.ts exists"
chk "grep -qc 'test(' '$SPEC' | xargs test 35 -eq" "phase-q.spec.ts has 35 tests" || {
  COUNT=$(grep -c "^test(" "$SPEC" 2>/dev/null || echo 0)
  if [[ "$COUNT" -ge 35 ]]; then ok "phase-q.spec.ts has $COUNT tests (≥35)"; else fail "phase-q.spec.ts has $COUNT tests (expected ≥35)"; fi
}
chk "grep -q 'waitForFunction.*__cinemaInvokeReady' '$SPEC'" "phase-q.spec.ts uses waitForFunction race fix"
chk "grep -q 'loadProject' '$SPEC'" "phase-q.spec.ts calls loadProject before store actions"

# ── package.json script ───────────────────────────────────────────────────────
echo ""
echo "--- package.json ---"
PJ="$ROOT/package.json"
chk "grep -q 'workflow-native-workspace:smoke' '$PJ'" "package.json has workflow-native-workspace:smoke script"

# ── package-check.sh ─────────────────────────────────────────────────────────
echo ""
echo "--- package-check.sh ---"
PC="$ROOT/scripts/package-check.sh"
chk "grep -q 'native_workspace' '$PC'" "package-check.sh covers Phase Q"

# ── docs ─────────────────────────────────────────────────────────────────────
echo ""
echo "--- Documentation ---"
chk "test -f '$ROOT/PHASE-Q-NATIVE-WORKSPACE.md'" "PHASE-Q-NATIVE-WORKSPACE.md exists"
chk "grep -q '0.17.0' '$ROOT/CHANGELOG.md'" "CHANGELOG.md has 0.17.0 entry"

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "====================================="
echo "Phase Q Smoke: $PASS passed, $FAIL failed"
echo "====================================="

if [[ "$FAIL" -gt 0 ]]; then
  exit 1
fi
echo "All Phase Q smoke checks passed."
