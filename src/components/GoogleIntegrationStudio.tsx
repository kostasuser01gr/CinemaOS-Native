// Phase AM: Google Integration Studio — read-only summary of Drive OAuth, delivery, API, credits.
// All write/upload/OAuth/sync actions disabled. Safe nav via setActive() only.
// Security: no paid generation, no auto-commit, no OAuth secret display, no upload automation, no gate bypass.
import { useState, useMemo } from "react";
import { useStore, type ModuleKey } from "@store/index";
import type { Shot } from "@lib/db/types";
import type { CreditSummary, DriveStatus } from "@commands/types";
import { MiniKpi, ProgressBar, RouteTag, StatusPill, Thumb } from "./ui/Primitives";

// ── Section catalogue ─────────────────────────────────────────────────────────

const SECTION_DEFS = [
  { key: "drive",    label: "Google Drive",     category: "OAuth",   description: "Drive OAuth connection and upload credentials", navTarget: "assets"    },
  { key: "delivery", label: "Delivery Pack",    category: "Export",  description: "Local delivery pack with clips, captions, renders", navTarget: "delivery" },
  { key: "upload",   label: "Upload & Verify",  category: "Export",  description: "Drive upload status and share link",           navTarget: "delivery"  },
  { key: "api",      label: "Gemini API",        category: "API",     description: "Gemini API key status and available models",   navTarget: "capability" },
  { key: "credits",  label: "Credits & Budget",  category: "API",     description: "Estimated and confirmed token spend",          navTarget: "capability" },
  { key: "mode",     label: "Operation Mode",    category: "System",  description: "Manual Google, API, or Autopilot mode",        navTarget: "capability" },
  { key: "logs",     label: "Integration Logs",  category: "System",  description: "Recent drive, API, and delivery events",       navTarget: "health"    },
] as const;

type SectionKey = (typeof SECTION_DEFS)[number]["key"];

interface SectionData {
  readonly key: SectionKey;
  readonly label: string;
  readonly category: string;
  readonly description: string;
  readonly navTarget: ModuleKey;
  readonly status: string;
  readonly count: number;
  readonly approvedCount: number;
  readonly pct: number;
  readonly detail: string;
}

type FilterOpt = "all" | "ready" | "pending";
const FILTER_OPTS: readonly FilterOpt[] = ["all", "ready", "pending"];

// ── IntegrationCard ───────────────────────────────────────────────────────────

interface CardProps {
  readonly section: SectionData;
  readonly selected: boolean;
  readonly previewShot: Shot | null;
  readonly onSelect: (key: SectionKey) => void;
  readonly onOpen: (target: ModuleKey) => void;
}

function IntegrationCard({ section, selected, previewShot, onSelect, onOpen }: CardProps) {
  return (
    <div className="panel" data-testid="google-integration-card">
      <button
        type="button"
        aria-pressed={selected}
        className={`lib-card-body${selected ? " sel" : ""}`}
        onClick={() => onSelect(section.key)}
      >
        <div className="row">
          <span className="b">{section.label}</span>
          <span className="tcode">{section.category}</span>
        </div>
        <div className="row mt2">
          <StatusPill status={section.status} data-testid="google-integration-status-pill" />
          <span className="dim">{section.detail}</span>
        </div>
        <ProgressBar value={section.pct} data-testid="google-integration-progress" />
        {section.key === "delivery" && previewShot !== null && (
          <div className="row mt4">
            <Thumb code={previewShot.code} data-testid="google-integration-thumb" />
            <RouteTag route={previewShot.route} data-testid="google-integration-route-tag" />
          </div>
        )}
      </button>
      <div className="row mt4 justify-end">
        <button
          type="button"
          className="action"
          data-testid="google-integration-safe-action"
          onClick={() => onOpen(section.navTarget)}
        >
          Open →
        </button>
      </div>
    </div>
  );
}

// ── InspectorPanel ────────────────────────────────────────────────────────────

interface InspectorProps {
  readonly section: SectionData | null;
  readonly driveStatus: DriveStatus | null;
  readonly credits: CreditSummary | null;
  readonly shots: readonly Shot[];
  readonly mode: string;
  readonly onOpen: (target: ModuleKey) => void;
}

