import { useState, useEffect } from "react";
import { useStore } from "@store/index";
import type { AIDraftArtifact, AIDraftVersion, AIDraftReviewEvent, DiffRow, AICommitPlanResult, AICommitApplyResult, AICommitRevertResult, AICommitAuditPack, AICommitQueueRow, AICommitResolutionSuggestion, AICommitMergeGroupResult, AICommitHealthCheck, AICommitFailureReplay, AICommitBlockerExplanation, ReleaseReadinessCheck, ReleaseManifest, ReleaseRunbook, ReleaseRecoveryDrill, ReleaseGateDecision, ReleaseBlockerExplanation, ReleaseControlReport, ReleaseCandidateRun, ReleaseCandidateCheckResult, ReleaseCandidateApproval, ReleaseCandidateBlockerExplanation, ReleaseCandidateReport } from "@commands/types";

const ARTIFACT_TYPES = [
  { key: "scene_plan",       label: "Scene Plan"       },
  { key: "prompt_pack",      label: "Prompt Pack"      },
  { key: "character_bible",  label: "Character Bible"  },
  { key: "location_bible",   label: "Location Bible"   },
  { key: "qa_suggestions",   label: "QA Suggestions"   },
] as const;

const STATUS_COLORS: Record<string, string> = {
  draft:     "#6e7891",
  approved:  "#3b82f6",
  rejected:  "#ef4444",
  committed: "#22c55e",
};

const DETAIL_TABS = ["Content", "Versions", "Timeline", "Diff", "Preview", "Commit", "Queue", "Merge", "Observability", "Release"] as const;
type DetailTab = typeof DETAIL_TABS[number];

function opBorderColor(opType: string): string {
  if (opType === "insert") return "#22c55e";
  if (opType === "update") return "#3b82f6";
  if (opType === "conflict") return "#ef4444";
  return "#6e7891";
}

function Badge({ status }: { status: string }) {
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, letterSpacing: 1,
      padding: "2px 6px", borderRadius: 4,
      background: STATUS_COLORS[status] ?? "#6e7891",
      color: "#fff", textTransform: "uppercase",
    }}>
      {status}
    </span>
  );
}

function TypeBadge({ type }: { type: string }) {
  return (
    <span style={{
      fontSize: 10, fontWeight: 600, letterSpacing: 0.5,
      padding: "2px 6px", borderRadius: 4,
      background: "#1e2230", color: "#8b9fc7", border: "1px solid #2e3450",
    }}>
      {type.replace(/_/g, " ")}
    </span>
  );
}

