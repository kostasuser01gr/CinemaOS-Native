// components/CommandCenter.tsx — reference port of the prototype's Command
// Center, showing the target shape: read from the typed store, call action
// functions, render route status from the live router. The other modules follow
// this exact pattern (markup lifted from cinemaos/mod-command.jsx).

import { useStore } from "@store/index";
import { actions } from "@store/actions";
import { select } from "@lib/db/index";
import api from "@commands/index";
import { useState } from "react";
import { DesignPrimitivesShowcase } from "./ui/Primitives";

export function CommandCenter() {
  const { project, shots, routes, credits, gemini, refreshGemini, refreshRoutes } = useStore();
  const [key, setKey] = useState("");
  const [keyMessage, setKeyMessage] = useState("");
  const approved = select.approvedShots(shots).length;
  const duration = select.timelineDuration(shots);

  if (!project) return <div className="empty">Loading project…</div>;

  return (
    <div className="modwrap">
      <header className="modhead">
        <div>
          <h1>Command Center</h1>
          <div className="sub">{project.logline}</div>
        </div>
        <div className="spacer" />
        <button className="btn" onClick={() => actions.runQA()}>Run QA</button>
        <button className="btn pri" onClick={() => actions.renderFinal(true)}>
          Generate Full Review Draft
        </button>
      </header>

      <div className="scroll modpad">
        <section className="cc-grid">
          <Kpi label="Phase" value={project.phase} />
          <Kpi label="Runtime" value={`${duration.toFixed(0)}s`} sub={`target ${project.target_min}–${project.target_max}s`} />
          <Kpi label="Shots approved" value={`${approved}/${shots.length}`} />
          <Kpi label="Credits" value={credits ? `${credits.confirmed}` : "—"} sub={credits?.budget ? `budget ${credits.budget}` : "no cap"} />
        </section>

        <section className="panel" style={{ marginTop: 14 }}>
          <div className="ph"><h3>Gemini Credential</h3></div>
          <div style={{ padding: "4px 14px 12px" }} data-testid="gemini-key-panel">
            <div className="row" style={{ gap: 8, padding: "9px 0" }}>
              <span className="grow">
                <b data-testid="gemini-key-status">{gemini?.key_exists ? gemini.status : "missing"}</b>
                <span className="dim"> · {gemini?.available_models.length ?? 0} models</span>
              </span>
              <input
                data-testid="gemini-key-input"
                type="password"
                value={key}
                autoComplete="off"
                placeholder={gemini?.key_exists ? "New key to rotate" : "Gemini API key"}
                onChange={(event) => setKey(event.target.value)}
              />
              <button className="btn sm" data-testid="save-gemini-key" onClick={async () => {
                if (!key.trim()) return;
                if (gemini?.key_exists) await api.creds.rotateGeminiKey(key);
                else await api.creds.saveGeminiKey(key);
                setKey(""); setKeyMessage("Saved securely in macOS Keychain");
                await refreshGemini();
              }}>{gemini?.key_exists ? "Rotate" : "Save"}</button>
              <button className="btn sm" data-testid="test-gemini-key" disabled={!gemini?.key_exists} onClick={async () => {
                const result = await api.creds.testGeminiKey();
                setKeyMessage(result.message); await refreshGemini(); await refreshRoutes();
              }}>Test</button>
              <button className="btn sm" data-testid="delete-gemini-key" disabled={!gemini?.key_exists} onClick={async () => {
                await api.creds.deleteGeminiKey();
                setKey(""); setKeyMessage("Gemini key deleted");
                await refreshGemini(); await refreshRoutes();
              }}>Delete</button>
              <button className="btn sm" data-testid="live-gemini-smoke" disabled={!gemini?.key_exists} onClick={async () => {
                if (!window.confirm("Run two tiny, billable live Gemini smoke requests?")) return;
                const text = await api.creds.generateTextLiveSmoke(project.id, true);
                const structured = text.ok
                  ? await api.creds.generateStructuredJsonLiveSmoke(project.id, true)
                  : text;
                setKeyMessage(structured.message);
                await refreshGemini(); await refreshRoutes();
              }}>Live smoke</button>
            </div>
            {keyMessage && <div className="dim" data-testid="gemini-key-message">{keyMessage}</div>}
            {gemini?.last_tested && <div className="dim">Last tested: {gemini.last_tested}</div>}
          </div>
        </section>

        <section className="panel" style={{ marginTop: 14 }}>
          <div className="ph"><h3>Google Routes</h3></div>
          <div style={{ padding: "4px 14px 12px" }}>
            {["gemini_text", "gemini_structured_json", "gemini_image", "veo_video"].map((r) => {
              const info = routes[r];
              const status = info?.status ?? "unknown";
              const tagClass = status === "available" ? "good" : status === "limited" ? "warn" : "muted";
              return (
                <div key={r} className="row" style={{ padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
                  <span className="grow" style={{ fontWeight: 600 }}>{r.replaceAll("_", " ")}</span>
                  <span className={`tag ${tagClass}`}>{status}</span>
                </div>
              );
            })}
          </div>
        </section>

        <DesignPrimitivesShowcase />
      </div>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="panel-2 kpi">
      <div className="lab">{label}</div>
      <div className="val">{value}</div>
      {sub && <div className="dim" style={{ fontSize: 10.5, marginTop: 3 }}>{sub}</div>}
    </div>
  );
}