function InspectorPanel({ section, driveStatus, credits, shots, mode, onOpen }: InspectorProps) {
  if (section === null) {
    return (
      <div className="panel inspector" data-testid="google-integration-inspector">
        <div className="dim">Select a card to inspect</div>
      </div>
    );
  }

  const approvedShots = shots.filter((sh) => sh.clip_id != null);
  const isDrive = section.key === "drive";
  const isCredits = section.key === "credits";
  const isDelivery = section.key === "delivery" || section.key === "upload";

  return (
    <div className="panel inspector" data-testid="google-integration-inspector">
      <div className="b">{section.label}</div>
      <div className="dim">{section.description}</div>
      <div className="row mt4">
        <StatusPill status={section.status} />
        <span className="dim">{section.detail}</span>
      </div>
      <ProgressBar value={section.pct} />

      {isDrive && driveStatus !== null && (
        <div className="mt4">
          <div className="dim">{driveStatus.connected ? `Email: ${driveStatus.email ?? "—"}` : "Drive not connected"}</div>
          {driveStatus.scopes.length > 0 && (
            <div className="dim">Scopes: {driveStatus.scopes.length}</div>
          )}
        </div>
      )}
      {isDrive && driveStatus === null && (
        <div className="dim mt4">Drive OAuth status unknown — refresh to check</div>
      )}

      {isCredits && credits !== null && (
        <div className="mt4">
          <div className="dim">Estimated: {credits.estimated}</div>
          <div className="dim">Confirmed: {credits.confirmed}</div>
          <div className="dim">Failed: {credits.failed}</div>
          <ProgressBar value={credits.budget ? Math.round((credits.confirmed / credits.budget) * 100) : 0} />
        </div>
      )}

      {isDelivery && approvedShots.slice(0, 3).map((sh) => (
        <div key={sh.id} className="row mt4">
          <Thumb code={sh.code} />
          <RouteTag route={sh.route} />
          <StatusPill status={sh.status} />
          <span className="tcode">{sh.code}</span>
        </div>
      ))}

      {section.key === "mode" && (
        <div className="mt4 dim">
          {mode === "google_api" && "Google API mode — Gemini key required for generation."}
          {mode === "manual_google" && "Manual Google mode — all steps confirmed manually."}
          {mode === "autopilot" && "Autopilot mode — automatic generation enabled."}
        </div>
      )}

      <div className="mt4">
        <button
          type="button"
          className="action"
          data-testid="google-integration-safe-action"
          onClick={() => onOpen(section.navTarget)}
        >
          Open {section.label} →
        </button>
      </div>
    </div>
  );
}

// ── GoogleIntegrationStudio ───────────────────────────────────────────────────

