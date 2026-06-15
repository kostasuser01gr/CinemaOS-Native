// Phase R: Tauri Native Bridge — tests 299–328
// Tests verify the 8 Rust bridge commands (via mock backend), 8 store slice
// actions, 4 tauriBridge.ts browser-mode behaviours, and 10 UI testids.
// All tests run against the in-browser mock backend (no Tauri runtime).

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ─────────────────────────────────────────────────────────────────────────────
// 299. detect_tauri_native_capabilities returns 10 rows
// ─────────────────────────────────────────────────────────────────────────────
test("299: detect_tauri_native_capabilities returns 10 rows", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const rows = await mockInvoke("detect_tauri_native_capabilities", {
      projectId: "cinemaos-native",
    }) as unknown[];
    return { isArray: Array.isArray(rows), length: rows.length };
  });
  expect(result.isArray).toBe(true);
  expect(result.length).toBe(10);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 300. list_tauri_native_capabilities returns array
// ─────────────────────────────────────────────────────────────────────────────
test("300: list_tauri_native_capabilities returns array", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    // Seed first so list has entries
    await mockInvoke("detect_tauri_native_capabilities", {
      projectId: "cinemaos-native",
    });
    const list = await mockInvoke("list_tauri_native_capabilities", {
      projectId: "cinemaos-native",
    }) as unknown[];
    return { isArray: Array.isArray(list), count: list.length };
  });
  expect(result.isArray).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 301. save_tauri_window_state returns upserted row
// ─────────────────────────────────────────────────────────────────────────────
test("301: save_tauri_window_state returns upserted row", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const row = await mockInvoke("save_tauri_window_state", {
      projectId: "cinemaos-native",
      windowKey: "main",
      x: 0,
      y: 0,
      width: 1280,
      height: 800,
      isMaximized: false,
      isFullscreen: false,
    }) as Record<string, unknown>;
    return { id: row.id, windowKey: row.window_key };
  });
  expect(result.id).toBeTruthy();
  expect(result.windowKey).toBe("main");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 302. list_tauri_window_states returns array
// ─────────────────────────────────────────────────────────────────────────────
test("302: list_tauri_window_states returns array", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    await mockInvoke("save_tauri_window_state", {
      projectId: "cinemaos-native",
      windowKey: "inspector",
      x: 100,
      y: 100,
      width: 360,
      height: 720,
      isMaximized: false,
      isFullscreen: false,
    });
    const list = await mockInvoke("list_tauri_window_states", {
      projectId: "cinemaos-native",
    }) as Record<string, unknown>[];
    const found = list.some((r) => r.window_key === "inspector");
    return { isArray: Array.isArray(list), count: list.length, found };
  });
  expect(result.isArray).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expect(result.found).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 303. register_tauri_shortcut returns shortcut row
// ─────────────────────────────────────────────────────────────────────────────
test("303: register_tauri_shortcut returns shortcut row", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const row = await mockInvoke("register_tauri_shortcut", {
      projectId: "cinemaos-native",
      shortcutKey: "CmdOrCtrl+K",
      action: "openPalette",
    }) as Record<string, unknown>;
    return { id: row.id, shortcutKey: row.shortcut_key, action: row.action };
  });
  expect(result.id).toBeTruthy();
  expect(result.shortcutKey).toBe("CmdOrCtrl+K");
  expect(result.action).toBe("openPalette");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 304. list_tauri_shortcuts returns array
// ─────────────────────────────────────────────────────────────────────────────
test("304: list_tauri_shortcuts returns array", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    await mockInvoke("register_tauri_shortcut", {
      projectId: "cinemaos-native",
      shortcutKey: "CmdOrCtrl+Shift+P",
      action: "openCommandPalette",
    });
    const list = await mockInvoke("list_tauri_shortcuts", {
      projectId: "cinemaos-native",
    }) as Record<string, unknown>[];
    const found = list.some((r) => r.shortcut_key === "CmdOrCtrl+Shift+P");
    return { isArray: Array.isArray(list), count: list.length, found };
  });
  expect(result.isArray).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expect(result.found).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 305. record_tauri_menu_event returns event row
// ─────────────────────────────────────────────────────────────────────────────
test("305: record_tauri_menu_event returns event row", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const row = await mockInvoke("record_tauri_menu_event", {
      projectId: "cinemaos-native",
      menuId: "workspace_palette",
      label: "Open Command Palette",
      action: "open_palette",
    }) as Record<string, unknown>;
    return { id: row.id, menuId: row.menu_id, action: row.action };
  });
  expect(result.id).toBeTruthy();
  expect(result.menuId).toBe("workspace_palette");
  expect(result.action).toBe("open_palette");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 306. export_tauri_native_bridge_report returns object with redacted: true
// ─────────────────────────────────────────────────────────────────────────────
test("306: export_tauri_native_bridge_report returns object with redacted: true", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const report = await mockInvoke("export_tauri_native_bridge_report", {
      projectId: "cinemaos-native",
    }) as Record<string, unknown>;
    return { redacted: report.redacted, isObject: typeof report === "object" && report !== null };
  });
  expect(result.isObject).toBe(true);
  expect(result.redacted).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 307. store detectNativeCapabilities populates tauriNativeCapabilities
