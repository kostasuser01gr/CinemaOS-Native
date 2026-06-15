# Phase R: Real Tauri macOS Integration + Native Menu/Shortcut/Window Bridge

## Overview

Phase R upgrades the Phase Q browser-fallback native shell into a deeper real Tauri/macOS-native layer. It implements actual native affordances with clear capability state and graceful browser fallback when real APIs are unavailable.

## Native Audit Results

### Available (Tauri 2 runtime):

| Capability | Source | How |
|------------|--------|-----|
| `tauri_runtime` | tauri_runtime | Tauri 2 webview process active |
| `window_title_update` | @tauri-apps/api/window | `getCurrentWindow().setTitle()` via dynamic import |
| `window_state_read` | @tauri-apps/api/window | `innerSize()`, `outerPosition()`, `isMaximized()`, etc. |
| `window_state_write` | @tauri-apps/api/window | `setSize()`, `setPosition()` |
| `app_menu_bridge` | tauri::menu | Native macOS menu bar via `MenuBuilder` + `SubmenuBuilder` |
| `browser_shortcut_fallback` | browser_api | `window.addEventListener('keydown')` always active |
| `css_floating_panels` | react_css | CSS-positioned React floating panels (Phase Q) |
| `sqlite_native_persistence` | tauri_plugin_sql | sqlx migrations |
| `macos_safe_area_shell` | tauri_conf | `titleBarStyle:Overlay`, `hiddenTitle:true`, `macOSPrivateApi:true` |

### Not Available:

| Capability | Reason | Fallback |
|------------|--------|---------|
| `global_shortcut_plugin` | `tauri-plugin-global-shortcut` not in Cargo.toml | Browser keydown listener (already in Phase Q) |

## Architecture

### Migration `0016_tauri_native_bridge.sql`

Five tables:

| Table | Purpose |
|-------|---------|
| `tauri_native_capabilities` | Detected platform capabilities per project |
| `tauri_native_window_state` | Window geometry/focus state, upserted by window_key |
| `tauri_native_shortcut_registry` | Shortcut registrations; `native_registered`/`fallback_registered` flags |
| `tauri_native_menu_events` | Append-only log of native app menu interactions |
| `tauri_native_bridge_events` | General bridge audit log |

### Rust Commands (`src-tauri/src/commands/tauri_native_bridge.rs`)

| Command | Description |
|---------|-------------|
| `detect_tauri_native_capabilities` | Upserts 10 deterministic capability rows; returns them |
| `list_tauri_native_capabilities` | List capabilities for project |
| `save_tauri_window_state` | Upsert window geometry/state by project+window_key |
| `list_tauri_window_states` | List all window states for project |
| `register_tauri_shortcut` | Upsert shortcut; `native_registered=false` until plugin installed |
| `list_tauri_shortcuts` | List enabled shortcuts |
| `record_tauri_menu_event` | Append menu event (triggered by native macOS menu) |
| `export_tauri_native_bridge_report` | Aggregate report with `redacted: true` |

### Native App Menu (`src-tauri/src/main.rs`)

Added via `.setup()` closure using `tauri::menu`:

- **Workspace** submenu: Open Command Palette (⌘K), Save Layout, Recovery Panel
- **Window** submenu: Float Release Panel (⌘⌥F), Float RC Gate Panel (⌘⌥R)

Menu events are forwarded to the main webview window as `tauri://menu-event` with `{ menu_id }` payload, allowing the frontend to respond without polling.

### `src/native/tauriBridge.ts`

Safe wrappers with graceful browser fallback:

| Export | Behavior |
|--------|---------|
| `isTauriRuntime()` | Checks `window.__TAURI_INTERNALS__` |
| `setNativeWindowTitle(title)` | `setTitle()` in Tauri, `document.title` in browser |
| `getNativeWindowState()` | Returns size/pos/flags via `@tauri-apps/api/window`; `null` in browser |
| `registerNativeShortcutFallback(key, fn)` | Browser keydown listener; returns unsubscribe fn |
| `detectNativeBridgeCapabilities()` | Returns 10 rows from local logic (no Rust call needed) |
| `safeInvokeNativeBridge(cmd, args)` | try/catch around `@tauri-apps/api/core` invoke; `null` in browser |

All Tauri APIs use **dynamic import** so they don't hard-reference `@tauri-apps/api` in browser builds.

### `NativeBridgePanel` Component (9 new testids)

Always rendered at the bottom of `NativeWorkspaceShell`. Contains:

| testid | Element |
|--------|---------|
| `native-bridge-status` | Root panel wrapper |
| `native-runtime-badge` | "Tauri" (green) or "Browser" (blue) badge |
| `btn-detect-native-capabilities` | Calls `detectNativeCapabilities` → populates list |
| `btn-export-native-bridge-report` | Calls `exportNativeBridgeReport` |
| `native-capability-list` | `<ul>` of capability rows (populated after detect) |
| `native-window-state-list` | `<ul>` of saved window states |
| `native-shortcut-registry-list` | `<ul>` of registered shortcuts |
| `native-menu-event-log` | `<ul>` of recent menu events (from bridge report) |
| `native-bridge-msg` | Status message (last action result) |

### Window Title Sync

`useNativeWindowTitleSync()` hook in `NativeWorkspaceShell` calls `setNativeWindowTitle()` whenever `active` module or `project` changes. In Tauri, this updates the native macOS title bar. In browser, it updates `document.title`.

## Store Additions

### New slices:
- `tauriNativeCapabilities: TauriNativeCapability[]`
- `tauriNativeWindowStates: TauriNativeWindowState[]`
- `tauriNativeShortcuts: TauriNativeShortcut[]`
- `tauriNativeBridgeReport: TauriNativeBridgeReport | null`
- `tauriNativeBridgeMessage: string`
- `isTauriRuntimeDetected: boolean`

### New actions:
`detectNativeCapabilities`, `loadNativeWindowStates`, `saveNativeWindowState`, `registerNativeShortcut`, `loadNativeShortcuts`, `recordMenuEvent`, `exportNativeBridgeReport`, `setTauriNativeBridgeMessage`, `setIsTauriRuntimeDetected`

## E2E Tests (`tests/e2e/phase-r.spec.ts`)

30 tests numbered 299–328:

- **299–306**: Command mock tests — all 8 backend commands via mock invoke
- **307–314**: Store-level tests — all 9 actions with `waitForFunction` + `loadProject`
- **315–318**: `tauriBridge.ts` browser-mode behaviour — `isTauriRuntime()`, `setNativeWindowTitle`, `registerNativeShortcutFallback`, `detectNativeBridgeCapabilities`
- **319–328**: UI testid tests — all 9 Phase R testids present and visible; test 328 verifies clicking `btn-detect-native-capabilities` populates `native-capability-list`

## Smoke Script

```bash
npm run workflow-tauri-native-bridge:smoke
# or
bash scripts/workflow-tauri-native-bridge-smoke.sh --confirm
```

104 structural checks. Requires `--confirm` flag.

## Safety Boundaries

- No `tauri-plugin-global-shortcut` calls (plugin not installed — browser fallback used)
- All Tauri API imports are dynamic (`await import(...)`) — never crash in browser
- No window size bypasses
- No OS permission requests added
- `export_tauri_native_bridge_report` always returns `redacted: true`
- Phase A–Q guarantees unchanged

## Invariants

- Do not implement Veo generation.
- Do not implement image generation.
- Do not run paid generation actions automatically.
- Do not bypass capability gates.
- Do not introduce external editors.
- Do not auto-commit generated content.
- Do not fake native behavior with labels only — capability state and fallback behavior are exposed clearly.