function DraftRow({ draft, selected, onSelect }: {
  draft: AIDraftArtifact;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      data-testid={`draft-row-${draft.id}`}
      onClick={onSelect}
      style={{
        width: "100%", textAlign: "left", padding: "10px 14px",
        background: selected ? "#1a1f2e" : "transparent",
        border: "none", borderBottom: "1px solid #1a1f2e",
        cursor: "pointer", display: "flex", flexDirection: "column", gap: 4,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <TypeBadge type={draft.artifact_type} />
        <Badge status={draft.status} />
      </div>
      <div style={{ fontSize: 13, color: "#c8d0e4", fontWeight: 600 }}>
        {draft.title || "(untitled)"}
      </div>
      <div style={{ fontSize: 11, color: "#6e7891" }}>
        {draft.model || "unknown model"} · {draft.created_at.slice(0, 10)}
      </div>
    </button>
  );
}

// ---- Content tab (original detail view) ----

function ContentTab({ draft, onApprove, onReject, onCommit }: {
  draft: AIDraftArtifact;
  onApprove: () => void;
  onReject: (reason?: string) => void;
  onCommit: () => void;
}) {
  const [rejectReason, setRejectReason] = useState("");
  const errors: string[] = (() => {
    try { return JSON.parse(draft.validation_errors_json) as string[]; } catch { return []; }
  })();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <TypeBadge type={draft.artifact_type} />
        <Badge status={draft.status} />
        <span style={{ fontSize: 11, color: "#6e7891" }}>v{draft.schema_version}</span>
      </div>

      <div style={{ fontSize: 15, fontWeight: 700, color: "#e8ecf4" }}>{draft.title || "(untitled)"}</div>
      <div style={{ fontSize: 11, color: "#6e7891" }}>
        ID: {draft.id} · Model: {draft.model || "—"} · {draft.created_at}
      </div>

      {errors.length > 0 && (
        <div data-testid="draft-validation-errors" style={{ background: "#2a1a1a", borderRadius: 6, padding: "8px 12px" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#ef4444", marginBottom: 4 }}>Validation errors</div>
          {errors.map((e) => <div key={e} style={{ fontSize: 11, color: "#f87171" }}>• {e}</div>)}
        </div>
      )}

      <div style={{ fontSize: 11, fontWeight: 700, color: "#8b9fc7", textTransform: "uppercase", letterSpacing: 1 }}>Content JSON</div>
      <pre data-testid="draft-content-json" style={{
        background: "#0d0f1a", borderRadius: 6, padding: "10px 12px",
        fontSize: 11, color: "#c8d0e4", overflowX: "auto", maxHeight: 260,
        margin: 0, border: "1px solid #1e2230",
      }}>
        {JSON.stringify(JSON.parse(draft.content_json || "{}"), null, 2)}
      </pre>

      {draft.status === "draft" && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            data-testid="btn-approve-draft"
            onClick={onApprove}
            style={{ padding: "6px 14px", background: "#3b82f6", border: "none", borderRadius: 6, color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 12 }}
          >
            Approve
          </button>
          <input
            placeholder="Reject reason (optional)"
            value={rejectReason}
            onChange={e => setRejectReason(e.target.value)}
            data-testid="input-reject-reason"
            style={{ flex: 1, minWidth: 120, padding: "6px 10px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 6, color: "#c8d0e4", fontSize: 12 }}
          />
          <button
            data-testid="btn-reject-draft"
            onClick={() => onReject(rejectReason || undefined)}
            style={{ padding: "6px 14px", background: "#ef4444", border: "none", borderRadius: 6, color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 12 }}
          >
            Reject
          </button>
        </div>
      )}

      {draft.status === "approved" && (
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button
            data-testid="btn-commit-draft"
            onClick={onCommit}
            style={{ padding: "6px 16px", background: "#22c55e", border: "none", borderRadius: 6, color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 12 }}
          >
            Commit to Project
          </button>
          <button
            data-testid="btn-reject-approved-draft"
            onClick={() => onReject(undefined)}
            style={{ padding: "6px 14px", background: "#ef4444", border: "none", borderRadius: 6, color: "#fff", fontWeight: 700, cursor: "pointer", fontSize: 12 }}
          >
            Reject
          </button>
        </div>
      )}

      {(draft.status === "committed" || draft.status === "rejected") && (
        <div style={{ fontSize: 12, color: "#6e7891" }}>
          {draft.status === "committed" ? `Committed at ${draft.committed_at ?? "—"}` : "Rejected — cannot commit."}
        </div>
      )}
    </div>
  );
}

// ---- Versions tab ----

function VersionsTab({ draft, versions, onRollback, onFork, onDuplicate }: {
  draft: AIDraftArtifact;
  versions: AIDraftVersion[];
  onRollback: (versionId: string) => void;
  onFork: () => void;
  onDuplicate: () => void;
}) {
  return (
    <div data-testid="draft-versions-tab" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <button
          data-testid="btn-fork-draft"
          onClick={onFork}
          style={{ padding: "5px 12px", background: "#1e2f54", border: "1px solid #3b82f6", borderRadius: 6, color: "#93c5fd", fontWeight: 700, cursor: "pointer", fontSize: 11 }}
        >
          Fork
        </button>
        <button
          data-testid="btn-duplicate-draft"
          onClick={onDuplicate}
          style={{ padding: "5px 12px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 6, color: "#8b9fc7", fontWeight: 700, cursor: "pointer", fontSize: 11 }}
        >
          Duplicate
        </button>
      </div>

      {versions.length === 0 ? (
        <div style={{ fontSize: 12, color: "#6e7891" }}>No versions yet.</div>
      ) : (
        versions.map((v) => (
          <div
            key={v.id}
            data-testid={`version-row-${v.id}`}
            style={{ background: "#0d0f1a", borderRadius: 6, padding: "10px 12px", border: "1px solid #1e2230" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#c8d0e4" }}>v{v.version_number}</span>
              <span style={{ fontSize: 10, color: "#6e7891", background: "#1e2230", padding: "2px 6px", borderRadius: 4 }}>
                {v.source}
              </span>
            </div>
            <div style={{ fontSize: 11, color: "#6e7891", marginTop: 4 }}>
              {v.created_at.slice(0, 19).replace("T", " ")} · hash {v.content_hash}
            </div>
            {v.notes && <div style={{ fontSize: 11, color: "#8b9fc7", marginTop: 4 }}>{v.notes}</div>}
            {draft.status !== "committed" && (
              <button
                data-testid={`btn-rollback-${v.id}`}
                onClick={() => onRollback(v.id)}
                style={{ marginTop: 8, padding: "4px 10px", background: "#2a1a1a", border: "1px solid #ef4444", borderRadius: 5, color: "#f87171", fontWeight: 700, cursor: "pointer", fontSize: 11 }}
              >
                Rollback to v{v.version_number}
              </button>
            )}
          </div>
        ))
      )}
    </div>
  );
}

// ---- Timeline tab ----

const EVENT_COLORS: Record<string, string> = {
  created: "#6e7891", approved: "#3b82f6", rejected: "#ef4444",
  committed: "#22c55e", edited: "#f59e0b", forked: "#8b5cf6",
  rollback: "#ec4899", note_added: "#14b8a6", status_changed: "#6366f1",
};

function TimelineTab({ events, draftId, onAddNote, onLoad }: {
  events: AIDraftReviewEvent[];
  draftId: string;
  onAddNote: (note: string) => Promise<void>;
  onLoad: (id: string) => void;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!note.trim()) return;
    setBusy(true);
    try { await onAddNote(note.trim()); setNote(""); onLoad(draftId); }
    finally { setBusy(false); }
  };

  return (
    <div data-testid="draft-timeline-tab" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 6 }}>
        <input
          data-testid="input-review-note"
          placeholder="Add review note…"
          value={note}
          onChange={e => setNote(e.target.value)}
          style={{ flex: 1, padding: "5px 10px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 6, color: "#c8d0e4", fontSize: 12 }}
        />
        <button
          data-testid="btn-add-review-note"
          onClick={submit}
          disabled={busy || !note.trim()}
          style={{ padding: "5px 12px", background: "#3b82f6", border: "none", borderRadius: 6, color: "#fff", fontWeight: 700, cursor: busy ? "not-allowed" : "pointer", fontSize: 12 }}
        >
          Add
        </button>
      </div>

      {events.length === 0 ? (
        <div style={{ fontSize: 12, color: "#6e7891" }}>No events yet.</div>
      ) : (
        [...events].reverse().map((ev) => (
          <div key={ev.id} data-testid={`event-row-${ev.id}`} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
            <div style={{
              width: 8, height: 8, borderRadius: "50%", marginTop: 4, flexShrink: 0,
              background: EVENT_COLORS[ev.event_type] ?? "#6e7891",
            }} />
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#c8d0e4" }}>{ev.event_type}</div>
              {ev.message && <div style={{ fontSize: 11, color: "#8b9fc7" }}>{ev.message}</div>}
              <div style={{ fontSize: 10, color: "#6e7891" }}>
                {ev.actor} · {ev.created_at.slice(0, 19).replace("T", " ")}
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

// ---- Diff tab ----

const CHANGE_COLORS = { added: "#22c55e", removed: "#ef4444", changed: "#f59e0b" };

function DiffTab({ versions, draftId, onDiff, diffResult }: {
  versions: AIDraftVersion[];
  draftId: string;
  onDiff: (draftId: string, leftId: string, rightId: string) => Promise<void>;
  diffResult: import("@commands/types").DiffResult | null;
}) {
  const [leftId, setLeftId] = useState("");
  const [rightId, setRightId] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!leftId || !rightId) return;
    setBusy(true);
    try { await onDiff(draftId, leftId, rightId); }
    finally { setBusy(false); }
  };

  return (
    <div data-testid="draft-diff-tab" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
        <select
          data-testid="select-diff-left"
          value={leftId}
          onChange={e => setLeftId(e.target.value)}
          style={{ flex: 1, minWidth: 100, padding: "5px 8px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 6, color: "#c8d0e4", fontSize: 12 }}
        >
          <option value="">Left version…</option>
          {versions.map(v => <option key={v.id} value={v.id}>v{v.version_number} ({v.source})</option>)}
        </select>
        <select
          data-testid="select-diff-right"
          value={rightId}
          onChange={e => setRightId(e.target.value)}
          style={{ flex: 1, minWidth: 100, padding: "5px 8px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 6, color: "#c8d0e4", fontSize: 12 }}
        >
          <option value="">Right version…</option>
          {versions.map(v => <option key={v.id} value={v.id}>v{v.version_number} ({v.source})</option>)}
        </select>
        <button
          data-testid="btn-run-diff"
          onClick={run}
          disabled={busy || !leftId || !rightId}
          style={{ padding: "5px 12px", background: "#3b82f6", border: "none", borderRadius: 6, color: "#fff", fontWeight: 700, cursor: busy ? "not-allowed" : "pointer", fontSize: 12 }}
        >
          Diff
        </button>
      </div>

      {diffResult && (
        <div>
          <div style={{ fontSize: 11, color: "#6e7891", marginBottom: 6 }}>
            {diffResult.total_rows} change{diffResult.total_rows !== 1 ? "s" : ""}
            {diffResult.truncated ? " (truncated at 500)" : ""}
          </div>
          {diffResult.rows.length === 0 ? (
            <div data-testid="diff-no-changes" style={{ fontSize: 12, color: "#22c55e" }}>No differences.</div>
          ) : (
            <div data-testid="diff-rows" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {diffResult.rows.map((row: DiffRow, i) => (
                <div key={`${i}-${row.path}`} data-testid={`diff-row-${i}`} style={{
                  background: "#0d0f1a", borderRadius: 5, padding: "6px 10px",
                  borderLeft: `3px solid ${CHANGE_COLORS[row.change_type]}`,
                }}>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: CHANGE_COLORS[row.change_type], textTransform: "uppercase" }}>
                      {row.change_type}
                    </span>
                    <span style={{ fontSize: 11, color: "#8b9fc7", fontFamily: "monospace" }}>{row.path}</span>
                  </div>
                  {row.change_type === "changed" && (
                    <div style={{ fontSize: 10, color: "#6e7891", marginTop: 2 }}>
                      <span style={{ color: "#ef4444" }}>{JSON.stringify(row.left_value)}</span>
                      <span style={{ margin: "0 6px" }}>→</span>
                      <span style={{ color: "#22c55e" }}>{JSON.stringify(row.right_value)}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---- Commit Preview tab ----

function CommitPreviewTab({ draftId, preview, onLoad }: {
  draftId: string;
  preview: import("@commands/types").CommitPreview | null;
  onLoad: (id: string) => void;
}) {
  useEffect(() => { onLoad(draftId); }, [draftId]);

  if (!preview) return (
    <div data-testid="draft-commit-preview-tab" style={{ fontSize: 12, color: "#6e7891" }}>Loading…</div>
  );

  return (
    <div data-testid="draft-commit-preview-tab" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <span style={{
          fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 5,
          background: preview.can_commit ? "#14301a" : "#2a1a1a",
          color: preview.can_commit ? "#22c55e" : "#ef4444",
          border: `1px solid ${preview.can_commit ? "#22c55e" : "#ef4444"}`,
        }}>
          {preview.can_commit ? "Can Commit" : "Blocked"}
        </span>
        <Badge status={preview.status} />
      </div>

      <div style={{ fontSize: 12, color: "#c8d0e4" }}>{preview.summary}</div>

      {preview.blockers.length > 0 && (
        <div data-testid="commit-preview-blockers" style={{ background: "#2a1a1a", borderRadius: 6, padding: "8px 12px" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#ef4444", marginBottom: 4 }}>Blockers</div>
          {preview.blockers.map((b) => <div key={b} style={{ fontSize: 11, color: "#f87171" }}>• {b}</div>)}
        </div>
      )}

      <div style={{ fontSize: 11, color: "#6e7891" }}>
        Rows to create: {preview.rows_that_would_be_created} · Tables: {preview.target_tables.join(", ") || "—"}
      </div>
    </div>
  );
}

// ---- Commit Plan tab (Phase L) ----

const SEVERITY_COLORS: Record<string, string> = {
  blocker: "#ef4444",
  warning: "#f59e0b",
  info:    "#3b82f6",
};

function CommitPlanTab({ draft, plan, onPlan, onApply, onRevert, onExport }: {
  draft: AIDraftArtifact;
  plan: AICommitPlanResult | null;
  onPlan: () => Promise<void>;
  onApply: (planId: string) => Promise<AICommitApplyResult | null>;
  onRevert: (planId: string) => Promise<AICommitRevertResult | null>;
  onExport: (planId: string) => Promise<AICommitAuditPack | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [auditPack, setAuditPack] = useState<AICommitAuditPack | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setMsg(null);
    try { await fn(); }
    catch (e: unknown) { setMsg(`Error: ${e instanceof Error ? e.message : String(e)}`); }
    finally { setBusy(false); }
  };

  const blockers = plan ? ((): import("@commands/types").CommitConflict[] => {
    try { return plan.conflicts.filter(c => c.severity === "blocker"); } catch { return []; }
  })() : [];
  const warnings = plan ? plan.conflicts.filter(c => c.severity === "warning") : [];
  const canApply = !!plan && plan.plan.status === "planned" && blockers.length === 0;
  const canRevert = !!plan && plan.plan.status === "applied";

  return (
    <div data-testid="draft-commit-plan-tab" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button
          data-testid="btn-create-commit-plan"
          onClick={() => run(onPlan)}
          disabled={busy || draft.status !== "approved"}
          style={{ padding: "6px 14px", background: busy || draft.status !== "approved" ? "#1e2230" : "#3b82f6",
            border: "none", borderRadius: 6, color: "#fff", fontWeight: 700, cursor: busy || draft.status !== "approved" ? "not-allowed" : "pointer", fontSize: 12 }}
        >
          {busy ? "Working…" : "Create Commit Plan"}
        </button>
        {canApply && (
          <button
            data-testid="btn-apply-commit-plan"
            onClick={() => run(async () => { const r = await onApply(plan!.plan.id); if (r) setMsg(`Applied: ${r.rows_applied} row(s)`); })}
            disabled={busy}
            style={{ padding: "6px 14px", background: "#22c55e", border: "none", borderRadius: 6, color: "#fff", fontWeight: 700, cursor: busy ? "not-allowed" : "pointer", fontSize: 12 }}
          >
            Apply Plan
          </button>
        )}
        {canRevert && (
          <button
            data-testid="btn-revert-commit-plan"
            onClick={() => run(async () => { const r = await onRevert(plan!.plan.id); if (r) setMsg(`Reverted: ${r.rows_reverted} row(s)`); })}
            disabled={busy}
            style={{ padding: "6px 14px", background: "#ef4444", border: "none", borderRadius: 6, color: "#fff", fontWeight: 700, cursor: busy ? "not-allowed" : "pointer", fontSize: 12 }}
          >
            Revert Plan
          </button>
        )}
        {plan && (
          <button
            data-testid="btn-export-audit-pack"
            onClick={() => run(async () => { const p = await onExport(plan.plan.id); setAuditPack(p); if (p) setMsg("Audit pack exported (redacted)."); })}
            disabled={busy}
            style={{ padding: "6px 12px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 6, color: "#8b9fc7", fontWeight: 700, cursor: busy ? "not-allowed" : "pointer", fontSize: 12 }}
          >
            Export Audit
          </button>
        )}
      </div>

      {msg && (
        <div data-testid="commit-plan-msg" style={{ fontSize: 12, color: msg.startsWith("Error") ? "#ef4444" : "#22c55e" }}>{msg}</div>
      )}

      {draft.status !== "approved" && !plan && (
        <div style={{ fontSize: 12, color: "#6e7891" }}>Draft must be <strong style={{ color: "#3b82f6" }}>approved</strong> before creating a commit plan.</div>
      )}

      {plan && (
        <>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <span style={{
              fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 5,
              background: plan.plan.status === "applied" ? "#14301a" : plan.plan.status === "reverted" ? "#2a1a2a" : plan.plan.status === "failed" ? "#2a1a1a" : "#1e2f54",
              color: plan.plan.status === "applied" ? "#22c55e" : plan.plan.status === "reverted" ? "#c084fc" : plan.plan.status === "failed" ? "#ef4444" : "#93c5fd",
              border: `1px solid ${plan.plan.status === "applied" ? "#22c55e" : plan.plan.status === "reverted" ? "#c084fc" : plan.plan.status === "failed" ? "#ef4444" : "#3b82f6"}`,
              textTransform: "uppercase",
            }}>
              {plan.plan.status}
            </span>
            <span style={{ fontSize: 11, color: "#6e7891" }}>Plan ID: {plan.plan.id}</span>
            <span style={{ fontSize: 11, color: "#6e7891" }}>{plan.plan.rows_planned} planned · {plan.plan.rows_applied} applied</span>
          </div>

          {blockers.length > 0 && (
            <div data-testid="commit-plan-blockers" style={{ background: "#2a1a1a", borderRadius: 6, padding: "8px 12px" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#ef4444", marginBottom: 4 }}>Blockers</div>
              {blockers.map((c) => (
                <div key={`${c.area}:${c.message.slice(0,16)}`} style={{ fontSize: 11, color: "#f87171", marginBottom: 2 }}>• [{c.area}] {c.message}</div>
              ))}
            </div>
          )}

          {warnings.length > 0 && (
            <div data-testid="commit-plan-warnings" style={{ background: "#2a1f0a", borderRadius: 6, padding: "8px 12px" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#f59e0b", marginBottom: 4 }}>Warnings</div>
              {warnings.map((c) => (
                <div key={`${c.area}:${c.message.slice(0,16)}`} style={{ fontSize: 11, color: "#fcd34d", marginBottom: 2 }}>• [{c.area}] {c.message}</div>
              ))}
            </div>
          )}

          {plan.conflicts.length === 0 && (
            <div data-testid="commit-plan-clean" style={{ fontSize: 12, color: "#22c55e" }}>No conflicts detected.</div>
          )}

          {plan.conflicts.some(c => c.severity === "info") && (
            <div data-testid="commit-plan-infos" style={{ background: "#0d1a2a", borderRadius: 6, padding: "8px 12px" }}>
              {plan.conflicts.filter(c => c.severity === "info").map((c) => (
                <div key={c.message.slice(0,24)} style={{ fontSize: 11, color: "#93c5fd", marginBottom: 2 }}>
                  <span style={{ fontWeight: 700 }}>[info]</span> {c.message}
                </div>
              ))}
            </div>
          )}

          {plan.operations.length > 0 && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#8b9fc7", textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>
                Operations ({plan.operations.length})
              </div>
              <div data-testid="commit-plan-operations" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {plan.operations.map((op, i) => (
                  <div key={`${i}-${op.target_table}`} data-testid={`commit-op-${i}`} style={{
                    background: "#0d0f1a", borderRadius: 5, padding: "6px 10px",
                    borderLeft: `3px solid ${opBorderColor(op.operation_type)}`,
                    display: "flex", gap: 10, alignItems: "center",
                  }}>
                    <span style={{ fontSize: 10, fontWeight: 700, color: SEVERITY_COLORS[op.operation_type === "conflict" ? "blocker" : "info"] ?? "#8b9fc7", textTransform: "uppercase", minWidth: 50 }}>
                      {op.operation_type}
                    </span>
                    <span style={{ fontSize: 11, color: "#8b9fc7", fontFamily: "monospace" }}>{op.target_table}</span>
                    {op.target_id && <span style={{ fontSize: 10, color: "#6e7891", fontFamily: "monospace" }}>{op.target_id}</span>}
                    {op.message && <span style={{ fontSize: 11, color: "#6e7891", marginLeft: "auto" }}>{op.message}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {plan.plan.snapshot_id && (
            <div data-testid="commit-plan-snapshot" style={{ fontSize: 11, color: "#6e7891" }}>
              Snapshot: {plan.plan.snapshot_id} · Applied at: {plan.plan.applied_at ?? "—"}
            </div>
          )}

          {auditPack && (
            <div data-testid="commit-audit-pack" style={{ background: "#0d0f1a", borderRadius: 6, padding: "10px 12px", border: "1px solid #1e2230" }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "#8b9fc7", marginBottom: 4 }}>Audit Pack (redacted)</div>
              <div style={{ fontSize: 10, color: "#6e7891" }}>Exported: {auditPack.exported_at} · {auditPack.operations.length} ops</div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ---- Phase M: Review Queue Tab ----

const QUEUE_STATUS_COLORS: Record<string, string> = {
  pending: "#6e7891", in_review: "#f59e0b", approved: "#22c55e",
  rejected: "#ef4444", applied: "#3b82f6", reverted: "#c084fc", blocked: "#ef4444",
};

function ReviewQueueTab({ queue, onLoad, onUpdateStatus, onGenerateSuggestions, suggestions }: {
  queue: AICommitQueueRow[];
  onLoad: () => void;
  onUpdateStatus: (queueId: string, status: string, notes?: string) => void;
  onGenerateSuggestions: (planId: string) => void;
  suggestions: AICommitResolutionSuggestion[];
}) {
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [queueMsg, setQueueMsg] = useState<string | null>(null);

  const handleStatus = async (queueId: string, status: string) => {
    await onUpdateStatus(queueId, status, noteInputs[queueId]);
    setQueueMsg(`Queue row updated to '${status}'`);
    setTimeout(() => setQueueMsg(null), 3000);
  };

  return (
    <div data-testid="review-queue-tab" style={{ display: "flex", flexDirection: "column", gap: 12, padding: "12px 16px", overflowY: "auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#8b9fc7", textTransform: "uppercase", letterSpacing: 1 }}>Review Queue</span>
        <button data-testid="btn-refresh-queue" onClick={onLoad} style={{ padding: "3px 8px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 4, color: "#8b9fc7", cursor: "pointer", fontSize: 11 }}>↺ Refresh</button>
      </div>

      {queueMsg && <div data-testid="queue-msg" style={{ fontSize: 11, color: "#22c55e" }}>{queueMsg}</div>}

      {queue.length === 0 ? (
        <div data-testid="queue-empty" style={{ fontSize: 12, color: "#6e7891" }}>No items in review queue.</div>
      ) : (
        <div data-testid="queue-list" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {queue.map((row, i) => (
            <div key={row.id} data-testid={`queue-row-${i}`} style={{ background: "#0d0f1a", borderRadius: 6, padding: "10px 12px", border: "1px solid #1e2230" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 3, background: QUEUE_STATUS_COLORS[row.queue_status] ?? "#6e7891", color: "#fff", textTransform: "uppercase" }}>
                  {row.queue_status}
                </span>
                <span style={{ fontSize: 10, color: "#8b9fc7" }}>{row.priority}</span>
                <span style={{ fontSize: 10, color: "#6e7891", fontFamily: "monospace", marginLeft: "auto" }}>plan: {row.plan_id}</span>
              </div>
              <div style={{ display: "flex", gap: 4, alignItems: "center", marginBottom: 4 }}>
                <span style={{ fontSize: 11, color: row.blocker_count > 0 ? "#ef4444" : "#22c55e" }}>
                  {row.blocker_count} blocker(s) · {row.warning_count} warning(s)
                </span>
              </div>
              <input
                placeholder="Review notes…"
                value={noteInputs[row.id] ?? ""}
                onChange={e => setNoteInputs(n => ({ ...n, [row.id]: e.target.value }))}
                style={{ width: "100%", fontSize: 11, padding: "4px 8px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 4, color: "#c8d0e4", marginBottom: 6, boxSizing: "border-box" }}
              />
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                {row.queue_status === "pending" && (
                  <button data-testid={`btn-queue-review-${i}`} onClick={() => handleStatus(row.id, "in_review")}
                    style={{ fontSize: 10, padding: "3px 7px", background: "#f59e0b", border: "none", borderRadius: 4, color: "#000", cursor: "pointer", fontWeight: 700 }}>
                    Start Review
                  </button>
                )}
                {(row.queue_status === "pending" || row.queue_status === "in_review") && (
                  <>
                    <button data-testid={`btn-queue-approve-${i}`} onClick={() => handleStatus(row.id, "approved")}
                      style={{ fontSize: 10, padding: "3px 7px", background: "#22c55e", border: "none", borderRadius: 4, color: "#000", cursor: "pointer", fontWeight: 700 }}>
                      Approve
                    </button>
                    <button data-testid={`btn-queue-reject-${i}`} onClick={() => handleStatus(row.id, "rejected")}
                      style={{ fontSize: 10, padding: "3px 7px", background: "#ef4444", border: "none", borderRadius: 4, color: "#fff", cursor: "pointer", fontWeight: 700 }}>
                      Reject
                    </button>
                  </>
                )}
                <button data-testid={`btn-queue-suggestions-${i}`} onClick={() => onGenerateSuggestions(String(row.plan_id))}
                  style={{ fontSize: 10, padding: "3px 7px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 4, color: "#8b9fc7", cursor: "pointer" }}>
                  Suggestions
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {suggestions.length > 0 && (
        <div data-testid="resolution-suggestions" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#8b9fc7", textTransform: "uppercase", letterSpacing: 1 }}>Resolution Suggestions</div>
          {suggestions.map((s, i) => (
            <div key={s.id} data-testid={`suggestion-${i}`} style={{ background: "#0d0f1a", borderRadius: 5, padding: "8px 10px", border: "1px solid #1e2230", fontSize: 11 }}>
              <span style={{ color: s.severity === "blocker" ? "#ef4444" : s.severity === "warning" ? "#f59e0b" : "#6e7891", fontWeight: 700, marginRight: 6 }}>
                [{s.severity}]
              </span>
              <span style={{ color: "#3b82f6", marginRight: 6 }}>{s.suggestion_type}</span>
              <span style={{ color: "#8b9fc7" }}>{s.message}</span>
              <span style={{ marginLeft: 8, fontSize: 10, color: s.status === "accepted" ? "#22c55e" : "#6e7891" }}>{s.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---- Phase M: Merge Groups Tab ----

function MergeGroupTab({ mergeGroup, onCreateGroup, onValidate, onApply, onReject, commitPlans, onCompare }: {
  mergeGroup: AICommitMergeGroupResult | null;
  onCreateGroup: (planIds: string[], title?: string) => void;
  onValidate: (groupId: string) => void;
  onApply: (groupId: string) => void;
  onReject: (groupId: string, reason?: string) => void;
  commitPlans: import("@commands/types").AICommitPlan[];
  onCompare: (leftId: string, rightId: string) => void;
}) {
  const [selectedPlanIds, setSelectedPlanIds] = useState<string[]>([]);
  const [groupTitle, setGroupTitle] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [compareLeft, setCompareLeft] = useState("");
  const [compareRight, setCompareRight] = useState("");
  const [mergeMsg, setMergeMsg] = useState<string | null>(null);

  const togglePlan = (id: string) => setSelectedPlanIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const handleCreate = () => {
    if (selectedPlanIds.length === 0) return;
    onCreateGroup(selectedPlanIds, groupTitle || undefined);
    setMergeMsg(`Merge group created for ${selectedPlanIds.length} plan(s)`);
    setTimeout(() => setMergeMsg(null), 3000);
  };

  const plannedPlans = commitPlans.filter(p => p.status === "planned");

  return (
    <div data-testid="merge-group-tab" style={{ display: "flex", flexDirection: "column", gap: 12, padding: "12px 16px", overflowY: "auto" }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: "#8b9fc7", textTransform: "uppercase", letterSpacing: 1 }}>Plan Merge</span>

      {mergeMsg && <div data-testid="merge-msg" style={{ fontSize: 11, color: "#22c55e" }}>{mergeMsg}</div>}

      {/* Compare two plans */}
      <div style={{ background: "#0d0f1a", borderRadius: 6, padding: "10px 12px", border: "1px solid #1e2230" }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#6e7891", marginBottom: 6 }}>Compare Plans</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <input data-testid="input-compare-left" placeholder="Left plan ID" value={compareLeft} onChange={e => setCompareLeft(e.target.value)}
            style={{ flex: 1, fontSize: 11, padding: "4px 8px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 4, color: "#c8d0e4", minWidth: 80 }} />
          <input data-testid="input-compare-right" placeholder="Right plan ID" value={compareRight} onChange={e => setCompareRight(e.target.value)}
            style={{ flex: 1, fontSize: 11, padding: "4px 8px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 4, color: "#c8d0e4", minWidth: 80 }} />
          <button data-testid="btn-compare-plans" onClick={() => compareLeft && compareRight && onCompare(compareLeft, compareRight)}
            disabled={!compareLeft || !compareRight}
            style={{ padding: "4px 10px", background: "#3b82f6", border: "none", borderRadius: 4, color: "#fff", cursor: "pointer", fontSize: 11, fontWeight: 700 }}>
            Compare
          </button>
        </div>
      </div>

      {/* Plan selector */}
      <div style={{ background: "#0d0f1a", borderRadius: 6, padding: "10px 12px", border: "1px solid #1e2230" }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#6e7891", marginBottom: 6 }}>Select Plans to Merge</div>
        {plannedPlans.length === 0 ? (
          <div data-testid="no-planned-plans" style={{ fontSize: 11, color: "#6e7891" }}>No 'planned' commit plans available.</div>
        ) : (
          <div data-testid="plan-selector" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {plannedPlans.map((p, i) => (
              <label key={p.id} data-testid={`plan-checkbox-${i}`} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, color: "#c8d0e4", cursor: "pointer" }}>
                <input type="checkbox" checked={selectedPlanIds.includes(p.id)} onChange={() => togglePlan(p.id)} />
                <span style={{ fontFamily: "monospace", color: "#6e7891" }}>{p.id}</span>
                <span>{p.artifact_type}</span>
                <span style={{ color: "#6e7891" }}>({p.rows_planned} rows)</span>
              </label>
            ))}
          </div>
        )}
        <div style={{ display: "flex", gap: 6, marginTop: 8, alignItems: "center" }}>
          <input data-testid="input-merge-title" placeholder="Group title (optional)" value={groupTitle} onChange={e => setGroupTitle(e.target.value)}
            style={{ flex: 1, fontSize: 11, padding: "4px 8px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 4, color: "#c8d0e4" }} />
          <button data-testid="btn-create-merge-group" onClick={handleCreate} disabled={selectedPlanIds.length === 0}
            style={{ padding: "4px 10px", background: selectedPlanIds.length === 0 ? "#1e2230" : "#3b82f6", border: "none", borderRadius: 4, color: selectedPlanIds.length === 0 ? "#6e7891" : "#fff", cursor: selectedPlanIds.length === 0 ? "not-allowed" : "pointer", fontSize: 11, fontWeight: 700 }}>
            Create Group
          </button>
        </div>
      </div>

      {/* Active merge group */}
      {mergeGroup && (
        <div data-testid="active-merge-group" style={{ background: "#0d0f1a", borderRadius: 6, padding: "10px 12px", border: "1px solid #1e2230" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: "#8b9fc7" }}>{mergeGroup.group.title}</span>
            <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 3,
              background: mergeGroup.group.status === "validated" ? "#22c55e" : mergeGroup.group.status === "applied" ? "#3b82f6" : mergeGroup.group.status === "rejected" ? "#ef4444" : "#6e7891",
              color: "#fff", textTransform: "uppercase" }}>
              {mergeGroup.group.status}
            </span>
          </div>

          <div style={{ fontSize: 11, color: "#6e7891", marginBottom: 6 }}>
            {mergeGroup.items.length} plan(s) · {mergeGroup.group.id}
          </div>

          {JSON.parse(mergeGroup.group.blockers_json ?? "[]").length > 0 && (
            <div data-testid="merge-group-blockers" style={{ background: "#2a1a1a", borderRadius: 5, padding: "6px 10px", marginBottom: 6 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: "#ef4444", marginBottom: 2 }}>Blockers</div>
              {(JSON.parse(mergeGroup.group.blockers_json) as Array<{message: string}>).map((b) => (
                <div key={b.message} style={{ fontSize: 10, color: "#f87171" }}>• {b.message}</div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            {mergeGroup.group.status !== "applied" && mergeGroup.group.status !== "rejected" && (
              <button data-testid="btn-validate-merge-group" onClick={() => onValidate(mergeGroup.group.id)}
                style={{ fontSize: 10, padding: "3px 7px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 4, color: "#8b9fc7", cursor: "pointer" }}>
                Validate
              </button>
            )}
            {mergeGroup.group.status === "validated" && (
              <button data-testid="btn-apply-merge-group" onClick={() => onApply(mergeGroup.group.id)}
                style={{ fontSize: 10, padding: "3px 7px", background: "#22c55e", border: "none", borderRadius: 4, color: "#000", cursor: "pointer", fontWeight: 700 }}>
                Apply Merge
              </button>
            )}
            {mergeGroup.group.status !== "applied" && mergeGroup.group.status !== "rejected" && (
              <div style={{ display: "flex", gap: 4, alignItems: "center", marginLeft: "auto" }}>
                <input data-testid="input-reject-reason" placeholder="Reject reason…" value={rejectReason} onChange={e => setRejectReason(e.target.value)}
                  style={{ fontSize: 10, padding: "3px 8px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 4, color: "#c8d0e4", width: 100 }} />
                <button data-testid="btn-reject-merge-group" onClick={() => onReject(mergeGroup.group.id, rejectReason || undefined)}
                  style={{ fontSize: 10, padding: "3px 7px", background: "#ef4444", border: "none", borderRadius: 4, color: "#fff", cursor: "pointer", fontWeight: 700 }}>
                  Reject
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ---- Phase N: Observability Tab ----

function ObservabilityTab({
  healthChecks, failureReplays, blockerExplanation,
  onCreateSnapshot, onRunHealthChecks, onRefreshAnalytics,
  onExplainBlockers, onExportReport,
  onRecordFailure, onCreateReplay, onRunReplay, onResolveReplay,
  selectedPlanId,
}: {
  healthChecks: AICommitHealthCheck[];
  failureReplays: AICommitFailureReplay[];
  blockerExplanation: AICommitBlockerExplanation | null;
  onCreateSnapshot: () => void;
  onRunHealthChecks: () => void;
  onRefreshAnalytics: () => void;
  onExplainBlockers: () => void;
  onExportReport: () => void;
  onRecordFailure: () => void;
  onCreateReplay: (failureId: string) => void;
  onRunReplay: (replayId: string) => void;
  onResolveReplay: (replayId: string) => void;
  selectedPlanId: string | null;
}) {
  const [obsMsg, setObsMsg] = useState<string | null>(null);
  const wrap = (fn: () => void, label: string) => () => { fn(); setObsMsg(label); setTimeout(() => setObsMsg(null), 3000); };
  const latestChecks = healthChecks.slice(0, 11);
  const passCount = latestChecks.filter((h) => h.status === "pass").length;
  const warnCount = latestChecks.filter((h) => h.status === "warn").length;
  const failCount = latestChecks.filter((h) => h.status === "fail").length;
  const statusColor = (s: string) => s === "pass" ? "#22c55e" : s === "warn" ? "#f59e0b" : "#ef4444";
  return (
    <div data-testid="observability-tab" style={{ display: "flex", flexDirection: "column", gap: 12, padding: "12px 16px", overflowY: "auto" }}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#8b9fc7", textTransform: "uppercase", letterSpacing: 1, flex: 1 }}>Observability</span>
        <button data-testid="btn-create-snapshot" onClick={wrap(onCreateSnapshot, "Metrics snapshot created")}
          style={{ fontSize: 11, padding: "3px 8px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
          Create Snapshot
        </button>
        <button data-testid="btn-run-health-checks" onClick={wrap(onRunHealthChecks, "Health checks run")}
          style={{ fontSize: 11, padding: "3px 8px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
          Run Health Checks
        </button>
        <button data-testid="btn-refresh-analytics" onClick={wrap(onRefreshAnalytics, "Analytics refreshed")}
          style={{ fontSize: 11, padding: "3px 8px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
          Refresh Analytics
        </button>
        {selectedPlanId && (
          <button data-testid="btn-explain-blockers" onClick={wrap(onExplainBlockers, "Blocker explanation loaded")}
            style={{ fontSize: 11, padding: "3px 8px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
            Explain Blockers
          </button>
        )}
        <button data-testid="btn-export-obs-report" onClick={wrap(onExportReport, "Observability report exported")}
          style={{ fontSize: 11, padding: "3px 8px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
          Export Report
        </button>
      </div>
      {obsMsg && <div data-testid="obs-msg" style={{ fontSize: 11, color: "#22c55e" }}>{obsMsg}</div>}

      {/* Metrics summary */}
      {latestChecks.length > 0 && (
        <div data-testid="health-summary" style={{ display: "flex", gap: 8 }}>
          <span style={{ fontSize: 11, color: "#22c55e" }}>{passCount} pass</span>
          <span style={{ fontSize: 11, color: "#f59e0b" }}>{warnCount} warn</span>
          <span style={{ fontSize: 11, color: "#ef4444" }}>{failCount} fail</span>
        </div>
      )}

      {/* Health checks list */}
      {latestChecks.length > 0 && (
        <div data-testid="health-check-list" style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {latestChecks.map((h, i) => (
            <div key={h.id} data-testid={`health-check-row-${i}`}
              style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 11,
                padding: "4px 6px", borderRadius: 4, background: "#1a2235" }}>
              <span style={{ color: statusColor(h.status), fontWeight: 700, minWidth: 32 }}>{h.status.toUpperCase()}</span>
              <span style={{ color: "#94a3b8", flex: 1 }}>{h.check_name}</span>
              {h.status !== "pass" && (
                <span style={{ color: "#64748b", fontSize: 10 }}>{h.suggested_fix}</span>
              )}
            </div>
          ))}
        </div>
      )}
      {latestChecks.length === 0 && (
        <div data-testid="health-empty" style={{ fontSize: 11, color: "#6e7891" }}>No health checks run yet. Click Run Health Checks.</div>
      )}

      {/* Blocker explanation */}
      {blockerExplanation && (
        <div data-testid="blocker-explanation" style={{ padding: "8px 10px", borderRadius: 6, background: "#1a2235", border: "1px solid #334155" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#8b9fc7", marginBottom: 4 }}>Blocker Explanation</div>
          <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 6 }}>{blockerExplanation.explanation}</div>
          {blockerExplanation.recommended_next_actions.map((a) => (
            <div key={a} style={{ fontSize: 10, color: "#64748b", paddingLeft: 8 }}>• {a}</div>
          ))}
        </div>
      )}

      {/* Failure replays */}
      <div style={{ fontSize: 11, fontWeight: 700, color: "#8b9fc7", textTransform: "uppercase", letterSpacing: 1 }}>Failure Replays</div>
      {failureReplays.length === 0 && (
        <div data-testid="replays-empty" style={{ fontSize: 11, color: "#6e7891" }}>No failures recorded.</div>
      )}
      <div data-testid="failure-replay-list" style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {failureReplays.map((f, i) => (
          <div key={f.id} data-testid={`replay-row-${i}`}
            style={{ padding: "6px 8px", borderRadius: 4, background: "#1a2235", border: "1px solid #334155", fontSize: 11 }}>
            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
              <span style={{ color: f.status === "resolved" ? "#22c55e" : f.status === "replayed" ? "#3b82f6" : "#f59e0b", fontWeight: 700 }}>
                {f.status.toUpperCase()}
              </span>
              <span style={{ color: "#94a3b8", flex: 1 }}>{f.failure_stage} — {f.error_kind}</span>
            </div>
            <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
              {f.status === "open" && (
                <button data-testid={`btn-create-replay-${i}`} onClick={() => onCreateReplay(f.id)}
                  style={{ fontSize: 10, padding: "2px 6px", borderRadius: 3, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
                  Create Replay
                </button>
              )}
              {f.status === "open" && f.replay_steps_json !== "[]" && (
                <button data-testid={`btn-run-replay-${i}`} onClick={() => onRunReplay(f.id)}
                  style={{ fontSize: 10, padding: "2px 6px", borderRadius: 3, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
                  Run Replay
                </button>
              )}
              {(f.status === "open" || f.status === "replayed") && (
                <button data-testid={`btn-resolve-replay-${i}`} onClick={() => onResolveReplay(f.id)}
                  style={{ fontSize: 10, padding: "2px 6px", borderRadius: 3, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
                  Resolve
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <button data-testid="btn-record-failure" onClick={wrap(onRecordFailure, "Failure recorded")}
        style={{ fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer", alignSelf: "flex-start" }}>
        Record Test Failure
      </button>
    </div>
  );
}

// ---- Release Control Tab (Phase O) ----

function ReleaseTab({
  readinessChecks, releaseManifest, runbooks, recoveryDrills, gateDecision,
  blockerExplanation, releaseControlReport,
  rcCurrentRun, rcCheckResults, rcApproval, rcBlockerExplanation, rcReport,
  onRunReadiness, onCreateManifest, onCreateRunbook, onRunDrill,
  onExplainBlockers, onExportReport, onCreateGate,
  onCreateRcRun, onRunRcChecks, onCreateRcApproval, onExplainRcBlockers, onExportRcReport,
  msg,
}: {
  readinessChecks: ReleaseReadinessCheck[];
  releaseManifest: ReleaseManifest | null;
  runbooks: ReleaseRunbook[];
  recoveryDrills: ReleaseRecoveryDrill[];
  gateDecision: ReleaseGateDecision | null;
  blockerExplanation: ReleaseBlockerExplanation | null;
  releaseControlReport: ReleaseControlReport | null;
  rcCurrentRun: ReleaseCandidateRun | null;
  rcCheckResults: ReleaseCandidateCheckResult[];
  rcApproval: ReleaseCandidateApproval | null;
  rcBlockerExplanation: ReleaseCandidateBlockerExplanation | null;
  rcReport: ReleaseCandidateReport | null;
  onRunReadiness: () => void;
  onCreateManifest: () => void;
  onCreateRunbook: (type: string) => void;
  onRunDrill: (type: string) => void;
  onExplainBlockers: () => void;
  onExportReport: () => void;
  onCreateGate: (decision: string, reason?: string) => void;
  onCreateRcRun: () => void;
  onRunRcChecks: () => void;
  onCreateRcApproval: (decision: string) => void;
  onExplainRcBlockers: () => void;
  onExportRcReport: () => void;
  msg: string | null;
}) {
  const cell = (label: string, value: string | number | boolean | null | undefined, ok?: boolean) => (
    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4, fontSize: 12 }}>
      <span style={{ color: "#94a3b8" }}>{label}</span>
      <span style={{ color: ok == null ? "#e2e8f0" : ok ? "#22c55e" : "#ef4444", fontFamily: "monospace" }}>{String(value ?? "—")}</span>
    </div>
  );
  return (
    <div data-testid="release-tab" style={{ display: "flex", flexDirection: "column", gap: 16, padding: "12px 0" }}>
      {msg && <div data-testid="release-msg" style={{ padding: "8px 12px", borderRadius: 6, background: "#1e293b", color: "#94a3b8", fontSize: 12 }}>{msg}</div>}

      {/* Readiness summary */}
      <div data-testid="readiness-summary" style={{ background: "#0f172a", borderRadius: 8, padding: 12, border: "1px solid #1e293b" }}>
        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8, fontWeight: 600 }}>READINESS CHECKS ({readinessChecks.length})</div>
        {readinessChecks.slice(0, 10).map((c) => (
          <div key={c.id} style={{ display: "flex", gap: 8, fontSize: 11, marginBottom: 3, alignItems: "center" }}>
            <span style={{ color: c.status === "pass" ? "#22c55e" : c.status === "fail" ? "#ef4444" : "#f59e0b", fontFamily: "monospace", width: 36 }}>{c.status.toUpperCase()}</span>
            <span style={{ color: "#94a3b8", width: 64, flexShrink: 0 }}>[{c.severity}]</span>
            <span style={{ color: "#e2e8f0" }}>{c.check_name}</span>
          </div>
        ))}
        {readinessChecks.length > 10 && <div style={{ fontSize: 11, color: "#64748b", marginTop: 4 }}>…and {readinessChecks.length - 10} more</div>}
        <button data-testid="btn-run-readiness" onClick={onRunReadiness} style={{ marginTop: 10, fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
          Run Readiness Checks
        </button>
      </div>

      {/* Release manifest */}
      <div data-testid="release-manifest-panel" style={{ background: "#0f172a", borderRadius: 8, padding: 12, border: "1px solid #1e293b" }}>
        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8, fontWeight: 600 }}>RELEASE MANIFEST</div>
        {releaseManifest ? (
          <>
            {cell("version", releaseManifest.release_version)}
            {cell("score", releaseManifest.readiness_score, releaseManifest.readiness_score >= 70)}
            {cell("blockers", releaseManifest.blocker_count, releaseManifest.blocker_count === 0)}
            {cell("warnings", releaseManifest.warning_count)}
            {cell("build", releaseManifest.build_status, releaseManifest.build_status === "pass")}
            {cell("security", releaseManifest.security_status, releaseManifest.security_status === "pass")}
          </>
        ) : <div style={{ fontSize: 12, color: "#64748b" }}>No manifest yet — run readiness checks first.</div>}
        <button data-testid="btn-create-manifest" onClick={onCreateManifest} style={{ marginTop: 10, fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
          Create Manifest
        </button>
      </div>

      {/* Runbooks */}
      <div data-testid="release-runbook-list" style={{ background: "#0f172a", borderRadius: 8, padding: 12, border: "1px solid #1e293b" }}>
        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8, fontWeight: 600 }}>RUNBOOKS ({runbooks.length})</div>
        {runbooks.slice(0, 5).map((b) => (
          <div key={b.id} style={{ fontSize: 11, color: "#94a3b8", marginBottom: 3 }}>{b.runbook_type} — {b.title} [{b.severity}]</div>
        ))}
        <button data-testid="btn-create-smoke-runbook" onClick={() => onCreateRunbook("smoke")} style={{ marginTop: 10, fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
          Create Smoke Runbook
        </button>
      </div>

      {/* Recovery drills */}
      <div data-testid="recovery-drill-list" style={{ background: "#0f172a", borderRadius: 8, padding: 12, border: "1px solid #1e293b" }}>
        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8, fontWeight: 600 }}>RECOVERY DRILLS ({recoveryDrills.length})</div>
        {recoveryDrills.slice(0, 5).map((d) => (
          <div key={d.id} style={{ display: "flex", gap: 8, fontSize: 11, color: "#94a3b8", marginBottom: 3 }}>
            <span style={{ color: d.status === "passed" ? "#22c55e" : d.status === "failed" ? "#ef4444" : "#f59e0b", fontFamily: "monospace" }}>{d.status}</span>
            <span>{d.drill_type}</span>
          </div>
        ))}
        <button data-testid="btn-run-recovery-drill" onClick={() => onRunDrill("db_integrity")} style={{ marginTop: 10, fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
          Run DB Integrity Drill
        </button>
      </div>

      {/* Gate decision */}
      <div data-testid="release-gate-panel" style={{ background: "#0f172a", borderRadius: 8, padding: 12, border: "1px solid #1e293b" }}>
        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8, fontWeight: 600 }}>GATE DECISION</div>
        {gateDecision ? (
          <>
            {cell("decision", gateDecision.decision, gateDecision.decision === "approved")}
            {cell("score", gateDecision.readiness_score)}
            {cell("blockers", gateDecision.blocker_count, gateDecision.blocker_count === 0)}
            {cell("reason", gateDecision.reason.slice(0, 60) || "—")}
          </>
        ) : <div style={{ fontSize: 12, color: "#64748b" }}>No gate decision yet.</div>}
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button onClick={() => releaseManifest && onCreateGate("rejected", "manual_reject")}
            style={{ fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
            Reject
          </button>
          <button onClick={() => releaseManifest && onCreateGate("approved", "manual_approve")}
            style={{ fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #3b82f6", background: "#1e3a5f", color: "#93c5fd", cursor: "pointer" }}>
            Approve
          </button>
        </div>
      </div>

      {/* Blocker explanation */}
      <div data-testid="release-blocker-explanation" style={{ background: "#0f172a", borderRadius: 8, padding: 12, border: "1px solid #1e293b" }}>
        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8, fontWeight: 600 }}>BLOCKER EXPLANATION</div>
        {blockerExplanation ? (
          <>
            <div style={{ fontSize: 12, color: blockerExplanation.can_release_now ? "#22c55e" : "#ef4444", marginBottom: 6 }}>
              {blockerExplanation.can_release_now ? "Release is ready." : `${blockerExplanation.blocker_count} blocker(s) found.`}
            </div>
            <div style={{ fontSize: 11, color: "#94a3b8" }}>{blockerExplanation.explanation}</div>
            {blockerExplanation.recommended_next_actions.slice(0, 3).map((a) => (
              <div key={a} style={{ fontSize: 11, color: "#64748b", marginTop: 3 }}>→ {a}</div>
            ))}
          </>
        ) : <div style={{ fontSize: 12, color: "#64748b" }}>Run readiness checks to see blocker explanation.</div>}
        <button data-testid="btn-explain-release-blockers" onClick={onExplainBlockers} style={{ marginTop: 10, fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
          Explain Blockers
        </button>
      </div>

      {/* Export report */}
      <div style={{ display: "flex", gap: 8 }}>
        <button data-testid="btn-export-release-report" onClick={onExportReport} style={{ fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
          Export Release Report{releaseControlReport ? " ✓" : ""}
        </button>
      </div>

      {/* ── RC Gate (Phase P) ── */}
      <div data-testid="rc-gate-panel" style={{ background: "#0a0f1a", borderRadius: 8, padding: 12, border: "1px solid #1e3a5f" }}>
        <div style={{ fontSize: 12, color: "#3b82f6", marginBottom: 8, fontWeight: 600 }}>RC GATE (Phase P)</div>

        {/* RC status summary */}
        <div data-testid="rc-status-summary" style={{ marginBottom: 10 }}>
          {rcCurrentRun ? (
            <>
              {cell("status",   rcCurrentRun.status, rcCurrentRun.status === "passed")}
              {cell("score",    rcCurrentRun.score,  rcCurrentRun.score >= 80)}
              {cell("blockers", rcCurrentRun.blocker_count, rcCurrentRun.blocker_count === 0)}
              {cell("warnings", rcCurrentRun.warning_count)}
              {cell("t_flaky",  rcCurrentRun.tests_flaky, rcCurrentRun.tests_flaky === 0)}
            </>
          ) : <div style={{ fontSize: 12, color: "#64748b" }}>No RC run yet — create one to begin.</div>}
        </div>

        {/* RC checks list */}
        <div data-testid="rc-checks-list" style={{ marginBottom: 8 }}>
          {rcCheckResults.slice(0, 8).map((c) => (
            <div key={c.id} style={{ display: "flex", gap: 6, fontSize: 11, marginBottom: 2, alignItems: "center" }}>
              <span style={{ color: c.status === "pass" ? "#22c55e" : c.status === "fail" ? "#ef4444" : "#f59e0b", fontFamily: "monospace", width: 36 }}>{c.status.toUpperCase()}</span>
              <span style={{ color: "#64748b", width: 56, flexShrink: 0 }}>[{c.severity}]</span>
              <span style={{ color: "#94a3b8" }}>{c.check_name}</span>
            </div>
          ))}
          {rcCheckResults.length > 8 && <div style={{ fontSize: 11, color: "#475569" }}>…and {rcCheckResults.length - 8} more</div>}
        </div>

        {/* RC blocker explanation */}
        <div data-testid="rc-blocker-explanation" style={{ marginBottom: 8 }}>
          {rcBlockerExplanation ? (
            <>
              <div style={{ fontSize: 12, color: rcBlockerExplanation.can_pass ? "#22c55e" : "#ef4444", marginBottom: 4 }}>
                {rcBlockerExplanation.can_pass ? "RC ready for approval." : `Not ready: ${rcBlockerExplanation.explanation}`}
              </div>
              {rcBlockerExplanation.recommended_next_actions.slice(0, 2).map((a) => (
                <div key={a} style={{ fontSize: 11, color: "#64748b" }}>→ {a}</div>
              ))}
            </>
          ) : null}
        </div>

        {/* RC approval panel */}
        <div data-testid="rc-approval-panel" style={{ marginBottom: 8 }}>
          {rcApproval ? (
            <div style={{ fontSize: 12, color: rcApproval.decision === "approved" ? "#22c55e" : "#ef4444" }}>
              RC {rcApproval.decision.toUpperCase()} — {rcApproval.reason || "no reason"}
            </div>
          ) : <div style={{ fontSize: 12, color: "#475569" }}>No approval yet.</div>}
        </div>

        {/* RC msg */}
        <div data-testid="rc-msg" style={{ fontSize: 11, color: "#64748b", marginBottom: 8, minHeight: 14 }}>
          {rcReport ? `RC report exported (checks: ${rcReport.total_checks}, score: ${rcReport.score})` : ""}
        </div>

        {/* RC action buttons */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          <button data-testid="btn-create-rc-run" onClick={onCreateRcRun}
            style={{ fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
            Create RC Run
          </button>
          <button data-testid="btn-run-rc-checks" onClick={onRunRcChecks} disabled={!rcCurrentRun}
            style={{ fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: rcCurrentRun ? "#1e293b" : "#111827", color: rcCurrentRun ? "#94a3b8" : "#374151", cursor: rcCurrentRun ? "pointer" : "not-allowed" }}>
            Run RC Checks
          </button>
          <button data-testid="btn-explain-rc-blockers" onClick={onExplainRcBlockers}
            style={{ fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
            Explain Blockers
          </button>
          <button data-testid="btn-approve-rc" onClick={() => rcCurrentRun && onCreateRcApproval("approved")} disabled={!rcCurrentRun}
            style={{ fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #1d4ed8", background: "#1e3a5f", color: "#93c5fd", cursor: rcCurrentRun ? "pointer" : "not-allowed" }}>
            Approve RC
          </button>
          <button data-testid="btn-reject-rc" onClick={() => rcCurrentRun && onCreateRcApproval("rejected")} disabled={!rcCurrentRun}
            style={{ fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: rcCurrentRun ? "pointer" : "not-allowed" }}>
            Reject RC
          </button>
          <button data-testid="btn-export-rc-report" onClick={onExportRcReport}
            style={{ fontSize: 11, padding: "4px 10px", borderRadius: 4, border: "1px solid #334155", background: "#1e293b", color: "#94a3b8", cursor: "pointer" }}>
            Export RC Report{rcReport ? " ✓" : ""}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---- Main panel ----

export function AIDraftsPanel() {
  const {
    project, aiDraftArtifacts, selectedDraft, loadAIDrafts,
    generateScenePlanDraft, generatePromptPackDraft, generateCharacterBibleDraft,
    generateLocationBibleDraft, generateQaSuggestionsDraft,
    selectDraft, approveAIDraft, rejectAIDraft, commitAIDraft,
    draftVersions, draftReviewEvents, draftDiff, draftCommitPreview,
    loadDraftVersions, rollbackDraft, forkDraft, duplicateDraft,
    addDraftNote, loadDraftEvents, diffDraftVersions, getDraftCommitPreview,
    commitPlan, planCommit, applyCommitPlan, revertCommitPlan, exportCommitAuditPack,
    commitQueue, commitResolutionSuggestions, commitMergeGroup, commitPlans,
    loadCommitQueue, updateQueueStatus, generateResolutionSuggestions,
    compareCommitPlans, createMergeGroup, validateMergeGroup, applyMergeGroup, rejectMergeGroup,
    commitHealthChecks, commitFailureReplays, commitBlockerExplanation,
    createMetricsSnapshot, runHealthChecks, refreshReviewAnalytics,
    explainBlockers, exportObservabilityReport,
    recordFailure, createFailureReplay, runFailureReplay, resolveFailureReplay,
    releaseReadinessChecks, releaseManifest, releaseRunbooks, releaseRecoveryDrills,
    releaseGateDecision, releaseBlockerExplanation, releaseControlReport,
    runReleaseReadinessChecks, createReleaseManifest, createReleaseRunbook,
    runReleaseRecoveryDrill, explainReleaseBlockers, exportReleaseControlReport,
    createReleaseGateDecision,
    rcCurrentRun, rcCheckResults, rcApproval, rcBlockerExplanation, rcReport,
    createRcRun, runRcChecks, createRcApproval, explainRcBlockers, exportRcReport,
  } = useStore();

  const [brief, setBrief] = useState("");
  const [activeType, setActiveType] = useState<string>("scene_plan");
  const [busy, setBusy] = useState(false);
  const [lastMsg, setLastMsg] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("Content");

  const handleGenerate = async () => {
    if (!project) return;
    setBusy(true);
    setLastMsg(null);
    try {
      let result: { title?: string } | null = null;
      if (activeType === "scene_plan")          result = await generateScenePlanDraft(brief);
      else if (activeType === "prompt_pack")     result = await generatePromptPackDraft(brief);
      else if (activeType === "character_bible") result = await generateCharacterBibleDraft(brief);
      else if (activeType === "location_bible")  result = await generateLocationBibleDraft(brief);
      else if (activeType === "qa_suggestions")  result = await generateQaSuggestionsDraft();
      if (result) setLastMsg(`Draft created: "${result.title ?? activeType}"`);
    } catch (e: unknown) {
      setLastMsg(`Error: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSelectDraft = async (id: string) => {
    await selectDraft(id);
    setDetailTab("Content");
  };

  const handleTabChange = async (tab: DetailTab) => {
    setDetailTab(tab);
    if (!selectedDraft) return;
    if (tab === "Versions")  await loadDraftVersions(selectedDraft.id);
    if (tab === "Timeline")  await loadDraftEvents(selectedDraft.id);
    if (tab === "Preview")   await getDraftCommitPreview(selectedDraft.id);
  };

  return (
    <div data-testid="ai-drafts-panel" style={{ display: "flex", height: "100%", overflow: "hidden" }}>
      {/* Left: list + generator */}
      <div style={{ width: 300, borderRight: "1px solid #1a1f2e", display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <div style={{ padding: "14px 16px", borderBottom: "1px solid #1a1f2e" }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: "#e8ecf4", marginBottom: 10 }}>AI Drafts</div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginBottom: 8 }}>
            {ARTIFACT_TYPES.map(t => (
              <button
                key={t.key}
                data-testid={`type-btn-${t.key}`}
                onClick={() => setActiveType(t.key)}
                style={{
                  padding: "3px 8px", borderRadius: 4, border: "1px solid",
                  borderColor: activeType === t.key ? "#3b82f6" : "#2e3450",
                  background: activeType === t.key ? "#1e2f54" : "transparent",
                  color: activeType === t.key ? "#93c5fd" : "#8b9fc7",
                  fontSize: 11, cursor: "pointer", fontWeight: 600,
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          {activeType !== "qa_suggestions" && (
            <textarea
              data-testid="input-brief"
              placeholder="Brief / instructions…"
              value={brief}
              onChange={e => setBrief(e.target.value)}
              rows={3}
              style={{
                width: "100%", boxSizing: "border-box", resize: "vertical",
                padding: "6px 10px", background: "#1e2230", border: "1px solid #2e3450",
                borderRadius: 6, color: "#c8d0e4", fontSize: 12, marginBottom: 6,
              }}
            />
          )}

          <div style={{ display: "flex", gap: 6 }}>
            <button
              data-testid="btn-generate-draft"
              onClick={handleGenerate}
              disabled={busy}
              style={{
                flex: 1, padding: "6px 0", background: busy ? "#1e2230" : "#3b82f6",
                border: "none", borderRadius: 6, color: "#fff", fontWeight: 700,
                cursor: busy ? "not-allowed" : "pointer", fontSize: 12,
              }}
            >
              {busy ? "Generating…" : "Generate Draft"}
            </button>
            <button
              data-testid="btn-refresh-drafts"
              onClick={loadAIDrafts}
              style={{ padding: "6px 10px", background: "#1e2230", border: "1px solid #2e3450", borderRadius: 6, color: "#8b9fc7", cursor: "pointer", fontSize: 12 }}
            >
              ↺
            </button>
          </div>

          {lastMsg && (
            <div data-testid="draft-last-msg" style={{ marginTop: 6, fontSize: 11, color: lastMsg.startsWith("Error") ? "#ef4444" : "#22c55e" }}>
              {lastMsg}
            </div>
          )}
        </div>

        <div data-testid="draft-list" style={{ flex: 1, overflowY: "auto" }}>
          {aiDraftArtifacts.length === 0 ? (
            <div style={{ padding: "20px 16px", fontSize: 12, color: "#6e7891" }}>No drafts yet.</div>
          ) : (
            aiDraftArtifacts.map(d => (
              <DraftRow
                key={d.id}
                draft={d}
                selected={selectedDraft?.id === d.id}
                onSelect={() => handleSelectDraft(d.id)}
              />
            ))
          )}
        </div>
      </div>

      {/* Right: tabbed detail */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {selectedDraft ? (
          <>
            {/* Tab strip */}
            <div data-testid="detail-tab-strip" style={{ display: "flex", borderBottom: "1px solid #1a1f2e", background: "#0d0f1a", flexShrink: 0 }}>
              {DETAIL_TABS.map(tab => (
                <button
                  key={tab}
                  data-testid={`tab-${tab.toLowerCase()}`}
                  onClick={() => handleTabChange(tab)}
                  style={{
                    padding: "8px 14px", border: "none", borderBottom: `2px solid ${detailTab === tab ? "#3b82f6" : "transparent"}`,
                    background: "transparent", color: detailTab === tab ? "#93c5fd" : "#6e7891",
                    fontWeight: detailTab === tab ? 700 : 400, cursor: "pointer", fontSize: 12,
                  }}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* Tab body */}
            <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
              {detailTab === "Content" && (
                <ContentTab
                  draft={selectedDraft}
                  onApprove={() => approveAIDraft(selectedDraft.id)}
                  onReject={(reason) => rejectAIDraft(selectedDraft.id, reason)}
                  onCommit={() => commitAIDraft(selectedDraft.id)}
                />
              )}
              {detailTab === "Versions" && (
                <VersionsTab
                  draft={selectedDraft}
                  versions={draftVersions}
                  onRollback={(vId) => rollbackDraft(selectedDraft.id, vId)}
                  onFork={() => forkDraft(selectedDraft.id)}
                  onDuplicate={() => duplicateDraft(selectedDraft.id)}
                />
              )}
              {detailTab === "Timeline" && (
                <TimelineTab
                  events={draftReviewEvents}
                  draftId={selectedDraft.id}
                  onAddNote={(note) => addDraftNote(selectedDraft.id, note)}
                  onLoad={loadDraftEvents}
                />
              )}
              {detailTab === "Diff" && (
                <DiffTab
                  versions={draftVersions.length ? draftVersions : []}
                  draftId={selectedDraft.id}
                  onDiff={diffDraftVersions}
                  diffResult={draftDiff}
                />
              )}
              {detailTab === "Preview" && (
                <CommitPreviewTab
                  draftId={selectedDraft.id}
                  preview={draftCommitPreview}
                  onLoad={getDraftCommitPreview}
                />
              )}
              {detailTab === "Commit" && (
                <CommitPlanTab
                  draft={selectedDraft}
                  plan={commitPlan}
                  onPlan={() => planCommit(selectedDraft.id).then(() => {})}
                  onApply={applyCommitPlan}
                  onRevert={revertCommitPlan}
                  onExport={exportCommitAuditPack}
                />
              )}
              {detailTab === "Queue" && (
                <ReviewQueueTab
                  queue={commitQueue}
                  onLoad={loadCommitQueue}
                  onUpdateStatus={(qid, status, notes) => updateQueueStatus(qid, status, notes).then(() => {})}
                  onGenerateSuggestions={(planId) => generateResolutionSuggestions(planId).then(() => {})}
                  suggestions={commitResolutionSuggestions}
                />
              )}
              {detailTab === "Merge" && (
                <MergeGroupTab
                  mergeGroup={commitMergeGroup}
                  onCreateGroup={(planIds, title) => createMergeGroup(planIds, title).then(() => {})}
                  onValidate={(groupId) => validateMergeGroup(groupId).then(() => {})}
                  onApply={(groupId) => applyMergeGroup(groupId).then(() => {})}
                  onReject={(groupId, reason) => rejectMergeGroup(groupId, reason).then(() => {})}
                  commitPlans={commitPlans}
                  onCompare={(left, right) => compareCommitPlans(left, right).then(() => {})}
                />
              )}
              {detailTab === "Observability" && (
                <ObservabilityTab
                  healthChecks={commitHealthChecks}
                  failureReplays={commitFailureReplays}
                  blockerExplanation={commitBlockerExplanation}
                  selectedPlanId={selectedDraft?.id ?? null}
                  onCreateSnapshot={() => createMetricsSnapshot().then(() => {})}
                  onRunHealthChecks={() => runHealthChecks().then(() => {})}
                  onRefreshAnalytics={() => refreshReviewAnalytics().then(() => {})}
                  onExplainBlockers={() => {
                    const pid = selectedDraft?.id;
                    if (pid) explainBlockers(pid).then(() => {});
                  }}
                  onExportReport={() => exportObservabilityReport().then(() => {})}
                  onRecordFailure={() => {
                    const pid = selectedDraft?.id ?? null;
                    recordFailure(pid, null, "queue", "mock_error", "Test failure from UI").then(() => {});
                  }}
                  onCreateReplay={(failureId) => createFailureReplay(failureId).then(() => {})}
                  onRunReplay={(replayId) => runFailureReplay(replayId).then(() => {})}
                  onResolveReplay={(replayId) => resolveFailureReplay(replayId).then(() => {})}
                />
              )}
              {detailTab === "Release" && (
                <ReleaseTab
                  readinessChecks={releaseReadinessChecks}
                  releaseManifest={releaseManifest}
                  runbooks={releaseRunbooks}
                  recoveryDrills={releaseRecoveryDrills}
                  gateDecision={releaseGateDecision}
                  blockerExplanation={releaseBlockerExplanation}
                  releaseControlReport={releaseControlReport}
                  rcCurrentRun={rcCurrentRun}
                  rcCheckResults={rcCheckResults}
                  rcApproval={rcApproval}
                  rcBlockerExplanation={rcBlockerExplanation}
                  rcReport={rcReport}
                  onRunReadiness={() => runReleaseReadinessChecks().then(() => {})}
                  onCreateManifest={() => createReleaseManifest().then(() => {})}
                  onCreateRunbook={(type) => createReleaseRunbook(type).then(() => {})}
                  onRunDrill={(type) => runReleaseRecoveryDrill(type).then(() => {})}
                  onExplainBlockers={() => explainReleaseBlockers().then(() => {})}
                  onExportReport={() => exportReleaseControlReport().then(() => {})}
                  onCreateGate={(decision, reason) => {
                    if (releaseManifest) createReleaseGateDecision(releaseManifest.id, decision, reason).then(() => {});
                  }}
                  onCreateRcRun={() => createRcRun().then(() => {})}
                  onRunRcChecks={() => { if (rcCurrentRun) runRcChecks(rcCurrentRun.id).then(() => {}); }}
                  onCreateRcApproval={(decision) => { if (rcCurrentRun) createRcApproval(rcCurrentRun.id, decision).then(() => {}); }}
                  onExplainRcBlockers={() => explainRcBlockers().then(() => {})}
                  onExportRcReport={() => exportRcReport().then(() => {})}
                  msg={lastMsg}
                />
              )}
            </div>
          </>
        ) : (
          <div style={{ padding: "40px 24px", fontSize: 13, color: "#6e7891" }}>
            Select a draft to review.
          </div>
        )}
      </div>
    </div>
  );
}

export const AIDraftsPanelModule = AIDraftsPanel;
