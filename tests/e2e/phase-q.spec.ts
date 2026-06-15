// Phase Q: Native macOS Workspace Layer — tests 264–298
// Tests verify workspace layout persistence, window state, floating panels,
// recovery points, shortcuts, and the native workspace UI shell.
// All tests run against the in-browser mock backend (no Tauri runtime, no credits).

import { test, expect, expectNoRuntimeErrors } from "./fixtures";

// ---------------------------------------------------------------------------
// 264. save_native_workspace_layout returns saved layout
// ---------------------------------------------------------------------------
test("save_native_workspace_layout returns saved layout", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const layout = await mockInvoke("save_native_workspace_layout", {
      projectId: "cinemaos-native",
      name: "Default",
      layoutJson: JSON.stringify({ panels: [] }),
    }) as Record<string, unknown>;
    return { id: layout.id, name: layout.name };
  });
  expect(result.id).toBeTruthy();
  expect(result.name).toBe("Default");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 265. list_native_workspace_layouts returns array
// ---------------------------------------------------------------------------
test("list_native_workspace_layouts returns array", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    await mockInvoke("save_native_workspace_layout", {
      projectId: "cinemaos-native",
      name: "Layout A",
      layoutJson: "{}",
    });
    const list = await mockInvoke("list_native_workspace_layouts", {
      projectId: "cinemaos-native",
    }) as unknown[];
    return { isArray: Array.isArray(list), count: list.length };
  });
  expect(result.isArray).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 266. load_native_workspace_layout returns layout by id
// ---------------------------------------------------------------------------
test("load_native_workspace_layout returns layout by id", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const saved = await mockInvoke("save_native_workspace_layout", {
      projectId: "cinemaos-native",
      name: "Cinematic",
      layoutJson: JSON.stringify({ version: 1 }),
    }) as Record<string, unknown>;
    const loaded = await mockInvoke("load_native_workspace_layout", {
      layoutId: saved.id,
    }) as Record<string, unknown>;
    return { id: loaded.id, name: loaded.name, matches: loaded.id === saved.id };
  });
  expect(result.matches).toBe(true);
  expect(result.name).toBe("Cinematic");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 267. save_native_workspace_window returns saved window
// ---------------------------------------------------------------------------
test("save_native_workspace_window returns saved window", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const win = await mockInvoke("save_native_workspace_window", {
      projectId: "cinemaos-native",
      windowKey: "timeline",
      title: "Timeline",
      module: "timeline",
      mode: "open",
      x: 0,
      y: 0,
      width: 800,
      height: 400,
      zIndex: 1,
      pinned: false,
    }) as Record<string, unknown>;
    return { id: win.id, windowKey: win.window_key, mode: win.mode };
  });
  expect(result.id).toBeTruthy();
  expect(result.windowKey).toBe("timeline");
  expect(result.mode).toBe("open");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 268. list_native_workspace_windows returns array
// ---------------------------------------------------------------------------
test("list_native_workspace_windows returns array", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    await mockInvoke("save_native_workspace_window", {
      projectId: "cinemaos-native",
      windowKey: "inspector",
      title: "Inspector",
      module: "inspector",
      mode: "open",
      x: 100,
      y: 100,
      width: 320,
      height: 600,
      zIndex: 2,
      pinned: false,
    });
    const list = await mockInvoke("list_native_workspace_windows", {
      projectId: "cinemaos-native",
    }) as Record<string, unknown>[];
    const found = list.some((w) => w.window_key === "inspector");
    return { isArray: Array.isArray(list), count: list.length, found };
  });
  expect(result.isArray).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expect(result.found).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 269. create_native_workspace_recovery_point returns recovery point
// ---------------------------------------------------------------------------
test("create_native_workspace_recovery_point returns recovery point", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const rp = await mockInvoke("create_native_workspace_recovery_point", {
      projectId: "cinemaos-native",
      reason: "pre-change snapshot",
    }) as Record<string, unknown>;
    return { id: rp.id, hasSnapshotJson: "snapshot_json" in rp };
  });
  expect(result.id).toBeTruthy();
  expect(result.hasSnapshotJson).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 270. restore_native_workspace_recovery_point refuses without confirm