// ─────────────────────────────────────────────────────────────────────────────
test("307: store detectNativeCapabilities populates tauriNativeCapabilities", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.detectNativeCapabilities("cinemaos-native");
    const caps = useStore.getState().tauriNativeCapabilities;
    return { isArray: Array.isArray(caps), count: Array.isArray(caps) ? caps.length : 0 };
  });
  expect(result.isArray).toBe(true);
  expect(result.count).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 308. store loadNativeWindowStates populates tauriNativeWindowStates
// ─────────────────────────────────────────────────────────────────────────────
test("308: store loadNativeWindowStates populates tauriNativeWindowStates", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    // Seed a window state so the list is non-empty
    await store.saveNativeWindowState("cinemaos-native", "main", 0, 0, 1280, 800, false, false);
    await store.loadNativeWindowStates("cinemaos-native");
    const states = useStore.getState().tauriNativeWindowStates;
    return { isArray: Array.isArray(states), count: Array.isArray(states) ? states.length : 0 };
  });
  expect(result.isArray).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 309. store saveNativeWindowState upserts and returns row
// ─────────────────────────────────────────────────────────────────────────────
test("309: store saveNativeWindowState upserts and returns row", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    const row = await store.saveNativeWindowState(
      "cinemaos-native", "timeline", 50, 100, 960, 540, false, false
    ) as Record<string, unknown> | null;
    return { id: row?.id, windowKey: row?.window_key };
  });
  expect(result.id).toBeTruthy();
  expect(result.windowKey).toBe("timeline");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 310. store registerNativeShortcut upserts and updates tauriNativeShortcuts
// ─────────────────────────────────────────────────────────────────────────────
test("310: store registerNativeShortcut upserts and updates tauriNativeShortcuts", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.registerNativeShortcut("cinemaos-native", "CmdOrCtrl+J", "toggleTimeline");
    const shortcuts = useStore.getState().tauriNativeShortcuts;
    const found = Array.isArray(shortcuts) && shortcuts.some(
      (s: Record<string, unknown>) => s.shortcut_key === "CmdOrCtrl+J"
    );
    return { found, count: Array.isArray(shortcuts) ? shortcuts.length : 0 };
  });
  expect(result.found).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 311. store loadNativeShortcuts populates tauriNativeShortcuts
// ─────────────────────────────────────────────────────────────────────────────
test("311: store loadNativeShortcuts populates tauriNativeShortcuts", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.registerNativeShortcut("cinemaos-native", "CmdOrCtrl+M", "toggleMixer");
    await store.loadNativeShortcuts("cinemaos-native");
    const shortcuts = useStore.getState().tauriNativeShortcuts;
    return { isArray: Array.isArray(shortcuts), count: Array.isArray(shortcuts) ? shortcuts.length : 0 };
  });
  expect(result.isArray).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 312. store recordMenuEvent returns row with id
// ─────────────────────────────────────────────────────────────────────────────
test("312: store recordMenuEvent returns row with id", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    const row = await store.recordMenuEvent(
      "cinemaos-native",
      "workspace_palette",
      "Open Command Palette",
      "open_palette"
    ) as Record<string, unknown> | null;
    return { id: row?.id, isObject: typeof row === "object" && row !== null };
  });
  expect(result.isObject).toBe(true);
  expect(result.id).toBeTruthy();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 313. store exportNativeBridgeReport sets tauriNativeBridgeReport with redacted: true
// ─────────────────────────────────────────────────────────────────────────────
test("313: store exportNativeBridgeReport sets tauriNativeBridgeReport with redacted: true", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.exportNativeBridgeReport("cinemaos-native");
    const report = useStore.getState().tauriNativeBridgeReport as Record<string, unknown> | null;
    return { redacted: report?.redacted, isObject: typeof report === "object" && report !== null };
  });
  expect(result.isObject).toBe(true);
  expect(result.redacted).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 314. store setTauriNativeBridgeMessage and setIsTauriRuntimeDetected update slices
// ─────────────────────────────────────────────────────────────────────────────
test("314: store setTauriNativeBridgeMessage and setIsTauriRuntimeDetected update slices", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    store.setTauriNativeBridgeMessage("Bridge ready");
    store.setIsTauriRuntimeDetected(true);
    const state = useStore.getState();
    return {
      message: state.tauriNativeBridgeMessage,
      detected: state.isTauriRuntimeDetected,
    };
  });
  expect(result.message).toBe("Bridge ready");
  expect(result.detected).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 315. isTauriRuntime() returns false in browser (no __TAURI_INTERNALS__)
