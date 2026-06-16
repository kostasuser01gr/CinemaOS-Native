// NativeWorkspaceShell — Phase Q: Native macOS Workspace Layer.
//
// Wraps the existing app content with:
//   - NativeToolbar: a thin strip for layout save/load, palette, and recovery triggers
//   - FloatingWindowHost: a CSS-positioned layer for draggable floating panels
//   - WorkspaceCommandPalette: modal overlay for ⌘K workspace commands
//   - WorkspaceRecoveryPanel: recovery point management panel
//   - NativeShortcutOverlay: contextual shortcut cheatsheet (shown when panels are open)
//   - Window title update via Tauri (graceful fallback in browser)
//
// INVARIANTS: No Veo, no image generation, no auto-commit, no paid calls.

import React, { useEffect, useRef, useState, useCallback } from "react";
import { useStore } from "../store/index";
import type { FloatingPanel } from "../store/index";
import { isTauriRuntime, setNativeWindowTitle } from "../native/tauriBridge";

// ── Drag state for floating panels ──────────────────────────────────────────

function useDrag(panelId: string, initialX: number, initialY: number) {
  const { moveFloatingPanel, bringPanelToFront } = useStore();
  const dragging = useRef(false);
  const origin = useRef({ mx: 0, my: 0, px: 0, py: 0 });

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    dragging.current = true;
    origin.current = { mx: e.clientX, my: e.clientY, px: initialX, py: initialY };
    bringPanelToFront(panelId);

    const onMove = (me: MouseEvent) => {
      if (!dragging.current) return;
      const dx = me.clientX - origin.current.mx;
      const dy = me.clientY - origin.current.my;
      moveFloatingPanel(panelId, origin.current.px + dx, origin.current.py + dy);
    };
    const onUp = () => { dragging.current = false; globalThis.removeEventListener("mousemove", onMove); globalThis.removeEventListener("mouseup", onUp); };
    globalThis.addEventListener("mousemove", onMove);
    globalThis.addEventListener("mouseup", onUp);
  }, [panelId, initialX, initialY, moveFloatingPanel, bringPanelToFront]);

  return onMouseDown;
}

// ── FloatingPanelCard ────────────────────────────────────────────────────────

