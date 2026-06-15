// AuditPanel.tsx — Phase C Audit Center: QA Autofix + Security + Cost audits.
// Cool-noir style, matches the existing System Health panel aesthetic.
// No redesign: uses the same class conventions as CoreModules / SelfHealPanel.

import { useState } from "react";
import { useStore } from "@store/index";
import type { QaAutofixReport, SecurityAuditResult, CostAuditResult } from "@commands/types";

export function AuditPanelModule() {
  const {
    runQaAutofix, runSecurityAudit, runCostAudit,
    qaAutofixResult, securityAuditResult, costAuditResult,
  } = useStore();

  const [qaBusy, setQaBusy] = useState(false);
  const [secBusy, setSecBusy] = useState(false);
  const [costBusy, setCostBusy] = useState(false);

  async function handleQaAutofix() {
    setQaBusy(true);
    try { await runQaAutofix(); } finally { setQaBusy(false); }
  }
  async function handleSecurityAudit() {
    setSecBusy(true);
    try { await runSecurityAudit(); } finally { setSecBusy(false); }
  }
  async function handleCostAudit() {
    setCostBusy(true);
    try { await runCostAudit(); } finally { setCostBusy(false); }
  }

  return (
    <div style={{ padding: "20px 24px" }} data-testid="audit-panel">
      <h1 style={{ fontSize: 16, fontWeight: 700, color: "#e8ecf4", margin: "0 0 20px" }}>
        Audit Center
      </h1>

      {/* QA Autofix */}
      <Section title="QA Autofix">
        <p style={{ color: "#8892a4", fontSize: 12, margin: "0 0 10px" }}>
          Applies safe local fixes (placeholders, SRT, watermark). Creates a snapshot before
          any mutation. Drive and render issues are flagged as requires_manual.
        </p>
        <button
          className="btn sm pri"
          disabled={qaBusy}
          onClick={handleQaAutofix}
          data-testid="btn-qa-autofix"
        >
          {qaBusy ? "Running…" : "Run QA Autofix"}
        </button>
        {qaAutofixResult && <QaAutofixResultView result={qaAutofixResult} />}
      </Section>

      {/* Security Audit */}
      <Section title="Security Audit">
        <p style={{ color: "#8892a4", fontSize: 12, margin: "0 0 10px" }}>
          Scans DB tables and environment for leaked Gemini/Drive keys. Read-only — no API
          calls, no credit spending.
        </p>
        <button
          className="btn sm"
          disabled={secBusy}
          onClick={handleSecurityAudit}
          data-testid="btn-security-audit"
        >
          {secBusy ? "Scanning…" : "Run Security Audit"}
        </button>
        {securityAuditResult && <SecurityAuditResultView result={securityAuditResult} />}
      </Section>

      {/* Cost Audit */}
      <Section title="Cost Audit">
        <p style={{ color: "#8892a4", fontSize: 12, margin: "0 0 10px" }}>
          Analyses quota events, route distribution, and budget. Audit-only — no API calls,
          no generation.
        </p>
        <button
          className="btn sm"
          disabled={costBusy}
          onClick={handleCostAudit}
          data-testid="btn-cost-audit"
        >
          {costBusy ? "Analysing…" : "Run Cost Audit"}
        </button>
        {costAuditResult && <CostAuditResultView result={costAuditResult} />}
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 28, borderBottom: "1px solid #1e2530", paddingBottom: 20 }}>
      <h2 style={{ fontSize: 13, fontWeight: 600, color: "#c8d0e0", margin: "0 0 10px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
        {title}
      </h2>
      {children}
    </div>
  );
}

function QaAutofixResultView({ result }: { result: QaAutofixReport }) {
  return (
    <div
      style={{ marginTop: 14, background: "#0d1117", borderRadius: 6, padding: "12px 14px" }}
      data-testid="qa-autofix-result"
    >
      <div style={{ display: "flex", gap: 16, marginBottom: 10, fontSize: 12 }}>
        <Stat label="Fixed"           value={result.fixed}           color="#4ade80" testId="qa-autofix-fixed-count" />
        <Stat label="Skipped"         value={result.skipped}         color="#facc15" />
        <Stat label="Requires Manual" value={result.requires_manual} color="#f87171" />
      </div>
      <div style={{ fontSize: 11, color: "#8892a4", marginBottom: 8 }}>
        Snapshot:{" "}
        <code style={{ color: "#94a3b8" }} data-testid="qa-autofix-snapshot-id">
          {result.snapshot_id}
        </code>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {result.fixes.map((fix) => (
          <FixRow key={fix.kind} fix={fix} />
        ))}
      </div>
    </div>
  );
}

