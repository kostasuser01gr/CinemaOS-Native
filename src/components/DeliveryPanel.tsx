// DeliveryPanel.tsx — Delivery Center for CinemaOS Native (Phase D).
// Three sections: local delivery pack, Drive OAuth status, upload & verify.
// Uses the existing cool-noir style. No redesign.

import { useState, useEffect } from "react";
import { useStore } from "@store/index";
import api from "@commands/index";

const REQUIRED_FILES = [
  "final.mp4", "captions.srt", "process_note.md", "prompt_log.md",
  "shot_list.json", "qa_report.json", "security_audit.json",
  "cost_audit.json", "render_metadata.json", "submission_readme.md",
];

// ---------------------------------------------------------------------------
// DeliveryPanelModule
// ---------------------------------------------------------------------------

export function DeliveryPanelModule() {
  const {
    project, deliveryPack, driveStatus,
    buildDeliveryPack, refreshDeliveryStatus, refreshDriveStatus,
    disconnectDrive, uploadDeliveryPack, verifyUpload,
  } = useStore();

  const [building, setBuilding] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);

  useEffect(() => {
    if (!project) return;
    refreshDeliveryStatus();
    refreshDriveStatus();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id]);

  async function handleBuild() {
    if (!project || building) return;
    setBuilding(true);
    try { await buildDeliveryPack(); } finally { setBuilding(false); }
  }

  async function handleOpen() {
    if (!project) return;
    setOpenError(null);
    try {
      await api.delivery.openFolder(project.id);
    } catch (e) {
      setOpenError(String(e));
    }
  }

  async function handleConnect() {
    if (!project || connecting) return;
    setConnecting(true);
    try {
      const result = await api.driveOAuth.start().catch(() => null);
      if (result?.auth_url) {
        // In Tauri: would open the browser. In test/mock: mock handles connect.
      }
      // For mock/test: trigger the mock-connected flow via status check.
      await refreshDriveStatus();
    } finally {
      setConnecting(false);
    }
  }

  async function handleDisconnect() {
    await disconnectDrive();
  }

  async function handleUpload() {
    if (!project || !deliveryPack || uploading) return;
    setUploading(true);
    try { await uploadDeliveryPack(deliveryPack.pack_id); } finally { setUploading(false); }
  }

  async function handleVerify() {
    if (!project || !deliveryPack || verifying) return;
    setVerifying(true);
    try { await verifyUpload(deliveryPack.pack_id); } finally { setVerifying(false); }
  }

  async function handleCopyLink() {
    if (!deliveryPack?.share_link) return;
    await navigator.clipboard.writeText(deliveryPack.share_link).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const driveConnected = driveStatus?.connected ?? false;
  const uploadStatus = deliveryPack?.drive_upload_status ?? "none";
  const shareLink = deliveryPack?.share_link ?? null;

  return (
    <div
      data-testid="delivery-panel"
      style={{
        display: "flex", flexDirection: "column", height: "100%",
        background: "#0f1420", color: "#e8ecf4",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      {/* header */}
      <div style={{
        display: "flex", alignItems: "center", gap: 10,
        padding: "14px 20px",
        borderBottom: "1px solid rgba(255,255,255,0.07)",
        background: "#141927",
      }}>
        <h1 style={{ fontWeight: 700, fontSize: 15, flex: 1, margin: 0 }}>Delivery Center</h1>
        {deliveryPack && (
          <span
            data-testid="delivery-pack-version"
            style={{
              fontSize: 11, fontWeight: 700, letterSpacing: "0.06em",
              color: "#3dd6f5",
              background: "rgba(61,214,245,0.12)",
              padding: "3px 8px", borderRadius: 4,
            }}
          >
            {deliveryPack.version}
          </span>
        )}
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>

        {/* ---- Section 1: Local Delivery Pack ---- */}
        <Section title="Local Delivery Pack">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            <button
              className="btn sm pri"
              data-testid="btn-build-delivery-pack"
              onClick={handleBuild}
              disabled={building || !project}
            >
              {building ? "Building…" : "Build Delivery Pack"}
            </button>
            <button
              className="btn sm"
              data-testid="btn-open-delivery-folder"
              onClick={handleOpen}
              disabled={!deliveryPack}
            >
              Open Folder
            </button>
          </div>

          {openError && (
            <div style={{ fontSize: 11, color: "#ff4d4d", marginBottom: 8 }}>{openError}</div>
          )}

          {deliveryPack ? (
            <div
              data-testid="delivery-pack-files"
              style={{ display: "flex", flexDirection: "column", gap: 4 }}
            >
              <div style={{ fontSize: 11, color: "rgba(232,236,244,0.5)", marginBottom: 4 }}>
                {deliveryPack.files.filter((f) => f.present).length}/{REQUIRED_FILES.length} files ready
                &nbsp;·&nbsp;{deliveryPack.created_at.slice(0, 10)}
              </div>
              {REQUIRED_FILES.map((name) => {
                const f = deliveryPack.files.find((x) => x.filename === name);
                const present = f?.present ?? false;
                return (
                  <div
                    key={name}
                    style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11 }}
                  >
                    <span style={{ color: present ? "#4ade80" : "rgba(232,236,244,0.3)", fontSize: 10 }}>
                      {present ? "✓" : "○"}
                    </span>
                    <span style={{ color: present ? "#e8ecf4" : "rgba(232,236,244,0.4)" }}>{name}</span>
                    {f?.size_bytes != null && (
                      <span style={{ color: "rgba(232,236,244,0.3)", marginLeft: "auto" }}>
                        {formatBytes(f.size_bytes)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyHint>No delivery pack yet. Click <strong>Build Delivery Pack</strong> to assemble one.</EmptyHint>
          )}
        </Section>

        {/* ---- Section 2: Google Drive OAuth ---- */}
        <Section title="Google Drive">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            {driveConnected ? (
              <button
                className="btn sm"
                data-testid="btn-disconnect-drive"
                onClick={handleDisconnect}
              >
                Disconnect Drive
              </button>
            ) : (
              <button
                className="btn sm pri"
                data-testid="btn-connect-drive"
                onClick={handleConnect}
                disabled={connecting}
              >
                {connecting ? "Connecting…" : "Connect Google Drive"}
              </button>
            )}
          </div>

          <div data-testid="drive-status">
            {driveConnected ? (
              <div
                data-testid="drive-status-connected"
                style={{ fontSize: 12, color: "#4ade80" }}
              >
                Connected{driveStatus?.email ? ` · ${driveStatus.email}` : ""}
              </div>
            ) : (
              <div
                data-testid="drive-status-disconnected"
                style={{ fontSize: 12, color: "rgba(232,236,244,0.4)" }}
              >
                Not connected
              </div>
            )}
            {!driveConnected && (
              <div
                data-testid="drive-manual-fallback"
                style={{
                  marginTop: 8, fontSize: 11, color: "rgba(232,236,244,0.5)",
                  lineHeight: 1.5,
                }}
              >
                Drive OAuth unavailable — delivery pack still builds locally.
                Open the delivery folder and upload files manually.
              </div>
            )}
          </div>
        </Section>

        {/* ---- Section 3: Upload & Verify ---- */}
        <Section title="Upload & Verify">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
            <button
              className="btn sm pri"
              data-testid="btn-upload-delivery-pack"
              onClick={handleUpload}
              disabled={uploading || !deliveryPack || !driveConnected}
            >
              {uploading ? "Uploading…" : "Upload Delivery Pack"}
            </button>
            <button
              className="btn sm"
              data-testid="btn-verify-upload"
              onClick={handleVerify}
              disabled={verifying || !deliveryPack || uploadStatus === "none"}
            >
              {verifying ? "Verifying…" : "Verify Upload"}
            </button>
            {shareLink && (
              <button
                className="btn sm"
                data-testid="btn-copy-share-link"
                onClick={handleCopyLink}
              >
                {copied ? "Copied!" : "Copy Share Link"}
              </button>
            )}
          </div>

          <UploadStatusBadge status={uploadStatus} />

          {shareLink && (
            <div
              data-testid="share-link"
              style={{
                marginTop: 8, fontSize: 11,
                color: "#3dd6f5",
                wordBreak: "break-all",
              }}
            >
              {shareLink}
            </div>
          )}

          {!driveConnected && (
            <div
              style={{ fontSize: 11, color: "rgba(232,236,244,0.4)", marginTop: 6 }}
            >
              Connect Google Drive above to enable upload.
            </div>
          )}
        </Section>

      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Small layout helpers (no separate files — panel is self-contained)
// ---------------------------------------------------------------------------

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{
      background: "rgba(255,255,255,0.03)",
      border: "1px solid rgba(255,255,255,0.07)",
      borderRadius: 8,
      padding: "12px 14px",
    }}>
      <div style={{
        fontSize: 11, fontWeight: 700, letterSpacing: "0.07em",
        textTransform: "uppercase", color: "rgba(232,236,244,0.5)",
        marginBottom: 10,
      }}>
        {title}
      </div>
      {children}
    </div>
  );
}

function EmptyHint({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      fontSize: 11, color: "rgba(232,236,244,0.4)", lineHeight: 1.6,
    }}>
      {children}
    </div>
  );
}

function UploadStatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; color: string }> = {
    none:      { label: "Not uploaded",   color: "rgba(232,236,244,0.35)" },
    uploading: { label: "Uploading…",     color: "#f5a623" },
    done:      { label: "Uploaded ✓",     color: "#4ade80" },
    partial:   { label: "Partial upload", color: "#f5a623" },
    failed:    { label: "Upload failed",  color: "#ff4d4d" },
  };
  const s = map[status] ?? map["none"];
  return (
    <div
      data-testid="upload-status"
      style={{ fontSize: 12, color: s.color, fontWeight: 600 }}
    >
      {s.label}
    </div>
  );
}

function formatBytes(b: number): string {
  if (b === 0) return "0 B";
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}
