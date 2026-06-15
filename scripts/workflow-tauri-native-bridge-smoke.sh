#!/usr/bin/env bash
# workflow-tauri-native-bridge-smoke.sh — Phase R: Tauri Native Bridge smoke test.
# Verifies migration, Rust commands, TS bindings, store, component, and test coverage.
# Requires --confirm to enforce operator opt-in.
#
# Usage: bash scripts/workflow-tauri-native-bridge-smoke.sh --confirm

set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "[ERROR] Pass --confirm to run the Tauri native bridge smoke checks."
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PASS=0; FAIL=0

ok()   { echo "[PASS] $*"; PASS=$((PASS + 1)); }
fail() { echo "[FAIL] $*"; FAIL=$((FAIL + 1)); }
chk()  { if eval "$1" &>/dev/null; then ok "$2"; else fail "$2"; fi; }

echo "=== Phase R: Tauri Native Bridge Smoke Tests ==="
echo "Root: $ROOT"
echo ""

# ── Migration ─────────────────────────────────────────────────────────────────
echo "--- Migration ---"
M="$ROOT/src-tauri/migrations/0016_tauri_native_bridge.sql"
chk "test -f '$M'" "migration 0016_tauri_native_bridge.sql exists"
chk "grep -q 'tauri_native_capabilities' '$M'" "migration has tauri_native_capabilities table"
chk "grep -q 'tauri_native_window_state' '$M'" "migration has tauri_native_window_state table"
chk "grep -q 'tauri_native_shortcut_registry' '$M'" "migration has tauri_native_shortcut_registry table"
chk "grep -q 'tauri_native_menu_events' '$M'" "migration has tauri_native_menu_events table"
chk "grep -q 'tauri_native_bridge_events' '$M'" "migration has tauri_native_bridge_events table"
chk "grep -q 'capability_name' '$M'" "migration has capability_name column"
chk "grep -q 'window_key' '$M'" "migration has window_key column"
chk "grep -q 'shortcut_key' '$M'" "migration has shortcut_key column"
chk "grep -q 'native_registered' '$M'" "migration has native_registered column"
chk "grep -q 'fallback_registered' '$M'" "migration has fallback_registered column"

# ── Rust commands ─────────────────────────────────────────────────────────────
echo ""
echo "--- Rust commands ---"
NB="$ROOT/src-tauri/src/commands/tauri_native_bridge.rs"
chk "test -f '$NB'" "tauri_native_bridge.rs exists"
chk "grep -q 'detect_tauri_native_capabilities' '$NB'" "command: detect_tauri_native_capabilities"
chk "grep -q 'list_tauri_native_capabilities' '$NB'" "command: list_tauri_native_capabilities"
chk "grep -q 'save_tauri_window_state' '$NB'" "command: save_tauri_window_state"
chk "grep -q 'list_tauri_window_states' '$NB'" "command: list_tauri_window_states"
chk "grep -q 'register_tauri_shortcut' '$NB'" "command: register_tauri_shortcut"
chk "grep -q 'list_tauri_shortcuts' '$NB'" "command: list_tauri_shortcuts"
chk "grep -q 'record_tauri_menu_event' '$NB'" "command: record_tauri_menu_event"
chk "grep -q 'export_tauri_native_bridge_report' '$NB'" "command: export_tauri_native_bridge_report"
chk "grep -q 'tauri_runtime' '$NB'" "detect includes tauri_runtime capability"
chk "grep -q 'global_shortcut_plugin' '$NB'" "detect includes global_shortcut_plugin capability"
chk "grep -q 'app_menu_bridge' '$NB'" "detect includes app_menu_bridge capability"
chk "grep -q '\"redacted\"' '$NB'" "export_report sets redacted:true"
chk "grep -q 'native_registered' '$NB'" "register_shortcut stores native_registered"

# ── App menu in main.rs ───────────────────────────────────────────────────────
echo ""
echo "--- App menu (main.rs) ---"
MR="$ROOT/src-tauri/src/main.rs"
chk "grep -q 'SubmenuBuilder' '$MR'" "main.rs: SubmenuBuilder (app menu)"
chk "grep -q 'workspace_palette' '$MR'" "main.rs: workspace_palette menu item"
chk "grep -q 'window_float_release' '$MR'" "main.rs: window_float_release menu item"
chk "grep -q 'tauri://menu-event' '$MR'" "main.rs: menu event forwarded to webview"
chk "grep -q 'set_menu' '$MR'" "main.rs: set_menu called"

# ── mod.rs + main.rs registration ────────────────────────────────────────────
echo ""
echo "--- Rust registration ---"
chk "grep -q 'pub mod tauri_native_bridge' '$ROOT/src-tauri/src/commands/mod.rs'" "mod.rs: pub mod tauri_native_bridge"
chk "grep -q 'tauri_native_bridge::detect_tauri_native_capabilities' '$MR'" "main.rs: detect command registered"
chk "grep -q 'tauri_native_bridge::save_tauri_window_state' '$MR'" "main.rs: save_tauri_window_state registered"
chk "grep -q 'tauri_native_bridge::register_tauri_shortcut' '$MR'" "main.rs: register_tauri_shortcut registered"
chk "grep -q 'tauri_native_bridge::export_tauri_native_bridge_report' '$MR'" "main.rs: export command registered"