function FixRow({ fix }: { fix: QaAutofixReport["fixes"][number] }) {
  const kindDash = fix.kind.replace(/_/g, "-");
  const color = fix.status === "fixed" ? "#4ade80"
    : fix.status === "skipped" ? "#facc15"
    : fix.status === "requires_manual" ? "#f87171"
    : "#ef4444";
  return (
    <div
      style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 11 }}
      data-testid={`qa-autofix-fix-${kindDash}`}
    >
      <span style={{ color, fontWeight: 600, minWidth: 14 }}>
        {fix.status === "fixed" ? "✓" : fix.status === "skipped" ? "–" : "⚠"}
      </span>
      <span style={{ color: "#c8d0e0" }}>{fix.kind}</span>
      <span style={{ color: "#8892a4", flex: 1 }}>{fix.detail}</span>
      <span style={{ color, fontWeight: 600 }}>{fix.status}</span>
    </div>
  );
}

function SecurityAuditResultView({ result }: { result: SecurityAuditResult }) {
  return (
    <div
      style={{ marginTop: 14, background: "#0d1117", borderRadius: 6, padding: "12px 14px" }}
      data-testid="security-audit-result"
    >
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 10 }}>
        <span
          style={{ fontSize: 12, fontWeight: 700, color: result.passed ? "#4ade80" : "#f87171" }}
          data-testid="security-audit-passed"
        >
          {result.passed ? "PASSED" : "FAILED"}
        </span>
        <span style={{ fontSize: 11, color: "#8892a4" }}>
          {result.checks_passed}/{result.checks_total} checks
        </span>
      </div>
      {result.findings
        .filter((f) => !f.passed)
        .map((f) => (
          <div key={f.check} style={{ fontSize: 11, color: "#f87171", marginBottom: 4 }}>
            ⚠ {f.check}: {f.detail}
            {f.fix_suggestion && (
              <div style={{ color: "#8892a4", paddingLeft: 12 }}>{f.fix_suggestion}</div>
            )}
          </div>
        ))}
      {result.passed && (
        <div style={{ fontSize: 11, color: "#4ade80" }}>All {result.checks_total} security checks passed — no key leaks detected.</div>
      )}
    </div>
  );
}

function CostAuditResultView({ result }: { result: CostAuditResult }) {
  return (
    <div
      style={{ marginTop: 14, background: "#0d1117", borderRadius: 6, padding: "12px 14px" }}
      data-testid="cost-audit-result"
    >
      <div style={{ display: "flex", gap: 16, marginBottom: 10, fontSize: 12, flexWrap: "wrap" }}>
        <Stat label="Estimated"  value={result.estimated_credits}  color="#facc15" testId="cost-audit-estimated" />
        <Stat label="Confirmed"  value={result.confirmed_credits}  color="#4ade80" />
        <Stat label="Budget"     value={result.budget_credits ?? 0} color="#94a3b8" />
        <Stat label="Remaining"  value={result.remaining_budget ?? 0} color={
          result.remaining_budget != null && result.remaining_budget < 100 ? "#f87171" : "#4ade80"
        } testId="cost-audit-remaining" />
      </div>
      {result.route_distribution.length > 0 && (
        <div style={{ marginBottom: 8 }}>
          <div style={{ fontSize: 11, color: "#8892a4", marginBottom: 4 }}>Route distribution:</div>
          {result.route_distribution.map((rd) => (
            <div key={rd.route} style={{ fontSize: 11, color: "#c8d0e0", paddingLeft: 8 }}>
              {rd.route}: {rd.count} shot(s) · ~{rd.estimated_credits} credits
            </div>
          ))}
        </div>
      )}
      {result.high_risk_actions.map((a, i) => (
        <div key={i} style={{ fontSize: 11, color: "#f87171", marginBottom: 2 }}>⚠ {a}</div>
      ))}
      {result.recommendations.map((rec, i) => (
        <div key={i} style={{ fontSize: 11, color: "#8892a4", marginBottom: 2 }}>ℹ {rec}</div>
      ))}
    </div>
  );
}

function Stat({ label, value, color, testId }: { label: string; value: number; color: string; testId?: string }) {
  return (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 18, fontWeight: 700, color }} {...(testId ? { "data-testid": testId } : {})}>
        {value}
      </div>
      <div style={{ fontSize: 10, color: "#8892a4", textTransform: "uppercase" }}>{label}</div>
    </div>
  );
}
