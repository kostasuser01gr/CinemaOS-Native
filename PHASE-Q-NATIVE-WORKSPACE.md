# Phase Q: Native macOS Workspace Layer

## Overview

Phase Q adds a Native macOS Workspace Layer to CinemaOS Native. It provides:

- **Adaptive Floating Window System** — CSS-positioned draggable panels (not Tauri WebviewWindows) that overlay the existing UI with summarized module views
- **Native Toolbar** — a 36px strip for layout save/load, workspace palette, and floating panel triggers
- **Workspace Command Palette** — ⌘K overlay for workspace-level commands (open panels, save layout)
- **Layout Persistence** — SQLite-backed save/load of workspace configurations per project
- **Recovery Points** — snapshot and restore floating window state
- **Keyboard Shortcuts** — ⌘K (palette), ⌘⌥F (float release), ⌘⌥R (recovery), Esc (close)
- **Window State Inspector** — debug overlay showing floating panel positions and state

## Invariants

- No Veo generation.
- No image generation.
- No paid generation actions run automatically.
- No capability gate bypass.
- No external editors.
- No auto-commit of generated content.
- Phase L/M/N/O/P guarantees not weakened.
- Existing tabs, tests, migrations, commands, mocks, and docs not removed.
- Current UI not replaced with a generic browser dashboard.
- Floating panels are CSS-positioned React components — NOT actual Tauri WebviewWindows. This provides a graceful browser fallback while enabling native integration in future phases.

## Architecture

### Migration `0015_native_workspace.sql`

Five tables:

| Table | Purpose |
|-------|---------|
| `native_workspace_layouts` | Named layout configurations (layout_json blob) |
| `native_workspace_windows` | Window position/size/mode per layout |
| `native_workspace_shortcuts` | Registered keyboard shortcuts per project |
| `native_workspace_events` | Audit log (recovery point created/restored, etc.) |
| `native_workspace_recovery_points` | Snapshots of window state for one-click restore |

### Rust Commands (`src-tauri/src/commands/native_workspace.rs`)

| Command | Confirm | Description |
|---------|---------|-------------|
| `save_native_workspace_layout` | No | Upsert layout by `project_id + name` |
| `list_native_workspace_layouts` | No | List layouts for project, default first |
| `load_native_workspace_layout` | No | Fetch layout by id |
| `save_native_workspace_window` | No | Upsert window state by `project_id + window_key` |
| `list_native_workspace_windows` | No | List windows, optional layout filter |
| `create_native_workspace_recovery_point` | No | Snapshot windows → recovery point |
| `restore_native_workspace_recovery_point` | **Yes** | Restore windows from snapshot |
| `register_native_workspace_shortcut` | No | Upsert shortcut by `project_id + shortcut_key` |
| `list_native_workspace_shortcuts` | No | List enabled shortcuts |
| `export_native_workspace_report` | No | Aggregate layouts/windows/shortcuts/events into report |

### Frontend Components (`src/components/NativeWorkspaceShell.tsx`)

- `NativeWorkspaceShell` — root wrapper (wraps `<App />`)
- `NativeToolbar` — 36px top strip (z-index 300)
- `FloatingWindowHost` — fixed-position container for floating panels (z-index 200)
- `FloatingPanelCard` — draggable panel with minimize/pin/close controls
- `WorkspaceCommandPalette` — modal palette overlay (z-index 500)
- `WorkspaceRecoveryPanel` — recovery point controls (z-index 400)
- `NativeShortcutOverlay` — shown when ≥1 floating panel is open (z-index 150)
- `WorkspaceSwitcher` — layout picker
- `WindowStateInspector` — debug overlay

### Store (`src/store/index.ts`)

State slices added:
- `workspaceLayouts: NativeWorkspaceLayout[]`
- `workspaceWindows: NativeWorkspaceWindow[]`
- `workspaceShortcuts: NativeWorkspaceShortcut[]`
- `workspaceRecoveryPoint: NativeWorkspaceRecoveryPoint | null`
- `workspaceReport: NativeWorkspaceReport | null`
- `floatingPanels: FloatingPanel[]` (local, not persisted to DB)
- `workspacePaletteOpen: boolean`
- `recoveryPanelOpen: boolean`

Actions added (16 total):
`saveWorkspaceLayout`, `loadWorkspaceLayouts`, `loadWorkspaceLayout`, `saveWorkspaceWindow`, `loadWorkspaceWindows`, `createWorkspaceRecoveryPoint`, `restoreWorkspaceRecoveryPoint`, `registerShortcut`, `loadWorkspaceShortcuts`, `exportWorkspaceReport`, `openFloatingPanel`, `closeFloatingPanel`, `minimizeFloatingPanel`, `pinFloatingPanel`, `moveFloatingPanel`, `bringPanelToFront`, `setWorkspacePalette`, `setRecoveryPanel`

## Required testids (18)

| testid | Element |
|--------|---------|
| `native-workspace-shell` | Root wrapper div |
| `native-toolbar` | Toolbar strip |
| `btn-workspace-palette` | Open command palette |
| `btn-save-layout` | Save current layout |
| `btn-load-layout` | Load layout (opens switcher) |
| `btn-recovery-panel` | Open recovery panel |
| `workspace-command-palette` | Palette overlay |
| `workspace-switcher` | Layout switcher panel |
| `native-shortcut-overlay` | Shortcut hint bar |
| `workspace-recovery-panel` | Recovery controls |
| `window-state-inspector` | Debug inspector |
| `floating-window-host` | Floating panel host |
| `btn-open-float-release` | Open release floating panel |
| `btn-open-float-rc` | Open RC gate floating panel |
| `float-panel` | Floating panel card |
| `float-panel-minimize` | Minimize button on panel |
| `float-panel-pin` | Pin button on panel |
| `float-panel-close` | Close button on panel |

## E2E Tests (`tests/e2e/phase-q.spec.ts`)

35 tests numbered 264–298:

- **264–273**: Command-level mock tests for all 10 backend commands
- **274–283**: Store-level tests with `waitForFunction` race fix + `loadProject`
- **284–288**: Floating panel local state (close, minimize, pin, move, bringToFront)
- **289–298**: UI/testid verification tests

## Smoke Script

```bash
npm run workflow-native-workspace:smoke
# or
bash scripts/workflow-native-workspace-smoke.sh --confirm
```

Runs 80+ structural checks. Requires `--confirm` flag.

## Native Shell Audit

### What is native now
- Tauri 2 desktop app (macOS arm64 target)
- SQLite via sqlx migrations for workspace persistence
- Keyboard shortcuts via `window.addEventListener('keydown')` (browser-side, always available)

### What requires future Tauri API integration
- **Window title updates**: `@tauri-apps/api/window` → `getCurrentWindow().setTitle(...)` — not yet wired
- **Global shortcuts**: `@tauri-apps/plugin-global-shortcut` — not yet used (browser-side fallback works for now)
- **Multi-window panels**: Current panels are CSS-positioned; actual Tauri multi-window would use `WebviewWindow` API
- **Traffic-light positioning**: NSWindow `setTitlebarAppearsTransparent` — not yet configured via `tauri.conf.json`

### Safety boundaries
- All floating panels are React components with CSS positioning (no Tauri window spawn)
- No window size limits bypass
- No OS-level permission requests added
- Recovery point restore requires `confirm=true`