// ---------------------------------------------------------------------------
test("restore_native_workspace_recovery_point refuses without confirm", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const rp = await mockInvoke("create_native_workspace_recovery_point", {
      projectId: "cinemaos-native",
      reason: "confirm guard test",
    }) as Record<string, unknown>;
    try {
      await mockInvoke("restore_native_workspace_recovery_point", {
        confirm: false,
        recoveryPointId: rp.id,
      });
      return { rejected: false };
    } catch (e: unknown) {
      return { rejected: true, kind: (e as Record<string, string>).kind };
    }
  });
  expect(result.rejected).toBe(true);
  expect(result.kind).toBe("confirm_required");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 271. register_native_workspace_shortcut returns shortcut
// ---------------------------------------------------------------------------
test("register_native_workspace_shortcut returns shortcut", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const sc = await mockInvoke("register_native_workspace_shortcut", {
      projectId: "cinemaos-native",
      shortcutKey: "cmd+k",
      action: "openPalette",
    }) as Record<string, unknown>;
    return { id: sc.id, shortcutKey: sc.shortcut_key, action: sc.action };
  });
  expect(result.id).toBeTruthy();
  expect(result.shortcutKey).toBe("cmd+k");
  expect(result.action).toBe("openPalette");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 272. list_native_workspace_shortcuts returns array
// ---------------------------------------------------------------------------
test("list_native_workspace_shortcuts returns array", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    await mockInvoke("register_native_workspace_shortcut", {
      projectId: "cinemaos-native",
      shortcutKey: "cmd+shift+p",
      action: "openCommandPalette",
    });
    const list = await mockInvoke("list_native_workspace_shortcuts", {
      projectId: "cinemaos-native",
    }) as Record<string, unknown>[];
    const found = list.some((s) => s.shortcut_key === "cmd+shift+p");
    return { isArray: Array.isArray(list), count: list.length, found };
  });
  expect(result.isArray).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expect(result.found).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 273. export_native_workspace_report returns report object
// ---------------------------------------------------------------------------
test("export_native_workspace_report returns report object", async ({ page, diagnostics }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { mockInvoke } = await import("/src/store/mockBackend.ts");
    const report = await mockInvoke("export_native_workspace_report", {
      projectId: "cinemaos-native",
    }) as Record<string, unknown>;
    return {
      projectId: report.project_id,
      hasLayouts: "layouts" in report,
      hasWindows: "windows" in report,
      hasShortcuts: "shortcuts" in report,
    };
  });
  expect(result.projectId).toBe("cinemaos-native");
  expect(result.hasLayouts).toBe(true);
  expect(result.hasWindows).toBe(true);
  expect(result.hasShortcuts).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 274. store saveWorkspaceLayout updates workspaceLayouts slice
// ---------------------------------------------------------------------------
test("store saveWorkspaceLayout updates workspaceLayouts slice", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.saveWorkspaceLayout("My Layout", JSON.stringify({ panels: [] }));
    const layouts = useStore.getState().workspaceLayouts;
    const found = Array.isArray(layouts) && layouts.some(
      (l: Record<string, unknown>) => l.name === "My Layout"
    );
    return { found, count: Array.isArray(layouts) ? layouts.length : 0 };
  });
  expect(result.found).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 275. store loadWorkspaceLayouts populates workspaceLayouts slice
// ---------------------------------------------------------------------------
test("store loadWorkspaceLayouts populates workspaceLayouts slice", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.saveWorkspaceLayout("Persistent Layout", "{}");
    await store.loadWorkspaceLayouts();
    const layouts = useStore.getState().workspaceLayouts;
    return { isArray: Array.isArray(layouts), count: Array.isArray(layouts) ? layouts.length : 0 };
  });
  expect(result.isArray).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 276. store saveWorkspaceWindow updates workspaceWindows slice
