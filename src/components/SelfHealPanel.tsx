// SelfHealPanel.tsx — Phase B: Self-Heal + Health Checks UI module.
// Shows live system health, runs diagnose/self-heal/asset-scan, and displays
// repair reports. All UI actions go through the Zustand store actions.

import { useState, useEffect } from "react";
import { useStore } from "@store/index";

export function SelfHealPanelModule() {
  const {
    health,
    healReports, assetHealth, diagResult, healResult,
    diagnoseProject, selfHealProject, scanAssetHealth, loadHealReports,
  } = useStore();

  const [diagnosing, setDiagnosing] = useState(false);
  const [healing, setHealing] = useState(false);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    loadHealReports().catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function onDiagnose() {
    setDiagnosing(true);
    try { await diagnoseProject(); } finally { setDiagnosing(false); }
  }

  async function onHeal() {
    setHealing(true);
    try { await selfHealProject(); } finally { setHealing(false); }
  }

  async function onScan() {
    setScanning(true);
    try { await scanAssetHealth(); } finally { setScanning(false); }
  }

  return (
    <div style={{ padding: "20px 24px" }} data-testid="system-health-panel">
      <h1 style={{ fontSize: 16, fontWeight: 700, color: "#e8ecf4", margin: "0 0 16px" }}>
        System Health
      </h1>

      {/* Health status bar */}
      <div style={{ display: "flex", gap: 12, marginBottom: 16, fontSize: 12, color: "#9ba8c0" }}>
        <span data-testid="health-db">
          <span style={{ color: health?.db_connected ? "#4cff91" : "#ff4c6a" }}>●</span>
          {" DB"}
        </span>
        <span data-testid="health-ffmpeg">
          <span style={{ color: health?.ffmpeg.found ? "#4cff91" : "#ffb84c" }}>●</span>
          {health?.ffmpeg.found ? " FFmpeg" : " FFmpeg (sim)"}
        </span>
        <span data-testid="health-ffprobe">
          <span style={{ color: health?.ffprobe.found ? "#4cff91" : "#ffb84c" }}>●</span>
          {" ffprobe"}
        </span>
      </div>

      {/* Action buttons */}
      <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
        <button
          data-testid="btn-diagnose"
          onClick={onDiagnose}
          disabled={diagnosing}
          style={{ padding: "6px 14px", background: "#1e2438", border: "1px solid #3a4060",
            color: "#e8ecf4", borderRadius: 6, cursor: diagnosing ? "wait" : "pointer" }}
        >
          {diagnosing ? "Diagnosing…" : "Run Diagnose"}
        </button>
        <button
          data-testid="btn-self-heal"
          onClick={onHeal}
          disabled={healing}
          style={{ padding: "6px 14px", background: "#1e2438", border: "1px solid #3a4060",
            color: "#e8ecf4", borderRadius: 6, cursor: healing ? "wait" : "pointer" }}
        >
          {healing ? "Healing…" : "Run Self-Heal"}
        </button>
        <button
          data-testid="btn-scan-assets"
          onClick={onScan}
          disabled={scanning}
          style={{ padding: "6px 14px", background: "#1e2438", border: "1px solid #3a4060",
            color: "#e8ecf4", borderRadius: 6, cursor: scanning ? "wait" : "pointer" }}
        >
          {scanning ? "Scanning…" : "Scan Assets"}
        </button>
      </div>

      {/* Diagnose result */}
      {diagResult && (
        <div
          data-testid="diagnose-result"
          style={{ background: "#131828", border: "1px solid #3a4060", borderRadius: 8,
            padding: "12px 16px", marginBottom: 16 }}
        >
          <div style={{ color: "#9ba8c0", fontSize: 11, marginBottom: 6 }}>DIAGNOSIS</div>
          <div style={{ color: "#e8ecf4", fontSize: 13 }}>
            <span data-testid="diagnose-issue-count" style={{ fontWeight: 700 }}>
              {diagResult.total}
            </span>
            {" issues found — "}
            <span data-testid="diagnose-fixable-count">{diagResult.fixable}</span>
            {" fixable"}
          </div>
          <ul style={{ margin: "8px 0 0", padding: "0 0 0 16px", fontSize: 12, color: "#9ba8c0" }}>
            {diagResult.issues.map((iss, i) => (
              <li
                key={`${iss.kind}-${i}`}
                data-testid={`diagnose-issue-${iss.kind}-${i}`}
                style={{ marginBottom: 4 }}
              >
                <span style={{ color: iss.severity === "error" ? "#ff4c6a" : "#ffb84c" }}>
                  [{iss.severity}]
                </span>
                {" "}{iss.detail}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Self-heal result */}
      {healResult && (
        <div
          data-testid="heal-report"
          style={{ background: "#131828", border: "1px solid #3a4060", borderRadius: 8,
            padding: "12px 16px", marginBottom: 16 }}
        >
          <div style={{ color: "#9ba8c0", fontSize: 11, marginBottom: 6 }}>SELF-HEAL REPORT</div>
          <div style={{ color: "#e8ecf4", fontSize: 13, marginBottom: 6 }}>
            {"Fixed: "}<strong>{healResult.fixed}</strong>
            {"  Skipped: "}{healResult.skipped}
            {"  Failed: "}{healResult.failed}
          </div>
          <div style={{ fontSize: 12, color: "#9ba8c0", marginBottom: 8 }}>
            {"Snapshot: "}
            <span data-testid="heal-snapshot-id" style={{ color: "#6b8cff" }}>
              {healResult.snapshot_id}
            </span>
          </div>
          <ul style={{ margin: 0, padding: "0 0 0 16px", fontSize: 12, color: "#9ba8c0" }}>
            {healResult.repairs.map((rep, i) => (
              <li
                key={`${rep.kind}-${i}`}
                data-testid={`heal-repair-${rep.kind.replace(/_/g, "-")}`}
                style={{ marginBottom: 4 }}
              >
                <span style={{
                  color: rep.status === "fixed" ? "#4cff91"
                       : rep.status === "failed" ? "#ff4c6a" : "#ffb84c",
                }}>
                  [{rep.status}]
                </span>
                {" "}{rep.detail}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Asset health */}
      {assetHealth.length > 0 && (
        <div
          style={{ background: "#131828", border: "1px solid #3a4060", borderRadius: 8,
            padding: "12px 16px", marginBottom: 16 }}
        >
          <div style={{ color: "#9ba8c0", fontSize: 11, marginBottom: 6 }}>ASSET HEALTH</div>
          <div style={{ color: "#e8ecf4", fontSize: 13, marginBottom: 6 }}>
            <span data-testid="asset-health-count" style={{ fontWeight: 700 }}>
              {assetHealth.length}
            </span>
            {" assets scanned"}
          </div>
          <ul style={{ margin: 0, padding: "0 0 0 16px", fontSize: 12, color: "#9ba8c0" }}>
            {assetHealth.slice(0, 8).map((a) => (
              <li key={a.asset_id} data-testid={`asset-health-${a.asset_id}`} style={{ marginBottom: 2 }}>
                {a.asset_id}
                {": "}
                <span style={{ color: a.file_exists ? "#4cff91" : "#ff4c6a" }}>
                  {a.file_exists ? "exists" : "missing"}
                </span>
                {a.is_orphaned ? <span style={{ color: "#ffb84c" }}> (orphaned)</span> : null}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Previous reports */}
      {healReports.length > 0 && (
        <div
          style={{ background: "#131828", border: "1px solid #3a4060", borderRadius: 8,
            padding: "12px 16px" }}
        >
          <div style={{ color: "#9ba8c0", fontSize: 11, marginBottom: 6 }}>PREVIOUS REPORTS</div>
          <ul style={{ margin: 0, padding: "0 0 0 16px", fontSize: 12, color: "#9ba8c0" }}>
            {healReports.slice(0, 5).map((rep) => (
              <li key={rep.id} data-testid={`heal-report-row-${rep.id}`} style={{ marginBottom: 4 }}>
                <span style={{ color: "#6b8cff" }}>{rep.trigger}</span>
                {" — fixed: "}{rep.issues_fixed}/{rep.issues_found}
                <span style={{ marginLeft: 8, color: "#4a5270" }}>
                  {rep.created_at.slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