# ── tauriBridge.ts ────────────────────────────────────────────────────────────
echo ""
echo "--- src/native/tauriBridge.ts ---"
TB="$ROOT/src/native/tauriBridge.ts"
chk "test -f '$TB'" "tauriBridge.ts exists"
chk "grep -q 'isTauriRuntime' '$TB'" "isTauriRuntime exported"
chk "grep -q 'setNativeWindowTitle' '$TB'" "setNativeWindowTitle exported"
chk "grep -q 'getNativeWindowState' '$TB'" "getNativeWindowState exported"
chk "grep -q 'registerNativeShortcutFallback' '$TB'" "registerNativeShortcutFallback exported"
chk "grep -q 'detectNativeBridgeCapabilities' '$TB'" "detectNativeBridgeCapabilities exported"
chk "grep -q 'safeInvokeNativeBridge' '$TB'" "safeInvokeNativeBridge exported"
chk "grep -q '__TAURI_INTERNALS__' '$TB'" "isTauriRuntime checks __TAURI_INTERNALS__"
chk "grep -q 'document.title' '$TB'" "setNativeWindowTitle fallback sets document.title"
chk "grep -q 'global_shortcut_plugin' '$TB'" "detectNativeBridgeCapabilities includes global_shortcut_plugin"
chk "grep -q '@tauri-apps/api/window' '$TB'" "dynamic import of @tauri-apps/api/window"

# ── TypeScript types ──────────────────────────────────────────────────────────
echo ""
echo "--- TypeScript types ---"
T="$ROOT/src/commands/types.ts"
chk "grep -q 'TauriNativeCapability' '$T'" "types.ts: TauriNativeCapability"
chk "grep -q 'TauriNativeWindowState' '$T'" "types.ts: TauriNativeWindowState"
chk "grep -q 'TauriNativeShortcut' '$T'" "types.ts: TauriNativeShortcut"
chk "grep -q 'TauriNativeMenuEvent' '$T'" "types.ts: TauriNativeMenuEvent"
chk "grep -q 'TauriNativeBridgeReport' '$T'" "types.ts: TauriNativeBridgeReport"

# ── commands/index.ts namespace ───────────────────────────────────────────────
echo ""
echo "--- commands/index.ts ---"
I="$ROOT/src/commands/index.ts"
chk "grep -q 'tauriNativeBridge' '$I'" "commands/index.ts: tauriNativeBridge namespace"
chk "grep -q 'detectCapabilities' '$I'" "commands/index.ts: detectCapabilities binding"
chk "grep -q 'saveWindowState' '$I'" "commands/index.ts: saveWindowState binding"
chk "grep -q 'registerShortcut' '$I'" "commands/index.ts: registerShortcut binding"
chk "grep -q 'export_tauri_native_bridge_report' '$I'" "commands/index.ts: exportBridgeReport binding"

# ── store/index.ts slices + actions ──────────────────────────────────────────
echo ""
echo "--- store/index.ts ---"
S="$ROOT/src/store/index.ts"
chk "grep -q 'tauriNativeCapabilities' '$S'" "store: tauriNativeCapabilities slice"
chk "grep -q 'tauriNativeWindowStates' '$S'" "store: tauriNativeWindowStates slice"
chk "grep -q 'tauriNativeShortcuts' '$S'" "store: tauriNativeShortcuts slice"
chk "grep -q 'tauriNativeBridgeReport' '$S'" "store: tauriNativeBridgeReport slice"
chk "grep -q 'tauriNativeBridgeMessage' '$S'" "store: tauriNativeBridgeMessage slice"
chk "grep -q 'isTauriRuntimeDetected' '$S'" "store: isTauriRuntimeDetected slice"
chk "grep -q 'detectNativeCapabilities' '$S'" "store: detectNativeCapabilities action"
chk "grep -q 'saveNativeWindowState' '$S'" "store: saveNativeWindowState action"
chk "grep -q 'registerNativeShortcut' '$S'" "store: registerNativeShortcut action"
chk "grep -q 'exportNativeBridgeReport' '$S'" "store: exportNativeBridgeReport action"
chk "grep -q 'setTauriNativeBridgeMessage' '$S'" "store: setTauriNativeBridgeMessage action"
chk "grep -q 'setIsTauriRuntimeDetected' '$S'" "store: setIsTauriRuntimeDetected action"

