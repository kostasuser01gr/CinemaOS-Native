// src/native/tauriBridge.ts — Phase R: Safe Tauri/macOS native bridge.
//
// All exports have graceful browser fallbacks — they never throw in non-Tauri
// environments. Tauri APIs are loaded via dynamic import so bundlers don't
// hard-reference @tauri-apps/api in browser-only builds.

export interface NativeBridgeCapabilityRow {
  capability_name: string;
  available: boolean;
  source: string;
  notes: string;
}

export interface NativeWindowStateSnapshot {
  x: number;
  y: number;
  width: number;
  height: number;
  isMaximized: boolean;
  isFullscreen: boolean;
  isFocused: boolean;
}

/** Returns true when running inside a Tauri 2 webview. */
export function isTauriRuntime(): boolean {
  return typeof (globalThis as Record<string, unknown>).__TAURI_INTERNALS__ !== 'undefined';
}

/**
 * Sets the native macOS window title.
 * Falls back to document.title in browser mode.
 */
export async function setNativeWindowTitle(title: string): Promise<void> {
  document.title = title;
  if (!isTauriRuntime()) return;
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    await getCurrentWindow().setTitle(title);
  } catch {
    // already set document.title above
  }
}

/**
 * Reads the current native window geometry and focus state.
 * Returns null in browser mode or on any error.
 */
export async function getNativeWindowState(): Promise<NativeWindowStateSnapshot | null> {
  if (!isTauriRuntime()) return null;
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window');
    const win = getCurrentWindow();
    const [size, pos, isMax, isFull, isFocused] = await Promise.all([
      win.innerSize(),
      win.outerPosition(),
      win.isMaximized(),
      win.isFullscreen(),
      win.isFocused(),
    ]);
    return {
      x: pos.x,
      y: pos.y,
      width: size.width,
      height: size.height,
      isMaximized: isMax,
      isFullscreen: isFull,
      isFocused,
    };
  } catch {
    return null;
  }
}

/**
 * Registers a keyboard shortcut via browser keydown (fallback when
 * tauri-plugin-global-shortcut is unavailable).
 * Returns an unsubscribe function.
 *
 * Key format: "CmdOrCtrl+K", "CmdOrCtrl+Option+F", "Escape", etc.
 */
export function registerNativeShortcutFallback(
  key: string,
  handler: () => void,
): () => void {
  const parts = key.toLowerCase().split('+').map(p => p.trim());
  const needsMeta = parts.includes('cmdorctrl') || parts.includes('meta') || parts.includes('ctrl');
  const needsAlt  = parts.includes('alt') || parts.includes('option');
  const needsShift = parts.includes('shift');
  const filtered = parts.filter(
    p => !['cmdorctrl', 'meta', 'ctrl', 'alt', 'option', 'shift'].includes(p),
  );
  const mainKey = filtered[filtered.length - 1] ?? '';

  const listener = (e: KeyboardEvent) => {
    if (needsMeta  && !(e.ctrlKey || e.metaKey)) return;
    if (needsAlt   && !e.altKey)   return;
    if (needsShift && !e.shiftKey) return;
    if (e.key.toLowerCase() !== mainKey) return;
    e.preventDefault();
    handler();
  };

  window.addEventListener('keydown', listener);
  return () => window.removeEventListener('keydown', listener);
}

/**
 * Detects and returns the 10 platform capability rows.
 * In browser mode, returns a best-effort set with tauri_runtime=false.
 * The full authoritative list comes from the Rust detect_tauri_native_capabilities
 * command (stored in SQLite); this is a lightweight client-side snapshot.
 */
export async function detectNativeBridgeCapabilities(): Promise<NativeBridgeCapabilityRow[]> {
  const isNative = isTauriRuntime();
  return [
    { capability_name: 'tauri_runtime',          available: isNative, source: isNative ? 'tauri_runtime' : 'browser', notes: isNative ? 'Tauri 2 runtime active' : 'Running in browser — Tauri APIs unavailable' },
    { capability_name: 'window_title_update',     available: isNative, source: 'tauri_api',  notes: 'setTitle via @tauri-apps/api/window' },
    { capability_name: 'window_state_read',       available: isNative, source: 'tauri_api',  notes: 'innerSize/outerPosition via @tauri-apps/api/window' },
    { capability_name: 'window_state_write',      available: isNative, source: 'tauri_api',  notes: 'setSize/setPosition via @tauri-apps/api/window' },
    { capability_name: 'app_menu_bridge',         available: isNative, source: 'tauri_menu', notes: 'tauri::menu native macOS menu bar' },
    { capability_name: 'global_shortcut_plugin',  available: false,    source: 'plugin_not_installed', notes: 'tauri-plugin-global-shortcut not in Cargo.toml; browser fallback active' },
    { capability_name: 'browser_shortcut_fallback', available: true,   source: 'browser_api', notes: 'window.addEventListener keydown fallback always active' },
    { capability_name: 'css_floating_panels',     available: true,     source: 'react_css',  notes: 'CSS-positioned React floating panels (Phase Q)' },
    { capability_name: 'sqlite_native_persistence', available: isNative, source: 'tauri_plugin_sql', notes: 'tauri-plugin-sql with sqlx migrations' },
    { capability_name: 'macos_safe_area_shell',   available: isNative, source: 'tauri_conf',  notes: 'titleBarStyle:Overlay, hiddenTitle:true, macOSPrivateApi:true' },
  ];
}

/**
 * Safely invokes any Tauri native bridge command, returning null on error.
 * In browser mode the invoker goes through the mock backend via the store's
 * configured invoke function — this wrapper is for direct use outside the store.
 */
export async function safeInvokeNativeBridge<T = unknown>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T | null> {
  if (!isTauriRuntime()) return null;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    return await invoke<T>(command, args ?? {});
  } catch {
    return null;
  }
}
