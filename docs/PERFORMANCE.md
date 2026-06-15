# CinemaOS Native — Performance Characteristics

## Bounds and caps

All list-rendering in CinemaOS Native is bounded at the store or render layer.
No list is ever unbounded.

| Layer | Location | Bound |
|-------|----------|-------|
| Store — event log | `store/index.ts:pushLog` | 200 entries (ring buffer) |
| Store — commit health checks | `store/index.ts` | 200 entries (ring buffer) |
| Store — diagnostics events | `store/index.ts:runDiagnostics` | 100 (from Rust LIMIT 100) |
| Rust — `run_runtime_diagnostics` | `commands/runtime_diagnostics.rs` | LIMIT 100 |
| Rust — `list_tauri_native_capabilities` | `commands/tauri_native_bridge.rs` | LIMIT 50 |
| Rust — `list_tauri_window_states` | `commands/tauri_native_bridge.rs` | LIMIT 50 |
| Rust — `list_tauri_shortcuts` | `commands/tauri_native_bridge.rs` | LIMIT 50 |
| Rust — `record_tauri_menu_event` | `commands/tauri_native_bridge.rs` | LIMIT 50 |
| UI — capability list render | `NativeWorkspaceShell.tsx` | `.slice(0, 6)` |
| UI — window state render | `NativeWorkspaceShell.tsx` | `.slice(0, 4)` |
| UI — shortcut registry render | `NativeWorkspaceShell.tsx` | `.slice(0, 4)` |
| UI — menu event log render | `NativeWorkspaceShell.tsx` | `.slice(-4)` |
| UI — diagnostics event render | `NativeWorkspaceShell.tsx` | `.slice(0, 6)` |

## Performance targets

| Operation | Target |
|-----------|--------|
| Store hydration (on project load) | < 500 ms |
| Vite build (cold) | < 30 s |
| TypeScript typecheck (`tsc --noEmit`) | < 10 s |
| Cargo check | < 30 s |
| Individual Playwright test | < 10 s |
| Full E2E suite (fast mode) | < 3 min |

## Known expensive operations

- **`npm run tauri build`**: Full Tauri + Vite build. ~2–5 min on M-series Mac. Only run
  with `--build-native`.
- **`cargo build --release`**: Not triggered by `npm run build`. Only in Tauri release build.
- **Playwright `--full` mode**: Runs all 358+ tests + Playwright. ~90 s with warm dev server.

## Pagination strategy

CinemaOS Native does not implement server-side pagination. All data is local SQLite; large
result sets are mitigated by:

1. **Rust-layer LIMIT**: every list command caps rows at 50–100.
2. **Store ring buffer**: event logs cap at 200 in memory; older entries are discarded.
3. **UI render slice**: panels display at most 4–6 items; the full list is in state for export.

If a project accumulates more than LIMIT rows in any table, the most-recent rows are served
(via `ORDER BY id DESC LIMIT N`). Historical data is always exportable via report commands.

## Stress-test coverage

`tests/e2e/phase-w.spec.ts` (tests 359–378) exercises:

- Inserting 50 diagnostics events and verifying the UI renders at most 6.
- Running `runDiagnostics` 20 consecutive times and verifying the store stays bounded.
- Verifying mock backend clear+run cycle is idempotent under repeated calls.
- Confirming the full test suite completes without memory-related timeouts.

## Bundle size target

| Artifact | Target |
|----------|--------|
| `dist/` Vite bundle | < 5 MB |
| DMG (release) | < 50 MB |

Monitored by `qa-all.sh` step 3 (file size scan: no source artifact > 10 MB) and step 6
(Vite build reports bundle size).