# ── mockBackend.ts ─────────────────────────────────────────────────────────────
echo ""
echo "--- mockBackend.ts ---"
MB="$ROOT/src/store/mockBackend.ts"
chk "grep -q 'mockNativeCapabilities' '$MB'" "mock: mockNativeCapabilities array"
chk "grep -q 'mockNativeWindowStates' '$MB'" "mock: mockNativeWindowStates array"
chk "grep -q 'mockNativeShortcuts' '$MB'" "mock: mockNativeShortcuts array"
chk "grep -q 'mockNativeMenuEvents' '$MB'" "mock: mockNativeMenuEvents array"
chk "grep -q 'detect_tauri_native_capabilities' '$MB'" "mock: detect_tauri_native_capabilities case"
chk "grep -q 'save_tauri_window_state' '$MB'" "mock: save_tauri_window_state case"
chk "grep -q 'register_tauri_shortcut' '$MB'" "mock: register_tauri_shortcut case"
chk "grep -q 'record_tauri_menu_event' '$MB'" "mock: record_tauri_menu_event case"
chk "grep -q 'export_tauri_native_bridge_report' '$MB'" "mock: export_tauri_native_bridge_report case"
chk "grep -q 'redacted.*true\|true.*redacted' '$MB'" "mock: export report sets redacted:true"

# ── NativeWorkspaceShell component ───────────────────────────────────────────
echo ""
echo "--- NativeWorkspaceShell component ---"
C="$ROOT/src/components/NativeWorkspaceShell.tsx"
chk "grep -q 'native-bridge-status' '$C'" "testid: native-bridge-status"
chk "grep -q 'native-runtime-badge' '$C'" "testid: native-runtime-badge"
chk "grep -q 'btn-detect-native-capabilities' '$C'" "testid: btn-detect-native-capabilities"
chk "grep -q 'btn-export-native-bridge-report' '$C'" "testid: btn-export-native-bridge-report"
chk "grep -q 'native-capability-list' '$C'" "testid: native-capability-list"
chk "grep -q 'native-window-state-list' '$C'" "testid: native-window-state-list"
chk "grep -q 'native-shortcut-registry-list' '$C'" "testid: native-shortcut-registry-list"
chk "grep -q 'native-menu-event-log' '$C'" "testid: native-menu-event-log"
chk "grep -q 'native-bridge-msg' '$C'" "testid: native-bridge-msg"
chk "grep -q 'NativeBridgePanel' '$C'" "NativeBridgePanel component present"
chk "grep -q 'isTauriRuntime' '$C'" "isTauriRuntime used in component"
chk "grep -q 'setNativeWindowTitle' '$C'" "setNativeWindowTitle wired for title sync"
chk "grep -q 'Browser\|Tauri' '$C'" "runtime badge shows Browser/Tauri text"

# ── E2E tests ────────────────────────────────────────────────────────────────
echo ""
echo "--- E2E tests ---"
SPEC="$ROOT/tests/e2e/phase-r.spec.ts"
chk "test -f '$SPEC'" "phase-r.spec.ts exists"
COUNT=$(grep -c "^test(" "$SPEC" 2>/dev/null || echo 0)
if [[ "$COUNT" -ge 30 ]]; then ok "phase-r.spec.ts has $COUNT tests (≥30)"; else fail "phase-r.spec.ts has $COUNT tests (expected ≥30)"; fi
chk "grep -q 'waitForFunction.*__cinemaInvokeReady' '$SPEC'" "phase-r.spec.ts uses waitForFunction race fix"
chk "grep -q 'loadProject' '$SPEC'" "phase-r.spec.ts calls loadProject before store actions"
chk "grep -q 'redacted.*true\|true.*redacted' '$SPEC'" "phase-r.spec.ts checks redacted:true on bridge report"
chk "grep -q 'native-bridge-status' '$SPEC'" "phase-r.spec.ts tests native-bridge-status testid"
chk "grep -q 'btn-detect-native-capabilities' '$SPEC'" "phase-r.spec.ts tests btn-detect-native-capabilities"

# ── package.json script ───────────────────────────────────────────────────────
echo ""
echo "--- package.json ---"
PJ="$ROOT/package.json"
chk "grep -q 'workflow-tauri-native-bridge:smoke' '$PJ'" "package.json has workflow-tauri-native-bridge:smoke script"

# ── package-check.sh ─────────────────────────────────────────────────────────
echo ""
echo "--- package-check.sh ---"
PC="$ROOT/scripts/package-check.sh"
chk "grep -q 'tauri_native_bridge' '$PC'" "package-check.sh covers Phase R"

# ── Phase Q smoke still passes ───────────────────────────────────────────────
echo ""
echo "--- Phase Q smoke still intact ---"
QS="$ROOT/scripts/workflow-native-workspace-smoke.sh"
chk "test -f '$QS'" "Phase Q smoke script still present"
chk "grep -q 'native_workspace' '$QS'" "Phase Q smoke still references native_workspace"

# ── Documentation ─────────────────────────────────────────────────────────────
echo ""
echo "--- Documentation ---"
chk "test -f '$ROOT/PHASE-R-TAURI-NATIVE-BRIDGE.md'" "PHASE-R-TAURI-NATIVE-BRIDGE.md exists"
chk "grep -q '0.18.0' '$ROOT/CHANGELOG.md'" "CHANGELOG.md has 0.18.0 entry"

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "====================================="
echo "Phase R Smoke: $PASS passed, $FAIL failed"
echo "====================================="

if [[ "$FAIL" -gt 0 ]]; then
  exit 1
fi
echo "All Phase R smoke checks passed."