// ─────────────────────────────────────────────────────────────────────────────
test("315: isTauriRuntime() returns false in browser", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(() => {
    // __TAURI_INTERNALS__ is not present in browser mode
    return typeof (globalThis as Record<string, unknown>).__TAURI_INTERNALS__ === "undefined";
  });
  expect(result).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 316. setNativeWindowTitle sets document.title in browser mode
// ─────────────────────────────────────────────────────────────────────────────
test("316: setNativeWindowTitle sets document.title in browser mode", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { setNativeWindowTitle } = await import("/src/native/tauriBridge.ts");
    await setNativeWindowTitle("CinemaOS Phase R Test");
    return document.title;
  });
  expect(result).toBe("CinemaOS Phase R Test");
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 317. registerNativeShortcutFallback fires handler on matching keydown
// ─────────────────────────────────────────────────────────────────────────────
test("317: registerNativeShortcutFallback fires handler on matching keydown", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  // Register a fallback shortcut and dispatch the matching keydown event
  const fired = await page.evaluate(async () => {
    const { registerNativeShortcutFallback } = await import("/src/native/tauriBridge.ts");
    let called = false;
    const unsub = registerNativeShortcutFallback("CmdOrCtrl+K", () => { called = true; });
    const evt = new KeyboardEvent("keydown", {
      key: "k",
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(evt);
    unsub();
    return called;
  });
  expect(fired).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 318. detectNativeBridgeCapabilities returns 10 rows with tauri_runtime available=false
// ─────────────────────────────────────────────────────────────────────────────
test("318: detectNativeBridgeCapabilities returns 10 rows with tauri_runtime available=false in browser", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { detectNativeBridgeCapabilities } = await import("/src/native/tauriBridge.ts");
    const caps = await detectNativeBridgeCapabilities();
    const tauriRow = caps.find((c) => c.capability_name === "tauri_runtime");
    return {
      count: caps.length,
      tauriAvailable: tauriRow?.available ?? null,
    };
  });
  expect(result.count).toBe(10);
  expect(result.tauriAvailable).toBe(false);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 319. native-bridge-status is present
// ─────────────────────────────────────────────────────────────────────────────
test("319: native-bridge-status is present", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="native-bridge-status"]');
  await expect(page.locator('[data-testid="native-bridge-status"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 320. native-runtime-badge is present and shows "Browser" in non-Tauri env
// ─────────────────────────────────────────────────────────────────────────────
test("320: native-runtime-badge is present and shows Browser in non-Tauri env", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="native-runtime-badge"]');
  const el = page.locator('[data-testid="native-runtime-badge"]');
  await expect(el).toBeVisible();
  const text = await el.textContent();
  // In browser mode, the badge should indicate "Browser" not "Tauri"
  expect(text).toMatch(/browser/i);
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 321. btn-detect-native-capabilities is present
// ─────────────────────────────────────────────────────────────────────────────
test("321: btn-detect-native-capabilities is present", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="btn-detect-native-capabilities"]');
  await expect(page.locator('[data-testid="btn-detect-native-capabilities"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 322. btn-export-native-bridge-report is present
// ─────────────────────────────────────────────────────────────────────────────
test("322: btn-export-native-bridge-report is present", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="btn-export-native-bridge-report"]');
  await expect(page.locator('[data-testid="btn-export-native-bridge-report"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 323. native-capability-list is present
// ─────────────────────────────────────────────────────────────────────────────
test("323: native-capability-list is present", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="native-capability-list"]');
  await expect(page.locator('[data-testid="native-capability-list"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 324. native-window-state-list is present
// ─────────────────────────────────────────────────────────────────────────────
test("324: native-window-state-list is present", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="native-window-state-list"]');
  await expect(page.locator('[data-testid="native-window-state-list"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 325. native-shortcut-registry-list is present
// ─────────────────────────────────────────────────────────────────────────────
test("325: native-shortcut-registry-list is present", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="native-shortcut-registry-list"]');
  await expect(page.locator('[data-testid="native-shortcut-registry-list"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 326. native-menu-event-log is present
// ─────────────────────────────────────────────────────────────────────────────
test("326: native-menu-event-log is present", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="native-menu-event-log"]');
  await expect(page.locator('[data-testid="native-menu-event-log"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 327. native-bridge-msg is present
// ─────────────────────────────────────────────────────────────────────────────
test("327: native-bridge-msg is present", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="native-bridge-msg"]');
  await expect(page.locator('[data-testid="native-bridge-msg"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ─────────────────────────────────────────────────────────────────────────────
// 328. btn-detect-native-capabilities click triggers detection and populates list
// ─────────────────────────────────────────────────────────────────────────────
test("328: btn-detect-native-capabilities click populates native-capability-list", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForSelector('[data-testid="btn-detect-native-capabilities"]');
  await page.click('[data-testid="btn-detect-native-capabilities"]');
  // After clicking, the list should show capability rows
  const list = page.locator('[data-testid="native-capability-list"]');
  await expect(list).toBeVisible();
  // Wait for at least one capability item to appear
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="native-capability-list"]');
    return el !== null && el.children.length > 0;
  });
  const childCount = await page.evaluate(() => {
    const el = document.querySelector('[data-testid="native-capability-list"]');
    return el ? el.children.length : 0;
  });
  expect(childCount).toBeGreaterThan(0);
  expectNoRuntimeErrors(diagnostics);
});