function FloatingPanelCard({ panel }: { panel: FloatingPanel }) {
  const { closeFloatingPanel, minimizeFloatingPanel, pinFloatingPanel, bringPanelToFront } = useStore();
  const onDrag = useDrag(panel.id, panel.x, panel.y);
  const minimized = panel.mode === "minimized";

  return (
    <div
      data-testid="float-panel"
      style={{
        position: "absolute",
        left: panel.x,
        top: panel.y,
        width: panel.width,
        height: minimized ? 36 : panel.height,
        zIndex: panel.zIndex,
        background: "#1a1a1f",
        border: "1px solid #333",
        borderRadius: 8,
        overflow: "hidden",
        boxShadow: "0 8px 32px rgba(0,0,0,0.6)",
        display: "flex",
        flexDirection: "column",
      }}
      onClick={() => bringPanelToFront(panel.id)}
    >
      {/* Panel header — drag handle */}
      <div
        style={{
          display: "flex", alignItems: "center", gap: 8, padding: "0 10px",
          height: 36, flexShrink: 0, cursor: "grab", userSelect: "none",
          borderBottom: minimized ? "none" : "1px solid #2a2a30",
          background: panel.pinned ? "#1e1e3a" : "#1c1c22",
        }}
        onMouseDown={onDrag}
      >
        <span style={{ flex: 1, fontSize: 11, fontWeight: 600, color: "#b0b0c0", letterSpacing: "0.04em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {panel.title}
        </span>
        {panel.pinned && <span style={{ fontSize: 10, color: "#7070c0" }}>📌</span>}
        <button
          data-testid="float-panel-pin"
          onClick={(e) => { e.stopPropagation(); pinFloatingPanel(panel.id); }}
          style={iconBtn}
          title="Pin"
        >⊕</button>
        <button
          data-testid="float-panel-minimize"
          onClick={(e) => { e.stopPropagation(); minimizeFloatingPanel(panel.id); }}
          style={iconBtn}
          title={minimized ? "Restore" : "Minimize"}
        >–</button>
        <button
          data-testid="float-panel-close"
          onClick={(e) => { e.stopPropagation(); closeFloatingPanel(panel.id); }}
          style={{ ...iconBtn, color: "#e05060" }}
          title="Close"
        >×</button>
      </div>

      {/* Panel body */}
      {!minimized && (
        <div style={{ flex: 1, overflow: "auto", padding: 12 }}>
          <FloatingPanelContent panelKey={panel.key} />
        </div>
      )}
    </div>
  );
}

const iconBtn: React.CSSProperties = {
  background: "none", border: "none", color: "#888", cursor: "pointer",
  fontSize: 14, padding: "0 4px", lineHeight: 1, flexShrink: 0,
};

// ── Floating panel content by key ────────────────────────────────────────────

function FloatingPanelContent({ panelKey }: { panelKey: string }) {
  const { releaseReadinessChecks, rcCurrentRun, rcApproval, commitObservabilityReport } = useStore();

  if (panelKey === "release") {
    const score = releaseReadinessChecks.length > 0
      ? Math.round(releaseReadinessChecks.filter((c) => c.status === "pass").length / releaseReadinessChecks.length * 100)
      : null;
    return (
      <div style={{ fontSize: 12, color: "#c0c0d0" }}>
        <div style={{ fontWeight: 700, marginBottom: 8, color: "#e0e0ff" }}>Release Readiness</div>
        {score !== null ? (
          <div style={{ marginBottom: 6 }}>Score: <span style={{ color: score >= 80 ? "#5fe08a" : score >= 50 ? "#e0b050" : "#e05060" }}>{score}%</span></div>
        ) : <div style={{ color: "#666" }}>No checks run yet.</div>}
        {releaseReadinessChecks.slice(0, 8).map((c) => (
          <div key={c.id} style={{ display: "flex", gap: 6, marginBottom: 3, alignItems: "center" }}>
            <span style={{ color: c.status === "pass" ? "#5fe08a" : c.status === "warn" ? "#e0b050" : "#e05060", fontSize: 10 }}>
              {c.status === "pass" ? "✓" : c.status === "warn" ? "⚠" : "✗"}
            </span>
            <span style={{ color: "#a0a0b0", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.check_name}</span>
          </div>
        ))}
      </div>
    );
  }

  if (panelKey === "rc") {
    return (
      <div style={{ fontSize: 12, color: "#c0c0d0" }}>
        <div style={{ fontWeight: 700, marginBottom: 8, color: "#e0e0ff" }}>RC Gate Status</div>
        {rcCurrentRun ? (
          <>
            <div style={{ marginBottom: 4 }}>Version: <span style={{ color: "#a0b0ff" }}>{rcCurrentRun.rc_version}</span></div>
            <div style={{ marginBottom: 4 }}>Status: <span style={{ color: rcCurrentRun.status === "passed" ? "#5fe08a" : rcCurrentRun.status === "failed" ? "#e05060" : "#e0b050" }}>{rcCurrentRun.status}</span></div>
            <div style={{ marginBottom: 4 }}>Score: {rcCurrentRun.score}</div>
            {rcApproval && <div style={{ marginTop: 8, color: rcApproval.decision === "approved" ? "#5fe08a" : "#e05060" }}>Decision: {rcApproval.decision}</div>}
          </>
        ) : <div style={{ color: "#666" }}>No RC run yet.</div>}
      </div>
    );
  }

  if (panelKey === "observability") {
    return (
      <div style={{ fontSize: 12, color: "#c0c0d0" }}>
        <div style={{ fontWeight: 700, marginBottom: 8, color: "#e0e0ff" }}>Observability</div>
        {commitObservabilityReport ? (
          <>
            <div>Total failures: {commitObservabilityReport.total_failures}</div>
            <div>Open failures: {commitObservabilityReport.open_failures}</div>
            <div>Health pass: {commitObservabilityReport.health_pass}</div>
            <div>Health warn: {commitObservabilityReport.health_warn}</div>
          </>
        ) : <div style={{ color: "#666" }}>No report loaded.</div>}
      </div>
    );
  }

  return (
    <div style={{ fontSize: 12, color: "#666" }}>
      Panel: <code style={{ color: "#a0a0c0" }}>{panelKey}</code>
    </div>
  );
}

// ── FloatingWindowHost ───────────────────────────────────────────────────────

function FloatingWindowHost() {
  const { floatingPanels } = useStore();
  return (
    <div
      data-testid="floating-window-host"
      style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 200 }}
    >
      {floatingPanels.map((panel) => (
        <div key={panel.id} style={{ pointerEvents: "all" }}>
          <FloatingPanelCard panel={panel} />
        </div>
      ))}
    </div>
  );
}

// ── WorkspaceCommandPalette ──────────────────────────────────────────────────

function WorkspaceCommandPalette() {
  const { workspacePaletteOpen, setWorkspacePalette, openFloatingPanel, saveWorkspaceLayout, active, runDiagnostics, exportDiagnosticsReport, project } = useStore();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const pid = project?.id ?? "cinemaos-native";

  useEffect(() => { if (workspacePaletteOpen) { setQuery(""); setTimeout(() => inputRef.current?.focus(), 30); } }, [workspacePaletteOpen]);

  const COMMANDS = [
    { label: "Open Floating: Release Panel",     action: () => openFloatingPanel("release", "Release", "release") },
    { label: "Open Floating: RC Gate Panel",     action: () => openFloatingPanel("rc", "RC Gate", "rc") },
    { label: "Open Floating: Observability",     action: () => openFloatingPanel("observability", "Observability", "observability") },
    { label: "Save Current Layout",              action: () => saveWorkspaceLayout(active, "{}") },
    { label: "Run Runtime Diagnostics",          action: () => runDiagnostics(pid).catch(() => {}) },
    { label: "Export Diagnostics Report",        action: () => exportDiagnosticsReport(pid).catch(() => {}) },
  ];

  const filtered = COMMANDS.filter((c) => c.label.toLowerCase().includes(query.toLowerCase()));

  if (!workspacePaletteOpen) return null;

  return (
    <div
      data-testid="workspace-command-palette"
      style={{
        position: "fixed", inset: 0, zIndex: 500, display: "flex", alignItems: "flex-start",
        justifyContent: "center", paddingTop: 80, background: "rgba(0,0,0,0.6)",
      }}
      onClick={() => setWorkspacePalette(false)}
    >
      <div
        style={{ background: "#1a1a22", border: "1px solid #333", borderRadius: 10, width: 520, boxShadow: "0 16px 48px rgba(0,0,0,0.8)", overflow: "hidden" }}
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          data-testid="palette-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Workspace command..."
          style={{ width: "100%", background: "transparent", border: "none", borderBottom: "1px solid #2a2a30", padding: "14px 16px", fontSize: 14, color: "#e0e0f0", outline: "none", boxSizing: "border-box" }}
          onKeyDown={(e) => { if (e.key === "Escape") setWorkspacePalette(false); }}
        />
        <div data-testid="palette-results">
          {filtered.map((c, i) => (
            <div
              key={c.label}
              data-testid={`palette-cmd-${i}`}
              style={{ padding: "10px 16px", fontSize: 13, color: "#b0b0c0", cursor: "pointer", borderBottom: "1px solid #1e1e26" }}
              onClick={() => { c.action(); setWorkspacePalette(false); }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.background = "#22222e"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.background = ""; }}
            >
              {c.label}
            </div>
          ))}
          {filtered.length === 0 && (
            <div data-testid="palette-empty" style={{ padding: "10px 16px", fontSize: 12, color: "#555" }}>
              No commands match.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── WorkspaceRecoveryPanel ───────────────────────────────────────────────────

function WorkspaceRecoveryPanel() {
  const { recoveryPanelOpen, setRecoveryPanel, workspaceRecoveryPoint, createWorkspaceRecoveryPoint, restoreWorkspaceRecoveryPoint } = useStore();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  if (!recoveryPanelOpen) return null;

  const doCreate = async () => {
    setBusy(true); setMsg("");
    const rp = await createWorkspaceRecoveryPoint("manual");
    setBusy(false);
    setMsg(rp ? `Recovery point created: ${rp.id.slice(0, 8)}` : "Failed.");
  };
  const doRestore = async () => {
    if (!workspaceRecoveryPoint) return;
    setBusy(true); setMsg("");
    const result = await restoreWorkspaceRecoveryPoint(workspaceRecoveryPoint.id);
    setBusy(false);
    setMsg(result ? "Restored successfully." : "Restore failed.");
  };

  return (
    <div
      data-testid="workspace-recovery-panel"
      style={{
        position: "fixed", bottom: 80, right: 16, width: 320, zIndex: 400,
        background: "#1a1a22", border: "1px solid #333", borderRadius: 8,
        padding: 16, boxShadow: "0 8px 24px rgba(0,0,0,0.6)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#e0e0ff" }}>Workspace Recovery</span>
        <button onClick={() => setRecoveryPanel(false)} style={{ background: "none", border: "none", color: "#888", cursor: "pointer", fontSize: 16 }}>×</button>
      </div>
      <p style={{ fontSize: 11, color: "#888", margin: "0 0 12px" }}>Snapshot or restore the current floating panel layout.</p>
      <div style={{ display: "flex", gap: 8 }}>
        <button
          onClick={doCreate}
          disabled={busy}
          style={{ flex: 1, padding: "8px 0", background: "#2a2a3a", border: "1px solid #444", borderRadius: 6, color: "#c0c0e0", fontSize: 11, cursor: "pointer" }}
        >
          Create Snapshot
        </button>
        <button
          onClick={doRestore}
          disabled={busy || !workspaceRecoveryPoint}
          style={{ flex: 1, padding: "8px 0", background: "#2a3a2a", border: "1px solid #3a5a3a", borderRadius: 6, color: "#a0e0a0", fontSize: 11, cursor: "pointer" }}
        >
          Restore Latest
        </button>
      </div>
      {msg && <div style={{ marginTop: 8, fontSize: 11, color: "#a0b0c0" }}>{msg}</div>}
      {workspaceRecoveryPoint && (
        <div style={{ marginTop: 8, fontSize: 10, color: "#555" }}>
          Latest: {(workspaceRecoveryPoint.id as string).slice(0, 12)}… at {workspaceRecoveryPoint.created_at as string}
        </div>
      )}
    </div>
  );
}

// ── NativeShortcutOverlay ────────────────────────────────────────────────────

function NativeShortcutOverlay() {
  const { floatingPanels } = useStore();
  if (floatingPanels.length === 0) return null;

  const shortcuts = [
    { keys: "⌘K",     desc: "Workspace palette" },
    { keys: "⌘⇧W",   desc: "Workspace switcher" },
    { keys: "⌘⌥F",   desc: "Open floating panel" },
    { keys: "⌘⌥R",   desc: "Recovery panel" },
    { keys: "Esc",    desc: "Close overlay / palette" },
  ];

  return (
    <div
      data-testid="native-shortcut-overlay"
      style={{
        position: "fixed", bottom: 16, left: "50%", transform: "translateX(-50%)",
        display: "flex", gap: 12, alignItems: "center", zIndex: 150,
        background: "rgba(16,16,22,0.85)", backdropFilter: "blur(8px)",
        borderRadius: 8, padding: "6px 14px", border: "1px solid #2a2a36",
      }}
    >
      {shortcuts.map((s) => (
        <span key={s.keys} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: "#808090" }}>
          <kbd style={{ background: "#1e1e2a", border: "1px solid #333", borderRadius: 3, padding: "1px 5px", fontSize: 9, color: "#a0a0b8", fontFamily: "monospace" }}>{s.keys}</kbd>
          <span>{s.desc}</span>
        </span>
      ))}
    </div>
  );
}

// ── WindowStateInspector ─────────────────────────────────────────────────────

function WindowStateInspector({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { floatingPanels, workspaceLayouts, workspaceWindows } = useStore();
  if (!open) return null;

  return (
    <div
      data-testid="window-state-inspector"
      style={{
        position: "fixed", top: 40, right: 16, width: 280, maxHeight: 400, overflow: "auto",
        zIndex: 450, background: "#14141c", border: "1px solid #2a2a36", borderRadius: 8,
        padding: 12, boxShadow: "0 8px 24px rgba(0,0,0,0.7)", fontSize: 11, color: "#808090",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontWeight: 700, color: "#c0c0e0" }}>Window State</span>
        <button onClick={onClose} style={{ background: "none", border: "none", color: "#666", cursor: "pointer" }}>×</button>
      </div>
      <div style={{ marginBottom: 6, color: "#6060a0" }}>Floating panels: {floatingPanels.length}</div>
      {floatingPanels.map((p) => (
        <div key={p.id} style={{ marginBottom: 4, paddingLeft: 8, borderLeft: "2px solid #2a2a44" }}>
          <div style={{ color: "#a0a0c0" }}>{p.title}</div>
          <div>mode={p.mode} z={p.zIndex} pin={String(p.pinned)}</div>
          <div>x={p.x} y={p.y} {p.width}×{p.height}</div>
        </div>
      ))}
      <div style={{ marginTop: 8, color: "#6060a0" }}>Saved layouts: {workspaceLayouts.length}</div>
      <div style={{ color: "#6060a0" }}>Saved windows: {workspaceWindows.length}</div>
    </div>
  );
}

// ── WorkspaceSwitcher ────────────────────────────────────────────────────────

function WorkspaceSwitcher({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { workspaceLayouts, loadWorkspaceLayouts } = useStore();

  useEffect(() => { if (open) loadWorkspaceLayouts().catch(() => {}); }, [open, loadWorkspaceLayouts]);

  if (!open) return null;

  return (
    <div
      data-testid="workspace-switcher"
      style={{
        position: "fixed", top: 40, left: "50%", transform: "translateX(-50%)", width: 360, zIndex: 450,
        background: "#1a1a22", border: "1px solid #333", borderRadius: 8,
        padding: 12, boxShadow: "0 8px 24px rgba(0,0,0,0.7)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#e0e0ff" }}>Workspace Switcher</span>
        <button onClick={onClose} style={{ background: "none", border: "none", color: "#888", cursor: "pointer", fontSize: 14 }}>×</button>
      </div>
      {workspaceLayouts.length === 0 ? (
        <div style={{ fontSize: 11, color: "#555" }}>No saved layouts. Use Save Layout to create one.</div>
      ) : workspaceLayouts.map((l) => (
        <div key={l.id as string} style={{ padding: "8px 10px", borderRadius: 6, marginBottom: 4, background: "#22222e", fontSize: 12, color: "#b0b0c0", cursor: "pointer" }}>
          {l.name as string} {l.is_default ? "★" : ""}
        </div>
      ))}
    </div>
  );
}

// ── NativeToolbar ────────────────────────────────────────────────────────────

function NativeToolbar() {
  const {
    active,
    setWorkspacePalette,
    setRecoveryPanel,
    openFloatingPanel,
    saveWorkspaceLayout,
    loadWorkspaceLayouts,
  } = useStore();

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const handleSaveLayout = async () => {
    await saveWorkspaceLayout(active || "default", JSON.stringify({ module: active }), false);
  };

  return (
    <>
      <div
        data-testid="native-toolbar"
        style={{
          position: "fixed", top: 0, left: 0, right: 0, height: 36, zIndex: 300,
          background: "rgba(10,10,14,0.9)", backdropFilter: "blur(8px)",
          borderBottom: "1px solid #1e1e28",
          display: "flex", alignItems: "center", gap: 4, paddingLeft: 80, paddingRight: 12,
        }}
      >
        <span style={{ fontSize: 10, fontWeight: 700, color: "#5050a0", letterSpacing: "0.08em", marginRight: 8 }}>WORKSPACE</span>

        <ToolbarBtn testid="btn-workspace-palette" title="⌘K — Workspace Palette" onClick={() => setWorkspacePalette(true)}>
          ⌘K
        </ToolbarBtn>
        <ToolbarBtn testid="btn-save-layout" title="Save Layout" onClick={handleSaveLayout}>
          Save
        </ToolbarBtn>
        <ToolbarBtn testid="btn-load-layout" title="Load Layout" onClick={() => { loadWorkspaceLayouts().catch(() => {}); setSwitcherOpen(true); }}>
          Load
        </ToolbarBtn>
        <div style={{ flex: 1 }} />
        <ToolbarBtn testid="btn-open-float-release" title="Float: Release Panel" onClick={() => openFloatingPanel("release", "Release", "release")}>
          Release ↗
        </ToolbarBtn>
        <ToolbarBtn testid="btn-open-float-rc" title="Float: RC Gate Panel" onClick={() => openFloatingPanel("rc", "RC Gate", "rc")}>
          RC ↗
        </ToolbarBtn>
        <ToolbarBtn testid="btn-recovery-panel" title="Recovery Panel" onClick={() => setRecoveryPanel(true)}>
          ⌫
        </ToolbarBtn>
        <ToolbarBtn testid="btn-inspector" title="Window Inspector" onClick={() => setInspectorOpen((v) => !v)}>
          ⊞
        </ToolbarBtn>
      </div>

      <WorkspaceSwitcher open={switcherOpen} onClose={() => setSwitcherOpen(false)} />
      <WindowStateInspector open={inspectorOpen} onClose={() => setInspectorOpen(false)} />
    </>
  );
}

function ToolbarBtn({ testid, title, onClick, children }: { testid: string; title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      data-testid={testid}
      title={title}
      onClick={onClick}
      style={{
        background: "none", border: "1px solid transparent", borderRadius: 4,
        color: "#808098", fontSize: 10, padding: "3px 8px", cursor: "pointer",
        fontWeight: 600, letterSpacing: "0.03em",
        transition: "border-color 0.15s, color 0.15s",
      }}
      onMouseEnter={(e) => { const b = e.currentTarget; b.style.borderColor = "#3a3a50"; b.style.color = "#c0c0e0"; }}
      onMouseLeave={(e) => { const b = e.currentTarget; b.style.borderColor = "transparent"; b.style.color = "#808098"; }}
    >
      {children}
    </button>
  );
}

// ── Phase R: Native Bridge Panel ─────────────────────────────────────────────

function NativeBridgePanel() {
  const {
    project,
    tauriNativeCapabilities,
    tauriNativeWindowStates,
    tauriNativeShortcuts,
    tauriNativeBridgeReport,
    tauriNativeBridgeMessage,
    detectNativeCapabilities,
    exportNativeBridgeReport,
    setTauriNativeBridgeMessage,
    setIsTauriRuntimeDetected,
  } = useStore();

  const isNative = isTauriRuntime();
  const pid = project?.id ?? "cinemaos-native";

  useEffect(() => {
    setIsTauriRuntimeDetected(isNative);
  }, [isNative, setIsTauriRuntimeDetected]);

  const handleDetect = async () => {
    setTauriNativeBridgeMessage("Detecting capabilities…");
    const rows = await detectNativeCapabilities(pid).catch(() => []);
    setTauriNativeBridgeMessage(`${rows.length} capabilities detected`);
  };

  const handleExport = async () => {
    setTauriNativeBridgeMessage("Exporting bridge report…");
    const report = await exportNativeBridgeReport(pid).catch(() => null);
    setTauriNativeBridgeMessage(report ? "Bridge report exported" : "Export failed");
  };

  const menuEvents = (tauriNativeBridgeReport?.menu_events ?? []) as unknown[];

  return (
    <div
      data-testid="native-bridge-status"
      style={{
        position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 100,
        background: "rgba(8,8,12,0.92)", backdropFilter: "blur(6px)",
        borderTop: "1px solid #1e1e28",
        display: "flex", flexDirection: "column", gap: 0,
        fontSize: 10, color: "#606078",
      }}
    >
      {/* Status bar */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 12px", height: 28 }}>
        <span
          data-testid="native-runtime-badge"
          style={{
            fontSize: 9, fontWeight: 700, padding: "1px 6px", borderRadius: 3,
            background: isNative ? "#1a3a1a" : "#1a1a3a",
            color: isNative ? "#40c040" : "#6060c0",
            letterSpacing: "0.06em",
          }}
        >
          {isNative ? "Tauri" : "Browser"}
        </span>

        <button
          data-testid="btn-detect-native-capabilities"
          onClick={handleDetect}
          style={{
            background: "none", border: "1px solid #2a2a3e", borderRadius: 3,
            color: "#707090", fontSize: 9, padding: "2px 7px", cursor: "pointer",
          }}
        >
          Detect Capabilities
        </button>
        <button
          data-testid="btn-export-native-bridge-report"
          onClick={handleExport}
          style={{
            background: "none", border: "1px solid #2a2a3e", borderRadius: 3,
            color: "#707090", fontSize: 9, padding: "2px 7px", cursor: "pointer",
          }}
        >
          Export Report
        </button>

        <span data-testid="native-bridge-msg" style={{ marginLeft: 8, color: "#505070", fontStyle: "italic" }}>
          {tauriNativeBridgeMessage || "Native bridge ready"}
        </span>
      </div>

      {/* Lists row */}
      <div style={{ display: "flex", gap: 0, borderTop: "1px solid #141418", maxHeight: 48, overflow: "hidden" }}>
        <ul
          data-testid="native-capability-list"
          style={{ flex: 1, margin: 0, padding: "2px 10px", listStyle: "none", display: "flex", gap: 6, overflow: "hidden", alignItems: "center" }}
        >
          {tauriNativeCapabilities.slice(0, 6).map((cap) => (
            <li key={cap.capability_name} style={{ fontSize: 9, color: cap.available ? "#3a8a3a" : "#8a3a3a", whiteSpace: "nowrap" }}>
              {cap.capability_name}
            </li>
          ))}
        </ul>

        <ul
          data-testid="native-window-state-list"
          style={{ flex: 1, margin: 0, padding: "2px 10px", listStyle: "none", display: "flex", gap: 6, overflow: "hidden", alignItems: "center", borderLeft: "1px solid #141418" }}
        >
          {tauriNativeWindowStates.slice(0, 4).map((ws) => (
            <li key={ws.window_key} style={{ fontSize: 9, color: "#505070", whiteSpace: "nowrap" }}>
              {ws.window_key}
            </li>
          ))}
        </ul>

        <ul
          data-testid="native-shortcut-registry-list"
          style={{ flex: 1, margin: 0, padding: "2px 10px", listStyle: "none", display: "flex", gap: 6, overflow: "hidden", alignItems: "center", borderLeft: "1px solid #141418" }}
        >
          {tauriNativeShortcuts.slice(0, 4).map((sc) => (
            <li key={sc.shortcut_key} style={{ fontSize: 9, color: "#505070", whiteSpace: "nowrap" }}>
              {sc.shortcut_key}
            </li>
          ))}
        </ul>

        <ul
          data-testid="native-menu-event-log"
          style={{ flex: 1, margin: 0, padding: "2px 10px", listStyle: "none", display: "flex", gap: 6, overflow: "hidden", alignItems: "center", borderLeft: "1px solid #141418" }}
        >
          {menuEvents.slice(-4).map((ev, i) => {
            const e = ev as Record<string, string>;
            return (
              <li key={e.id ?? i} style={{ fontSize: 9, color: "#505070", whiteSpace: "nowrap" }}>
                {e.menu_id}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

// ── Phase V: Runtime Diagnostics Panel ───────────────────────────────────────

function DiagnosticsPanel() {
  const {
    project,
    diagnosticsEvents,
    diagnosticsReport,
    diagnosticsMessage,
    runDiagnostics,
    exportDiagnosticsReport,
    clearDiagnosticsEvents,
    setDiagnosticsMessage,
  } = useStore();
  const pid = project?.id ?? "cinemaos-native";
  const [loading, setLoading] = useState(false);

  const handleRun = async () => {
    setLoading(true);
    setDiagnosticsMessage("Running diagnostics…");
    const events = await runDiagnostics(pid).catch(() => []);
    setDiagnosticsMessage(`${events.length} event(s) recorded`);
    setLoading(false);
  };

  const handleExport = async () => {
    setLoading(true);
    setDiagnosticsMessage("Exporting report…");
    const report = await exportDiagnosticsReport(pid).catch(() => null);
    setDiagnosticsMessage(report ? `Exported — redacted: ${report.redacted}` : "Export failed");
    setLoading(false);
  };

  const handleClear = async () => {
    setLoading(true);
    setDiagnosticsMessage("Clearing events…");
    const n = await clearDiagnosticsEvents(pid).catch(() => 0);
    setDiagnosticsMessage(`${n} event(s) cleared`);
    setLoading(false);
  };

  const handleCopy = async () => {
    const payload = diagnosticsReport ? JSON.stringify(diagnosticsReport, null, 2) : JSON.stringify({ events: diagnosticsEvents }, null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      setDiagnosticsMessage("Copied to clipboard");
    } catch {
      setDiagnosticsMessage("Copy failed (no clipboard access)");
    }
  };

  const btnStyle = { background: "none", border: "1px solid #2a2a4a", color: "#707090", fontSize: 9, padding: "2px 7px", cursor: "pointer" };

  return (
    <div
      data-testid="diagnostics-panel"
      data-loading={loading ? "true" : undefined}
      style={{
        position: "fixed", bottom: 38, left: 0, right: 0, zIndex: 99,
        background: "#090910", borderTop: "1px solid #1a1a2e",
        padding: "3px 12px", display: "flex", gap: 8, alignItems: "center",
        fontFamily: "monospace", fontSize: 10, color: "#5a5a7a",
        opacity: loading ? 0.7 : 1,
      }}
    >
      <span style={{ color: "#3a3a5a", fontWeight: 700, marginRight: 4 }}>DIAG</span>

      <button data-testid="btn-run-diagnostics" onClick={handleRun} disabled={loading} style={btnStyle}>
        Run
      </button>
      <button data-testid="btn-export-diagnostics-report" onClick={handleExport} disabled={loading} style={btnStyle}>
        Export
      </button>
      <button data-testid="btn-clear-diagnostics-events" onClick={handleClear} disabled={loading} style={btnStyle}>
        Clear
      </button>
      <button data-testid="btn-copy-diagnostics-report" onClick={handleCopy} style={btnStyle}>
        Copy
      </button>

      <ul
        data-testid="diagnostics-event-list"
        style={{ flex: 1, margin: 0, padding: 0, listStyle: "none", display: "flex", gap: 8, overflow: "hidden", alignItems: "center", minHeight: 16 }}
      >
        {diagnosticsEvents.slice(0, 6).map((ev, i) => (
          <li key={ev.id ?? i} style={{ fontSize: 9, color: ev.level === "error" ? "#8a3a3a" : "#505070", whiteSpace: "nowrap" }}>
            {ev.message}
          </li>
        ))}
      </ul>

      <span data-testid="diagnostics-msg" style={{ color: "#404060", fontStyle: "italic" }}>
        {diagnosticsMessage || (diagnosticsReport ? `report: ${diagnosticsReport.total_events} events` : "diagnostics ready")}
      </span>
    </div>
  );
}

// ── Keyboard shortcut registration ───────────────────────────────────────────

function useWorkspaceShortcuts() {
  const { setWorkspacePalette, workspacePaletteOpen, openFloatingPanel, setRecoveryPanel } = useStore();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key === "k" && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        setWorkspacePalette(!workspacePaletteOpen);
        return;
      }
      if (mod && e.altKey && e.key === "f") {
        e.preventDefault();
        openFloatingPanel("release", "Release", "release").catch(() => {});
        return;
      }
      if (mod && e.altKey && e.key === "r") {
        e.preventDefault();
        setRecoveryPanel(true);
        return;
      }
      if (e.key === "Escape" && workspacePaletteOpen) {
        setWorkspacePalette(false);
      }
    };
    globalThis.addEventListener("keydown", handler);
    return () => globalThis.removeEventListener("keydown", handler);
  }, [setWorkspacePalette, workspacePaletteOpen, openFloatingPanel, setRecoveryPanel]);
}

// ── NativeWorkspaceShell ─────────────────────────────────────────────────────

function useNativeWindowTitleSync() {
  const { active, project } = useStore();
  useEffect(() => {
    const title = project ? `CinemaOS — ${project.title ?? project.id}` : "CinemaOS";
    setNativeWindowTitle(title).catch(() => {});
  }, [active, project]);
}

export function NativeWorkspaceShell({ children }: { children: React.ReactNode }) {
  useWorkspaceShortcuts();
  useNativeWindowTitleSync();

  return (
    <div data-testid="native-workspace-shell" style={{ position: "relative" }}>
      <NativeToolbar />
      {/* Push content below the 36px toolbar and above the panels (76px bridge + 24px diag) */}
      <div style={{ paddingTop: 36, paddingBottom: 100 }}>{children}</div>
      <FloatingWindowHost />
      <WorkspaceCommandPalette />
      <WorkspaceRecoveryPanel />
      <NativeShortcutOverlay />
      <DiagnosticsPanel />
      <NativeBridgePanel />
    </div>
  );
}

export default NativeWorkspaceShell;