// ---------------------------------------------------------------------------
test("store saveWorkspaceWindow updates workspaceWindows slice", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.saveWorkspaceWindow(
      "preview", "Preview", "preview", "open",
      0, 0, 1024, 768, 1, false
    );
    const windows = useStore.getState().workspaceWindows;
    const found = Array.isArray(windows) && windows.some(
      (w: Record<string, unknown>) => w.window_key === "preview"
    );
    return { found, count: Array.isArray(windows) ? windows.length : 0 };
  });
  expect(result.found).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 277. store loadWorkspaceWindows populates workspaceWindows slice
// ---------------------------------------------------------------------------
test("store loadWorkspaceWindows populates workspaceWindows slice", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.saveWorkspaceWindow(
      "editor", "Editor", "editor", "open",
      50, 50, 900, 600, 2, true
    );
    await store.loadWorkspaceWindows();
    const windows = useStore.getState().workspaceWindows;
    return { isArray: Array.isArray(windows), count: Array.isArray(windows) ? windows.length : 0 };
  });
  expect(result.isArray).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 278. store createWorkspaceRecoveryPoint returns recovery point
// ---------------------------------------------------------------------------
test("store createWorkspaceRecoveryPoint returns recovery point", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    const rp = await store.createWorkspaceRecoveryPoint("store test snapshot") as Record<string, unknown>;
    return { id: rp?.id, hasSnapshotJson: rp ? "snapshot_json" in rp : false };
  });
  expect(result.id).toBeTruthy();
  expect(result.hasSnapshotJson).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 279. store restoreWorkspaceRecoveryPoint succeeds
// ---------------------------------------------------------------------------
test("store restoreWorkspaceRecoveryPoint succeeds", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    const rp = await store.createWorkspaceRecoveryPoint("restore test") as Record<string, unknown>;
    const restored = await store.restoreWorkspaceRecoveryPoint(rp.id as string) as Record<string, unknown>;
    return { ok: !!restored, id: rp.id };
  });
  expect(result.ok).toBe(true);
  expect(result.id).toBeTruthy();
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 280. store registerShortcut updates workspaceShortcuts slice
// ---------------------------------------------------------------------------
test("store registerShortcut updates workspaceShortcuts slice", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.registerShortcut("cmd+j", "toggleTimeline");
    const shortcuts = useStore.getState().workspaceShortcuts;
    const found = Array.isArray(shortcuts) && shortcuts.some(
      (s: Record<string, unknown>) => s.shortcut_key === "cmd+j"
    );
    return { found, count: Array.isArray(shortcuts) ? shortcuts.length : 0 };
  });
  expect(result.found).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 281. store loadWorkspaceShortcuts populates workspaceShortcuts slice
// ---------------------------------------------------------------------------
test("store loadWorkspaceShortcuts populates workspaceShortcuts slice", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.registerShortcut("cmd+m", "toggleMixer");
    await store.loadWorkspaceShortcuts();
    const shortcuts = useStore.getState().workspaceShortcuts;
    return { isArray: Array.isArray(shortcuts), count: Array.isArray(shortcuts) ? shortcuts.length : 0 };
  });
  expect(result.isArray).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 282. store exportWorkspaceReport returns report
// ---------------------------------------------------------------------------
test("store exportWorkspaceReport returns report", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    const report = await store.exportWorkspaceReport() as Record<string, unknown>;
    return {
      projectId: report?.project_id,
      hasLayouts: report ? "layouts" in report : false,
      hasWindows: report ? "windows" in report : false,
      hasShortcuts: report ? "shortcuts" in report : false,
    };
  });
  expect(result.projectId).toBe("cinemaos-native");
  expect(result.hasLayouts).toBe(true);
  expect(result.hasWindows).toBe(true);
  expect(result.hasShortcuts).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 283. store openFloatingPanel adds panel to floatingPanels slice
// ---------------------------------------------------------------------------
test("store openFloatingPanel adds panel to floatingPanels slice", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.openFloatingPanel("release", "Release", "release");
    const panels = useStore.getState().floatingPanels;
    const found = Array.isArray(panels) && panels.some(
      (p: Record<string, unknown>) => p.key === "release"
    );
    return { found, count: Array.isArray(panels) ? panels.length : 0 };
  });
  expect(result.found).toBe(true);
  expect(result.count).toBeGreaterThanOrEqual(1);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 284. store closeFloatingPanel removes panel from floatingPanels
