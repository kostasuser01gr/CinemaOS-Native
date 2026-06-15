// CapabilityCenter.tsx — Phase H: Gemini/Veo Route Discovery + Capability Gate.
// Shows discovered Gemini model capabilities and which routes are enabled/disabled.
// No generation buttons. No secrets shown. Discovery requires explicit confirmation.

import { useState } from "react";
import { useStore } from "@store/index";
import type { GeminiCapabilitiesResult } from "@commands/types";

function StatusDot({ ok, warn }: { ok: boolean; warn?: boolean }) {
  const color = ok ? "#4cff91" : warn ? "#ffc94c" : "#ff4c6a";
  return <span style={{ color, fontSize: 10 }}>●</span>;
}

function Row({ label, ok, warn, detail }: { label: string; ok: boolean; warn?: boolean; detail: string }) {
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12, padding: "4px 0", borderBottom: "1px solid #1e2433" }}>
      <StatusDot ok={ok} warn={warn} />
      <span style={{ color: "#c5cfe8", minWidth: 220 }}>{label}</span>
      <span style={{ color: "#7888a4" }}>{detail}</span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ fontSize: 11, color: "#4c6ef5", fontWeight: 700, letterSpacing: 1, marginBottom: 6, textTransform: "uppercase" }}>{title}</div>
      {children}
    </div>
  );
}

export function CapabilityCenterModule() {
  const { geminiCapabilities, gemini, discoverCapabilities, loadCapabilities } = useStore();
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const c: GeminiCapabilitiesResult | null = geminiCapabilities;
  const keyPresent = gemini?.key_exists ?? false;

  async function onDiscover() {
    if (!keyPresent) {
      setError("No Gemini key saved. Add a key in Command Center first.");
      return;
    }
    setError(null);
    setRunning(true);
    try {
      await discoverCapabilities();
    } catch (e: unknown) {
      const msg = (e as { message?: string })?.message ?? String(e);
      setError(msg.includes("[REDACTED]") ? "Discovery failed (details redacted)" : msg.slice(0, 120));
    } finally {
      setRunning(false);
    }
  }

  async function onRefresh() {
    await loadCapabilities();
  }

  const textModels = c?.capabilities.filter(cap => cap.capability_kind === "text_generation") ?? [];
  const embedModels = c?.capabilities.filter(cap => cap.capability_kind === "embedding") ?? [];
  const imageModels = c?.capabilities.filter(cap => cap.capability_kind === "image_generation") ?? [];
  const veoModels   = c?.capabilities.filter(cap => cap.capability_kind === "veo_video") ?? [];

  return (
    <div data-testid="capability-center-panel" style={{ padding: 24, maxWidth: 700 }}>
      <div style={{ fontSize: 18, fontWeight: 700, color: "#e8eaf6", marginBottom: 4 }}>Capability Center</div>
      <div style={{ fontSize: 12, color: "#7888a4", marginBottom: 20 }}>
        Detects which Gemini models and routes are available for your API key.
        Makes one read-only model-list request — no generation.
      </div>

      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        <button
          data-testid="btn-discover-capabilities"
          onClick={onDiscover}
          disabled={running}
          style={{ padding: "8px 16px", background: running ? "#1e2433" : "#4c6ef5", color: "#fff", border: "none", borderRadius: 6, cursor: running ? "wait" : "pointer", fontSize: 13 }}
        >
          {running ? "Discovering…" : "Discover Gemini Capabilities"}
        </button>
        {c && (
          <button
            data-testid="btn-refresh-capabilities"
            onClick={onRefresh}
            style={{ padding: "8px 14px", background: "#1e2433", color: "#c5cfe8", border: "1px solid #2a3350", borderRadius: 6, cursor: "pointer", fontSize: 13 }}
          >
            Refresh from Cache
          </button>
        )}
      </div>

      {error && (
        <div style={{ padding: "8px 12px", background: "#2a1a1a", border: "1px solid #ff4c6a", borderRadius: 6, color: "#ff6b6b", fontSize: 12, marginBottom: 16 }}>
          {error}
        </div>
      )}

      {c && (
        <div data-testid="capability-discovery-result">
          <div style={{ fontSize: 11, color: "#7888a4", marginBottom: 16 }}>
            Last discovered: {c.discovered_at} · {c.total_models} models
          </div>

          <Section title="Key Status">
            <Row label="Gemini key present" ok={keyPresent} detail={keyPresent ? "Saved in Keychain" : "Not saved"} />
          </Section>

          <Section title="Route Availability">
            <Row label="Text generation"       ok={c.text_generation}             detail={c.text_generation ? `${textModels.length} model(s) available` : "No generateContent model"} />
            <Row label="Structured JSON"       ok={c.structured_json}             detail={c.structured_json ? "Enabled via generateContent" : "Unavailable"} />
            <Row label="Image generation"      ok={c.image_generation_available}  warn={false} detail={c.image_generation_available ? `${imageModels.length} model(s) found` : "Not available for this key — disabled"} />
            <Row label="Veo video generation"  ok={c.veo_video_available}         warn={false} detail={c.veo_video_available ? `${veoModels.length} model(s) found` : "Not available for this key — disabled"} />
            <Row label="Embedding"             ok={c.embedding_available}         detail={c.embedding_available ? `${embedModels.length} model(s) available` : "No embedding model"} />
          </Section>

          {textModels.length > 0 && (
            <Section title={`Text / JSON Models (${textModels.length})`}>
              {textModels.map(m => (
                <Row key={m.model_name} label={m.display_name || m.model_name} ok={m.available}
                  detail={`in:${m.input_token_limit.toLocaleString()} out:${m.output_token_limit.toLocaleString()}`} />
              ))}
            </Section>
          )}

          {embedModels.length > 0 && (
            <Section title={`Embedding Models (${embedModels.length})`}>
              {embedModels.map(m => (
                <Row key={m.model_name} label={m.display_name || m.model_name} ok={m.available} detail={`in:${m.input_token_limit.toLocaleString()}`} />
              ))}
            </Section>
          )}

          {c.disabled_routes.length > 0 && (
            <Section title="Disabled Routes">
              {c.disabled_routes.map(r => (
                <Row key={r.route} label={r.route} ok={false} detail={r.reason} />
              ))}
            </Section>
          )}
        </div>
      )}

      {!c && !running && (
        <div data-testid="capability-no-data" style={{ color: "#7888a4", fontSize: 12 }}>
          No capability data yet. Click &ldquo;Discover Gemini Capabilities&rdquo; to run the model-list check.
        </div>
      )}
    </div>
  );
}
