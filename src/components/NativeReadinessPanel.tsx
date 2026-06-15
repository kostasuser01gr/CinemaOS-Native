// NativeReadinessPanel.tsx — Phase F: Native Packaging + First-Run Diagnostics.
// Shows build mode, storage paths, FFmpeg status, Keychain, Gemini, Drive, and
// debug bundle. All actions are safe read-only operations or open-folder calls.
// No secrets are shown — only boolean status flags.

import { useState } from "react";
import { useStore } from "@store/index";
import api from "@commands/index";
import type { FirstRunDiagnostics } from "@commands/types";

function StatusDot({ ok, warn }: { ok: boolean; warn?: boolean }) {
  const color = ok ? "#4cff91" : warn ? "#ffc94c" : "#ff4c6a";
  return <span style={{ color, fontSize: 10 }}>●</span>;
}

function Row({ label, ok, warn, detail }: { label: string; ok: boolean; warn?: boolean; detail: string }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, padding: "4px 0", borderBottom: "1px solid #1e2433" }}>
      <StatusDot ok={ok} warn={warn} />
      <span style={{ color: "#c5cfe8", minWidth: 200 }}>{label}</span>
      <span style={{ color: "#7888a4" }}>{detail}</span>
    </div>
  );
}

export function NativeReadinessPanelModule() {
  const { nativeDiagnostics, runFirstRunDiagnostics } = useStore();
  const [running, setRunning] = useState(false);
  const [exportingBundle, setExportingBundle] = useState(false);
  const [bundlePath, setBundlePath] = useState<string | null>(null);

  const d: FirstRunDiagnostics | null = nativeDiagnostics;

  async function onRunDiagnostics() {
    setRunning(true);
    try { await runFirstRunDiagnostics(); } finally { setRunning(false); }
  }

  async function onExportBundle() {
    setExportingBundle(true);
    try {
      const result = await api.debug.exportBundle();
      setBundlePath(result.bundle_path);
    } catch {
      setBundlePath(null);
    } finally {
      setExportingBundle(false);
    }
  }

  async function onOpenStorage() {
    if (d?.storage_root) {
      await api.delivery.openFolder("last_fare_ep1").catch(() => {});
    }
  }

  async function onOpenDelivery() {
    await api.delivery.openFolder("last_fare_ep1").catch(() => {});
  }

  return (
    <div style={{ padding: "20px 24px" }} data-testid="native-readiness-panel">
      <h1 style={{ fontSize: 16, fontWeight: 700, color: "#e8ecf4", margin: "0 0 16px" }}>
        Native Readiness
      </h1>

      {/* Action buttons */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
        <button
          className="btn sm pri"
          disabled={running}
          onClick={onRunDiagnostics}
          data-testid="btn-first-run-diagnostics"
        >
          {running ? "Running…" : "Run First-Run Diagnostics"}
        </button>
        <button
          className="btn sm"
          disabled={exportingBundle}
          onClick={onExportBundle}
          data-testid="btn-export-debug-bundle"
        >
          {exportingBundle ? "Exporting…" : "Export Debug Bundle"}
        </button>
        <button className="btn sm" onClick={onOpenStorage} data-testid="btn-open-storage">
          Open Storage Folder
        </button>
        <button className="btn sm" onClick={onOpenDelivery} data-testid="btn-open-delivery">
          Open Delivery Folder
        </button>
      </div>

      {bundlePath && (
        <div
          style={{ background: "#0d1a28", border: "1px solid #1e3a5f", borderRadius: 6, padding: "8px 12px", marginBottom: 16, fontSize: 11, color: "#4cff91" }}
          data-testid="debug-bundle-path"
        >
          Debug bundle exported: <span style={{ color: "#c5cfe8" }}>{bundlePath}</span>
        </div>
      )}

      {!d && (
        <p style={{ color: "#7888a4", fontSize: 12 }}>
          Run First-Run Diagnostics to inspect native readiness.
        </p>
      )}

      {d && (
        <div data-testid="native-diagnostics-result">
          {/* Build info */}
          <Section title="Build">
            <Row label="Build mode" ok={true} detail={d.build_mode} />
            <Row label="Storage root" ok={true} detail={d.storage_root} />
            <Row label="DB path" ok={d.db_connected} detail={d.db_path} />
          </Section>

          {/* DB */}
          <Section title="Database">
            <Row label="DB connected" ok={d.db_connected} detail={d.db_connected ? "connected" : "not connected"} />
            <Row label="Migrations applied" ok={d.migrations_applied >= 5} detail={`${d.migrations_applied} migration(s)`} />
          </Section>

          {/* Storage folders */}
          <Section title="Storage Folders">
            <Row label="projects/" ok={d.projects_folder_writable} detail={d.projects_folder_writable ? "writable" : "not writable"} />
            <Row label="delivery/" ok={d.delivery_folder_writable} detail={d.delivery_folder_writable ? "writable" : "not writable"} />
            <Row label="debug/" ok={d.debug_folder_writable} detail={d.debug_folder_writable ? "writable" : "not writable"} />
            <Row label="debug bundle dir" ok={true} detail={d.debug_bundle_dir} />
          </Section>

          {/* FFmpeg */}
          <Section title="FFmpeg Sidecars">
            <Row
              label="ffmpeg"
              ok={d.ffmpeg_found}
              warn={!d.ffmpeg_found}
              detail={d.ffmpeg_found ? (d.ffmpeg_path ?? "on PATH") : "not on PATH — sidecar used at runtime"}
            />
            <Row
              label="ffprobe"
              ok={d.ffprobe_found}
              warn={!d.ffprobe_found}
              detail={d.ffprobe_found ? (d.ffprobe_path ?? "on PATH") : "not on PATH — sidecar used at runtime"}
            />
          </Section>

          {/* Credentials (booleans only — no key content) */}
          <Section title="Credentials">
            <Row label="Keychain reachable" ok={d.keychain_reachable} detail={d.keychain_reachable ? "accessible" : "locked or denied"} />
            <Row label="Gemini key" ok={d.gemini_key_present} detail={d.gemini_key_present ? "present in Keychain" : "not saved"} />
            <Row label="Drive connected" ok={d.drive_connected} detail={d.drive_connected ? "OAuth connected" : "not connected"} />
          </Section>

          {/* Delivery */}
          <Section title="Delivery">
            <Row
              label="Last delivery pack"
              ok={d.last_delivery_version !== null}
              warn={d.last_delivery_version === null}
              detail={d.last_delivery_version ?? "none built yet"}
            />
          </Section>
        </div>
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 11, fontWeight: 600, color: "#5a6a8a", textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 4 }}>
        {title}
      </div>
      <div style={{ background: "#0b111c", border: "1px solid #1a2540", borderRadius: 6, padding: "4px 10px" }}>
        {children}
      </div>
    </div>
  );
}