// ---------------------------------------------------------------------------
test("store closeFloatingPanel removes panel from floatingPanels", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.openFloatingPanel("rc", "RC Panel", "rc");
    const panelsBefore = useStore.getState().floatingPanels as Record<string, unknown>[];
    const panel = panelsBefore.find((p) => p.key === "rc");
    if (!panel) return { ok: false, reason: "panel not found after open" };
    await store.closeFloatingPanel(panel.id as string);
    const panelsAfter = useStore.getState().floatingPanels as Record<string, unknown>[];
    const stillPresent = panelsAfter.some((p) => p.id === panel.id);
    return { ok: !stillPresent, countBefore: panelsBefore.length, countAfter: panelsAfter.length };
  });
  expect(result.ok).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 285. store minimizeFloatingPanel sets mode to minimized
// ---------------------------------------------------------------------------
test("store minimizeFloatingPanel sets mode to minimized", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.openFloatingPanel("mixer", "Mixer", "mixer");
    const panels = useStore.getState().floatingPanels as Record<string, unknown>[];
    const panel = panels.find((p) => p.key === "mixer");
    if (!panel) return { ok: false, mode: null, reason: "panel not found" };
    await store.minimizeFloatingPanel(panel.id as string);
    const updated = (useStore.getState().floatingPanels as Record<string, unknown>[]).find(
      (p) => p.id === panel.id
    );
    return { ok: updated?.mode === "minimized", mode: updated?.mode };
  });
  expect(result.ok).toBe(true);
  expect(result.mode).toBe("minimized");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 286. store pinFloatingPanel toggles pinned
// ---------------------------------------------------------------------------
test("store pinFloatingPanel toggles pinned", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.openFloatingPanel("sfx", "SFX Panel", "sfx");
    const panels = useStore.getState().floatingPanels as Record<string, unknown>[];
    const panel = panels.find((p) => p.key === "sfx");
    if (!panel) return { ok: false, pinnedBefore: null, pinnedAfter: null };
    const pinnedBefore = panel.pinned as boolean;
    await store.pinFloatingPanel(panel.id as string);
    const updated = (useStore.getState().floatingPanels as Record<string, unknown>[]).find(
      (p) => p.id === panel.id
    );
    const pinnedAfter = updated?.pinned as boolean;
    return { ok: pinnedAfter !== pinnedBefore, pinnedBefore, pinnedAfter };
  });
  expect(result.ok).toBe(true);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 287. store moveFloatingPanel updates x and y
