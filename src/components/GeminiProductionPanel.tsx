// GeminiProductionPanel — Phase I: gated text + structured JSON smoke buttons.
// SECURITY: confirm=true is always set by the store action. No raw key ever
// leaves Rust. No image/Veo generation is triggered here.

import { useState } from "react";
import { useStore } from "@store/index";

const DEMO_SCHEMA = {
  type: "object",
  required: ["title", "genre"],
  properties: {
    title: { type: "string" },
    genre: { type: "string" },
    logline: { type: "string" },
  },
};

function StatusLine({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", gap: 8, marginBottom: 4, fontSize: 12 }}>
      <span style={{ color: "#8b949e", minWidth: 120 }}>{label}</span>
      <span style={{ color: "#e8ecf4" }}>{value}</span>
    </div>
  );
}

export function GeminiProductionPanel() {
  const { generateTextGated, generateStructuredJsonGated, gatedTextResult, gatedStructuredResult } = useStore();
  const [textBusy, setTextBusy] = useState(false);
  const [jsonBusy, setJsonBusy] = useState(false);
  const [textError, setTextError] = useState<string | null>(null);
  const [jsonError, setJsonError] = useState<string | null>(null);

  async function runTextGated() {
    setTextBusy(true);
    setTextError(null);
    try {
      await generateTextGated(
        "Write a one-sentence logline for a short film about an AI that learns to make coffee.",
        undefined,
        "You are a professional screenwriter."
      );
    } catch (e: unknown) {
      setTextError(e instanceof Error ? e.message : String(e));
    } finally {
      setTextBusy(false);
    }
  }

  async function runStructuredJson() {
    setJsonBusy(true);
    setJsonError(null);
    try {
      await generateStructuredJsonGated(
        "Generate a short film concept with title, genre, and logline.",
        DEMO_SCHEMA,
        undefined,
        "You are a professional screenwriter. Respond only with valid JSON."
      );
    } catch (e: unknown) {
      setJsonError(e instanceof Error ? e.message : String(e));
    } finally {
      setJsonBusy(false);
    }
  }

  return (
    <div data-testid="gemini-production-panel" style={{ padding: "20px 24px" }}>
      <h1 style={{ fontSize: 16, fontWeight: 700, color: "#e8ecf4", margin: "0 0 4px" }}>
        Gemini Production
      </h1>
      <p style={{ fontSize: 12, color: "#8b949e", margin: "0 0 20px" }}>
        Gated text and structured JSON generation — requires Keychain key + capability discovery.
        All calls require explicit confirmation. No image or Veo generation.
      </p>

      {/* Text generation */}
      <section style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 13, fontWeight: 600, color: "#c9d1d9", margin: "0 0 10px" }}>
          Text Generation
        </h2>
        <button
          data-testid="btn-generate-text-gated"
          onClick={runTextGated}
          disabled={textBusy}
          style={{
            padding: "7px 14px", fontSize: 12, borderRadius: 6, border: "none",
            background: textBusy ? "#21262d" : "#1f6feb", color: "#e8ecf4",
            cursor: textBusy ? "not-allowed" : "pointer", marginBottom: 10,
          }}
        >
          {textBusy ? "Generating…" : "Run Text Smoke (confirm=true)"}
        </button>

        {textError && (
          <div data-testid="text-gated-error" style={{ fontSize: 12, color: "#f85149", marginBottom: 8 }}>
            Error: {textError}
          </div>
        )}

        {gatedTextResult && (
          <div data-testid="text-gated-result" style={{ background: "#161b22", borderRadius: 6, padding: 10, marginTop: 4 }}>
            <StatusLine label="Status" value={gatedTextResult.ok ? "ok" : "failed"} />
            <StatusLine label="Model" value={gatedTextResult.model} />
            <StatusLine label="Route" value={gatedTextResult.route} />
            <StatusLine label="Tokens est." value={String(gatedTextResult.tokens_estimated)} />
            {gatedTextResult.retry_suggested && (
              <StatusLine label="Retry" value="suggested" />
            )}
            <div style={{ marginTop: 8, fontSize: 12, color: "#c9d1d9", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {gatedTextResult.text}
            </div>
          </div>
        )}
      </section>

      {/* Structured JSON generation */}
      <section>
        <h2 style={{ fontSize: 13, fontWeight: 600, color: "#c9d1d9", margin: "0 0 10px" }}>
          Structured JSON Generation
        </h2>
        <p style={{ fontSize: 11, color: "#6e7681", margin: "0 0 8px" }}>
          Schema: {JSON.stringify(DEMO_SCHEMA.required)} required fields
        </p>
        <button
          data-testid="btn-generate-structured-json-gated"
          onClick={runStructuredJson}
          disabled={jsonBusy}
          style={{
            padding: "7px 14px", fontSize: 12, borderRadius: 6, border: "none",
            background: jsonBusy ? "#21262d" : "#1f6feb", color: "#e8ecf4",
            cursor: jsonBusy ? "not-allowed" : "pointer", marginBottom: 10,
          }}
        >
          {jsonBusy ? "Generating…" : "Run Structured JSON Smoke (confirm=true)"}
        </button>

        {jsonError && (
          <div data-testid="structured-json-gated-error" style={{ fontSize: 12, color: "#f85149", marginBottom: 8 }}>
            Error: {jsonError}
          </div>
        )}

        {gatedStructuredResult && (
          <div data-testid="structured-json-gated-result" style={{ background: "#161b22", borderRadius: 6, padding: 10, marginTop: 4 }}>
            <StatusLine label="Status" value={gatedStructuredResult.ok ? "ok" : "validation errors"} />
            <StatusLine label="Model" value={gatedStructuredResult.model} />
            <StatusLine label="Route" value={gatedStructuredResult.route} />
            <StatusLine label="Tokens est." value={String(gatedStructuredResult.tokens_estimated)} />
            {gatedStructuredResult.validation_errors.length > 0 && (
              <div data-testid="validation-errors" style={{ marginTop: 6 }}>
                {gatedStructuredResult.validation_errors.map((err, i) => (
                  <div key={i} style={{ fontSize: 11, color: "#f0b429" }}>{err}</div>
                ))}
              </div>
            )}
            <pre style={{ marginTop: 8, fontSize: 11, color: "#c9d1d9", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
              {JSON.stringify(gatedStructuredResult.value, null, 2)}
            </pre>
          </div>
        )}
      </section>

      <section style={{ marginTop: 24, borderTop: "1px solid #21262d", paddingTop: 16 }}>
        <h2 style={{ fontSize: 13, fontWeight: 600, color: "#c9d1d9", margin: "0 0 8px" }}>
          Security Invariants
        </h2>
        <ul style={{ fontSize: 11, color: "#6e7681", margin: 0, paddingLeft: 16, lineHeight: 1.8 }}>
          <li>Gemini API key loaded from macOS Keychain only — never exposed to frontend</li>
          <li>All generation requires <code style={{ color: "#79c0ff" }}>confirm=true</code></li>
          <li>Capability gate checked server-side before every call</li>
          <li>All calls audited in <code style={{ color: "#79c0ff" }}>gemini_gated_events</code> table</li>
          <li>No image generation · No Veo generation</li>
        </ul>
      </section>
    </div>
  );
}

export const GeminiProductionPanelModule = GeminiProductionPanel;