export function GoogleIntegrationStudio() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterOpt>("all");
  const [selectedKey, setSelectedKey] = useState<SectionKey | null>(null);

  const setActive = useStore((s) => s.setActive);
  const driveStatus = useStore((s) => s.driveStatus);
  const deliveryPack = useStore((s) => s.deliveryPack);
  const credits = useStore((s) => s.credits);
  const logs = useStore((s) => s.logs);
  const mode = useStore((s) => s.mode);
  const shots = useStore((s) => s.shots);
  const renders = useStore((s) => s.renders);

  const firstApprovedShot = shots.find((sh) => sh.clip_id != null) ?? null;

  const sections = useMemo<SectionData[]>(() => {
    const driveConnected = driveStatus?.connected === true;
    const packExists = deliveryPack !== null;
    const uploadStatus = deliveryPack?.drive_upload_status ?? "none";
    const uploadDone = uploadStatus === "done";
    const uploadVerified = deliveryPack?.verified_at != null;
    const creditsBudget = credits?.budget ?? 0;
    const creditsUsed = credits?.confirmed ?? 0;
    const creditsPct = creditsBudget > 0 ? Math.round((creditsUsed / creditsBudget) * 100) : 0;
    const integLogs = logs.filter((l) =>
      ["drive", "gemini", "api", "delivery", "oauth"].some(
        (kw) => l.source.toLowerCase().includes(kw) || l.msg.toLowerCase().includes(kw)
      )
    );
    const logOk = integLogs.filter((l) => l.level === "ok").length;
    const logPct = integLogs.length > 0 ? Math.round((logOk / integLogs.length) * 100) : 0;

    return [
      {
        key: "drive",
        label: "Google Drive",
        category: "OAuth",
        description: "Drive OAuth connection and upload credentials",
        navTarget: "assets",
        status: driveConnected ? "approved" : "pending",
        count: 1,
        approvedCount: driveConnected ? 1 : 0,
        pct: driveConnected ? 100 : 0,
        detail: driveConnected ? (driveStatus?.email ?? "Connected") : "Not connected",
      },
      {
        key: "delivery",
        label: "Delivery Pack",
        category: "Export",
        description: "Local delivery pack with clips, captions, renders",
        navTarget: "delivery",
        status: packExists ? (uploadDone ? "approved" : "queued") : "pending",
        count: deliveryPack?.files.length ?? 0,
        approvedCount: uploadDone ? (deliveryPack?.files.length ?? 0) : 0,
        pct: packExists ? (uploadDone ? 100 : 50) : 0,
        detail: packExists ? `v${deliveryPack!.version} — ${deliveryPack!.files.length} files` : "No pack built",
      },
      {
        key: "upload",
        label: "Upload & Verify",
        category: "Export",
        description: "Drive upload status and share link",
        navTarget: "delivery",
        status: uploadVerified ? "approved" : (uploadDone ? "queued" : "pending"),
        count: 1,
        approvedCount: uploadVerified ? 1 : 0,
        pct: uploadVerified ? 100 : (uploadDone ? 75 : 0),
        detail: uploadVerified ? "Verified on Drive" : (uploadDone ? "Uploaded, not verified" : "Not uploaded"),
      },
      {
        key: "api",
        label: "Gemini API",
        category: "API",
        description: "Gemini API key status and available models",
        navTarget: "capability",
        status: mode === "google_api" ? "approved" : "queued",
        count: 1,
        approvedCount: mode === "google_api" ? 1 : 0,
        pct: mode === "google_api" ? 100 : 0,
        detail: mode === "google_api" ? "API mode active" : `Mode: ${mode}`,
      },
      {
        key: "credits",
        label: "Credits & Budget",
        category: "API",
        description: "Estimated and confirmed token spend",
        navTarget: "capability",
        status: credits !== null ? "queued" : "pending",
        count: creditsBudget,
        approvedCount: creditsUsed,
        pct: creditsPct,
        detail: credits !== null ? `${creditsUsed} / ${creditsBudget} credits` : "Credits not loaded",
      },
      {
        key: "mode",
        label: "Operation Mode",
        category: "System",
        description: "Manual Google, API, or Autopilot mode",
        navTarget: "capability",
        status: "approved",
        count: 1,
        approvedCount: 1,
        pct: 100,
        detail: mode === "google_api" ? "Google API" : mode === "autopilot" ? "Autopilot" : "Manual Google",
      },
      {
        key: "logs",
        label: "Integration Logs",
        category: "System",
        description: "Recent drive, API, and delivery events",
        navTarget: "health",
        status: integLogs.length > 0 ? "queued" : "pending",
        count: integLogs.length,
        approvedCount: logOk,
        pct: logPct,
        detail: integLogs.length > 0 ? `${integLogs.length} events` : "No integration events",
      },
    ];
  }, [driveStatus, deliveryPack, credits, logs, mode]);

  const selectedSection = sections.find((s) => s.key === selectedKey) ?? null;
  const totalApproved = shots.filter((sh) => sh.clip_id != null).length;
  const creditUsed = credits?.confirmed ?? 0;

  const q = query.toLowerCase();
  const filtered = sections.filter((s) => {
    const matchQuery =
      q === "" ||
      s.label.toLowerCase().includes(q) ||
      s.description.toLowerCase().includes(q) ||
      s.category.toLowerCase().includes(q);
    const matchFilter =
      filter === "all" ||
      (filter === "ready" && s.status === "approved") ||
      (filter === "pending" && s.status === "pending");
    return matchQuery && matchFilter;
  });

  const isEmpty = filtered.length === 0;

  function handleOpen(target: ModuleKey) {
    setActive(target);
  }

  function handleSelect(key: SectionKey) {
    setSelectedKey((prev) => (prev === key ? null : key));
  }

  return (
    <div className="module-root" data-testid="google-integration-studio">
      <div className="module-header">
        <span className="module-title">Google Integration</span>
        <div className="row gap4">
          <button type="button" disabled className="action">Connect Google</button>
          <button type="button" disabled className="action">Start OAuth</button>
          <button type="button" disabled className="action">Upload to Drive</button>
          <button type="button" disabled className="action">Verify Drive</button>
          <button type="button" disabled className="action">Sync</button>
          <button type="button" disabled className="action">Refresh Token</button>
          <button type="button" disabled className="action">Publish</button>
          <button type="button" disabled className="action">Export Delivery</button>
        </div>
      </div>

      <div className="kpi-row" data-testid="google-integration-kpis">
        <MiniKpi lab="Drive" val={driveStatus?.connected ? "connected" : "offline"} warn={!driveStatus?.connected} />
        <MiniKpi lab="Credits" val={String(creditUsed)} good={creditUsed > 0} />
        <MiniKpi lab="Renders" val={String(renders.length)} />
        <MiniKpi lab="Approved Clips" val={String(totalApproved)} good={totalApproved > 0} />
      </div>

      <div className="controls-row">
        <label htmlFor="gi-search" className="sr-only">Search integration sections</label>
        <input
          id="gi-search"
          type="search"
          placeholder="Search integration…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="google-integration-search"
          className="search-input"
        />
        <div className="seg" data-testid="google-integration-filter">
          {FILTER_OPTS.map((opt) => (
            <button
              key={opt}
              type="button"
              aria-pressed={filter === opt}
              className={`seg-btn${filter === opt ? " active" : ""}`}
              onClick={() => setFilter(opt)}
            >
              {opt.charAt(0).toUpperCase() + opt.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="two-col">
        <div className="panel" data-testid="google-integration-grid">
          {isEmpty && (
            <div className="empty-state" data-testid="google-integration-empty">
              No integration sections match your filter.
            </div>
          )}
          {filtered.length > 0 && (
            <div className="card-grid">
              {filtered.map((section) => (
                <IntegrationCard
                  key={section.key}
                  section={section}
                  selected={selectedKey === section.key}
                  previewShot={section.key === "delivery" ? firstApprovedShot : null}
                  onSelect={handleSelect}
                  onOpen={handleOpen}
                />
              ))}
            </div>
          )}
        </div>
        <InspectorPanel
          section={selectedSection}
          driveStatus={driveStatus}
          credits={credits}
          shots={shots}
          mode={mode}
          onOpen={handleOpen}
        />
      </div>
    </div>
  );
}