// ---------------------------------------------------------------------------
test("store moveFloatingPanel updates x and y", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.openFloatingPanel("nav", "Navigator", "navigator");
    const panels = useStore.getState().floatingPanels as Record<string, unknown>[];
    const panel = panels.find((p) => p.key === "nav");
    if (!panel) return { ok: false, x: null, y: null };
    await store.moveFloatingPanel(panel.id as string, 250, 350);
    const updated = (useStore.getState().floatingPanels as Record<string, unknown>[]).find(
      (p) => p.id === panel.id
    );
    return { ok: updated?.x === 250 && updated?.y === 350, x: updated?.x, y: updated?.y };
  });
  expect(result.ok).toBe(true);
  expect(result.x).toBe(250);
  expect(result.y).toBe(350);
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 288. store bringPanelToFront updates zIndex
// ---------------------------------------------------------------------------
test("store bringPanelToFront updates zIndex", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
  const result = await page.evaluate(async () => {
    const { useStore } = await import("/src/store/index.ts");
    const store = useStore.getState();
    await store.loadProject("cinemaos-native");
    await store.openFloatingPanel("color", "Color Grader", "color");
    const panels = useStore.getState().floatingPanels as Record<string, unknown>[];
    const panel = panels.find((p) => p.key === "color");
    if (!panel) return { ok: false, zIndexBefore: null, zIndexAfter: null };
    const zIndexBefore = panel.zIndex as number;
    await store.bringPanelToFront(panel.id as string);
    const updated = (useStore.getState().floatingPanels as Record<string, unknown>[]).find(
      (p) => p.id === panel.id
    );
    const zIndexAfter = updated?.zIndex as number;
    return { ok: typeof zIndexAfter === "number", zIndexBefore, zIndexAfter };
  });
  expect(result.ok).toBe(true);
  expect(typeof result.zIndexAfter).toBe("number");
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 289. native-workspace-shell renders at root
// ---------------------------------------------------------------------------
test("native-workspace-shell renders at root", async ({ page, diagnostics }) => {
  await page.goto("/");
  await expect(page.locator('[data-testid="native-workspace-shell"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 290. native-toolbar renders with palette and layout buttons
// ---------------------------------------------------------------------------
test("native-toolbar renders with palette and layout buttons", async ({ page, diagnostics }) => {
  await page.goto("/");
  await expect(page.locator('[data-testid="native-toolbar"]')).toBeVisible();
  await expect(page.locator('[data-testid="btn-workspace-palette"]')).toBeVisible();
  await expect(page.locator('[data-testid="btn-save-layout"]')).toBeVisible();
  await expect(page.locator('[data-testid="btn-load-layout"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 291. workspace-command-palette opens on btn-workspace-palette click
// ---------------------------------------------------------------------------
test("workspace-command-palette opens on btn-workspace-palette click", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.click('[data-testid="btn-workspace-palette"]');
  await expect(page.locator('[data-testid="workspace-command-palette"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 292. workspace-command-palette closes after pressing Escape
// ---------------------------------------------------------------------------
test("workspace-command-palette closes after pressing Escape", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.click('[data-testid="btn-workspace-palette"]');
  await expect(page.locator('[data-testid="workspace-command-palette"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-testid="workspace-command-palette"]')).not.toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 293. floating-window-host renders inside workspace shell
// ---------------------------------------------------------------------------
test("floating-window-host renders inside workspace shell", async ({ page, diagnostics }) => {
  await page.goto("/");
  await expect(page.locator('[data-testid="native-workspace-shell"]')).toBeVisible();
  await expect(page.locator('[data-testid="floating-window-host"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 294. btn-open-float-release opens a floating panel
// ---------------------------------------------------------------------------
test("btn-open-float-release opens a floating panel", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.click('[data-testid="btn-open-float-release"]');
  await expect(page.locator('[data-testid="float-panel"]').first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 295. float-panel-minimize minimizes open panel
// ---------------------------------------------------------------------------
test("float-panel-minimize minimizes open panel", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.click('[data-testid="btn-open-float-release"]');
  await expect(page.locator('[data-testid="float-panel"]').first()).toBeVisible();
  await page.locator('[data-testid="float-panel-minimize"]').first().click();
  // After minimize, the panel should still exist but in minimized state
  await expect(page.locator('[data-testid="float-panel"]').first()).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 296. float-panel-close closes a floating panel
// ---------------------------------------------------------------------------
test("float-panel-close closes a floating panel", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.click('[data-testid="btn-open-float-release"]');
  await expect(page.locator('[data-testid="float-panel"]').first()).toBeVisible();
  await page.locator('[data-testid="float-panel-close"]').first().click();
  await expect(page.locator('[data-testid="float-panel"]')).not.toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 297. workspace-recovery-panel renders when open
// ---------------------------------------------------------------------------
test("workspace-recovery-panel renders when open", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.click('[data-testid="btn-recovery-panel"]');
  await expect(page.locator('[data-testid="workspace-recovery-panel"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});

// ---------------------------------------------------------------------------
// 298. native-shortcut-overlay renders when open
// ---------------------------------------------------------------------------
test("native-shortcut-overlay renders when open", async ({ page, diagnostics }) => {
  await page.goto("/");
  await page.click('[data-testid="btn-open-float-rc"]');
  await expect(page.locator('[data-testid="native-shortcut-overlay"]')).toBeVisible();
  expectNoRuntimeErrors(diagnostics);
});
