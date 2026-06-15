// PromptStudio.tsx — port of cinemaos/mod-develop.jsx (ModPrompts section)
// Two-tab layout: Templates (static prompt library) and Per-shot (derived from shot fields).
// Textarea edits are local UI-only state — no persistence action exists for prompt rows.
// "Regenerate all" is disabled (calls paid prompt regeneration action in prototype — unsafe).
// Security: no prompt generation, no paid AI call, no queue execution, no external editor, no auto-commit, no file deletion.

import { useState, useMemo } from "react";
import { useStore } from "@store/index";
import type { Shot, Scene } from "@lib/db/types";
import { MiniKpi, RouteTag, Thumb, SceneTag, StatusPill } from "./ui/Primitives";

// ── Static template library ───────────────────────────────────────────────────

interface PromptTemplate {
  readonly id: string;
  readonly label: string;
  readonly category: string;
  readonly text: string;
}

const PROMPT_TEMPLATES: readonly PromptTemplate[] = [
  { id: "planner",  category: "Planning",    label: "Gemini Planner",      text: "You are a film planning assistant. Given the logline and style, produce a {n}-scene vertical (9:16) plan for a {dur}s thriller. For each scene return: title, duration, purpose, emotional beat, required shots, required assets. Mark hook / escalation / cliffhanger." },
  { id: "qa",       category: "QA",          label: "Gemini QA",           text: "Review this assembled cut. Check: duration within 75–90s, 9:16 1080×1920, captions readable, audio present, watermark present, no real logos, no HeyGen avatars, no graphic gore. Return a pass/fail list with fixes." },
  { id: "image",    category: "Image",       label: "Image / Reference",   text: "{action}. {location}. Vertical 9:16 still. Featuring {characters}, maintain character continuity. Realistic cinematic, {lighting}, {framing}. Photoreal, film grain, shallow depth of field. Negative: no real logos, no text, no warped faces/hands, no HeyGen." },
  { id: "veo_t2v",  category: "Video",       label: "Veo · text-to-video", text: "Vertical 9:16, 5–8s clip. {action}. Camera: {framing}, {camera}. Lighting: {lighting}. Realistic cinematic thriller, rainy night, low-key, dashboard glow. Maintain character & location continuity. No real logos, no branded UI, no graphic gore, no HeyGen." },
  { id: "veo_i2v",  category: "Video",       label: "Veo · image-to-video", text: "Animate this reference frame into a 5–8s vertical 9:16 clip. Motion: {camera}. Subtle rain, wipers, dashboard glow flicker. Keep the character's face, wardrobe, and the location geometry identical to the still. No new objects, no logos, no HeyGen." },
  { id: "regen",    category: "Video",       label: "Regeneration",        text: "Regenerate {code}. Previous issue: {issue}. Keep continuity with approved neighbours {prev}/{next}. Same framing and lighting; fix only the flagged problem. Vertical 9:16, 5–8s." },
  { id: "voice",    category: "Audio",       label: "Voice generation",    text: "Generate a {character} voice line for: \"{line}\". Tone: {tone}. Tight, close-mic, slight room. 48kHz. No music." },
  { id: "sound",    category: "Audio",       label: "Sound design",        text: "Design a layered bed: constant rain on glass, wiper rhythm at {bpm}, low tension drone rising under the reveal, sparse city hum. Duck everything −10dB under dialogue." },
  { id: "captions", category: "Post",        label: "Captions",            text: "From this dialogue timing, write burn-in captions: max 2 lines, ≤32 chars/line, bottom-safe, sentence case, no speaker labels. Output SRT." },
  { id: "process",  category: "Submission",  label: "Process note",        text: "Write a submission process note: chosen script + why, creative direction, scenes used, Google APIs/tools used, workflow, editing decisions, limitations, watermark statement, final export specs." },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

type TabOption = "templates" | "shots";
const TAB_OPTIONS: readonly { key: TabOption; label: string }[] = [
  { key: "templates", label: "Templates" },
  { key: "shots",     label: "Per-shot"  },
];

function buildShotPrompt(sh: Shot): string {
  const parts: string[] = [];
  if (sh.action)   parts.push(sh.action);
  if (sh.framing)  parts.push(`Framing: ${sh.framing}.`);
  if (sh.camera)   parts.push(`Camera: ${sh.camera}.`);
  if (sh.lighting) parts.push(`Lighting: ${sh.lighting}.`);
  return parts.join(" ") || "—";
}

// ── Template card ─────────────────────────────────────────────────────────────

interface TemplateCardProps {
  readonly t: PromptTemplate;
  readonly selected: boolean;
  readonly onSelect: () => void;
}

function TemplateCard({ t, selected, onSelect }: TemplateCardProps) {
  // UI-only local state — no persistence action exists for template edits.
  const [text, setText] = useState(t.text);

  return (
    <div
      className="panel"
      style={{ padding: 0, outline: selected ? "2px solid var(--ac)" : "none", outlineOffset: 2 }}
      data-testid="prompt-studio-card"
    >
      {/* Selectable header — native button for a11y (no nested buttons below) */}
      <button
        type="button"
        className="ph"
        style={{ width: "100%", textAlign: "left", background: "none", border: "none", cursor: "pointer" }}
        aria-pressed={selected}
        onClick={onSelect}
      >
        <span className="tag" style={{ fontSize: 10, padding: "1px 6px", background: "var(--bg-3)", color: "var(--tx-2)" }}>{t.category}</span>
        <h3 style={{ margin: 0, fontSize: 12.5, fontWeight: 700 }}>{t.label}</h3>
        <span className="spacer" />
      </button>

      {/* Textarea — outside the header button; locally editable, no persistence */}
      <div style={{ padding: "0 12px 12px" }}>
        <label htmlFor={`prompt-tmpl-${t.id}`} className="sr-only">{t.label} prompt text</label>
        <textarea
          id={`prompt-tmpl-${t.id}`}
          className="field mono"
          rows={4}
          style={{ fontSize: 11, lineHeight: 1.5, width: "100%", resize: "vertical" }}
          value={text}
          onChange={(e) => setText(e.target.value)}
          data-testid="prompt-studio-prompt-text"
        />
      </div>
    </div>
  );
}

// ── Shot prompt row ───────────────────────────────────────────────────────────

interface ShotRowProps {
  readonly sh: Shot;
  readonly scene: Scene | undefined;
  readonly selected: boolean;
  readonly onSelect: () => void;
}

function ShotRow({ sh, scene, selected, onSelect }: ShotRowProps) {
  const prompt = buildShotPrompt(sh);

  return (
    <div
      className="list-row"
      style={{
        flexDirection: "column", alignItems: "stretch", gap: 6,
        outline: selected ? "2px solid var(--ac)" : "none", outlineOffset: -2,
      }}
      data-testid="prompt-studio-card"
    >
      {/* Full row is a button — no nested interactive elements */}
      <button
        type="button"
        style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", padding: 0, cursor: "pointer" }}
        aria-pressed={selected}
        onClick={onSelect}
      >
        <div className="row" style={{ gap: 8, marginBottom: 6 }}>
          <Thumb code={sh.code} data-testid="prompt-studio-shot-preview" />
          <span className="mono b" style={{ color: "var(--ac)", fontSize: 11.5 }}>{sh.code}</span>
          <RouteTag route={sh.route} data-testid="prompt-studio-route-tag" />
          {scene && <SceneTag id={scene.id} data-testid="prompt-studio-scene-tag" />}
          <span className="spacer" />
          <StatusPill status={sh.status} />
        </div>
        <div
          className="mono dim"
          style={{ fontSize: 10.5, lineHeight: 1.5 }}
          data-testid="prompt-studio-prompt-text"
        >
          {prompt}
        </div>
      </button>
    </div>
  );
}

// ── Inspector panel ───────────────────────────────────────────────────────────

interface InspectorProps {
  readonly selectedTemplateId: string | null;
  readonly selectedShotId: string | null;
  readonly shots: Shot[];
  readonly scenes: Scene[];
  readonly tab: TabOption;
  readonly onClose: () => void;
}

function InspectorPanel({ selectedTemplateId, selectedShotId, shots, scenes, tab, onClose }: InspectorProps) {
  const tmpl   = PROMPT_TEMPLATES.find((t) => t.id === selectedTemplateId) ?? null;
  const shot   = shots.find((sh) => sh.id === selectedShotId) ?? null;
  const scene  = shot ? scenes.find((sc) => sc.id === shot.scene_id) : null;
  const prompt = shot ? buildShotPrompt(shot) : null;

  const title = tab === "templates" ? (tmpl?.label ?? "—") : (shot?.code ?? "—");

  return (
    <div
      className="panel"
      style={{ minWidth: 280, flexShrink: 0 }}
      data-testid="prompt-studio-inspector"
    >
      <div className="ph" style={{ gap: 8 }}>
        <span className="b" style={{ fontSize: 13 }}>{title}</span>
        <span className="spacer" />
        <button type="button" className="btn ghost sm" onClick={onClose} aria-label="Close inspector">
          ✕
        </button>
      </div>

      <div style={{ padding: "10px 13px", display: "flex", flexDirection: "column", gap: 10 }}>
        {tab === "templates" && tmpl && (
          <>
            <div className="drow" style={{ borderBottom: "none" }}>
              <span className="dk">Category</span>
              <span className="tag" style={{ fontSize: 10, padding: "1px 6px", background: "var(--bg-3)", color: "var(--tx-2)" }}>{tmpl.category}</span>
            </div>
            <div>
              <div className="lab" style={{ marginBottom: 4 }}>Prompt text</div>
              <div className="mono dim" style={{ fontSize: 10.5, lineHeight: 1.6 }}>{tmpl.text}</div>
            </div>
          </>
        )}

        {tab === "shots" && shot && (
          <>
            {/* shot meta */}
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <Thumb code={shot.code} data-testid="prompt-studio-shot-preview" />
              <RouteTag route={shot.route} data-testid="prompt-studio-route-tag" />
              {scene && <SceneTag id={scene.id} data-testid="prompt-studio-scene-tag" />}
              <StatusPill status={shot.status} />
            </div>

            {/* full derived prompt */}
            <div>
              <div className="lab" style={{ marginBottom: 4 }}>Derived prompt</div>
              <div
                className="mono dim"
                style={{ fontSize: 10.5, lineHeight: 1.6 }}
                data-testid="prompt-studio-prompt-text"
              >
                {prompt}
              </div>
            </div>

            {/* shot dialogue */}
            {shot.dialogue && (
              <div>
                <div className="lab" style={{ marginBottom: 4 }}>Dialogue</div>
                <div className="dim" style={{ fontSize: 11, lineHeight: 1.5 }}>{shot.dialogue}</div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function PromptStudio() {
  const { shots, scenes, setActive } = useStore();
  const [tab,        setTab]        = useState<TabOption>("templates");
  const [query,      setQuery]      = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handleTabChange = (t: TabOption) => {
    setTab(t);
    setSelectedId(null);
    setQuery("");
  };

  // ── filtered data per tab ──────────────────────────────────────────────────

  const filteredTemplates = useMemo(() => {
    const q = query.toLowerCase();
    if (!q) return PROMPT_TEMPLATES;
    return PROMPT_TEMPLATES.filter(
      (t) => t.label.toLowerCase().includes(q) || t.text.toLowerCase().includes(q) || t.category.toLowerCase().includes(q),
    );
  }, [query]);

  const filteredShots = useMemo(() => {
    const q = query.toLowerCase();
    if (!q) return shots;
    return shots.filter((sh) => {
      const derived = buildShotPrompt(sh).toLowerCase();
      return sh.code.toLowerCase().includes(q) || derived.includes(q);
    });
  }, [shots, query]);

  const isEmpty = tab === "templates" ? filteredTemplates.length === 0 : filteredShots.length === 0;

  // ── inspector visibility ───────────────────────────────────────────────────

  const showInspector = selectedId !== null;
  const selectedTemplateId = tab === "templates" ? selectedId : null;
  const selectedShotId     = tab === "shots"     ? selectedId : null;

  return (
    <div className="modwrap" data-testid="prompt-studio">
      {/* ── header ── */}
      <div className="modhead">
        <div>
          <h1>Prompt Studio</h1>
          <div className="sub">Editable prompt templates + per-shot prompts</div>
        </div>
        <div className="spacer" />
        {/* tab switcher */}
        <div className="seg" data-testid="prompt-studio-filter">
          {TAB_OPTIONS.map(({ key, label }) => (
            <button
              key={key}
              className={tab === key ? "on" : undefined}
              onClick={() => handleTabChange(key)}
              aria-pressed={tab === key}
            >
              {label}
            </button>
          ))}
        </div>
        {/* Regenerate all disabled — calls paid prompt regeneration in prototype (unsafe) */}
        <button className="btn" disabled title="Requires Gemini capability gate" style={{ marginLeft: 10 }}>
          Regenerate all
        </button>
      </div>

      {/* ── KPI bar ── */}
      <div className="row" style={{ padding: "10px 20px", gap: 16 }} data-testid="prompt-studio-kpis">
        <MiniKpi lab="Templates" val={PROMPT_TEMPLATES.length} />
        <MiniKpi lab="Shots"     val={shots.length} />
        <MiniKpi lab="Scenes"    val={scenes.length} />
      </div>

      {/* ── search bar ── */}
      <div className="row" style={{ padding: "0 20px 12px", gap: 10 }}>
        <label htmlFor="prompt-studio-search-input" className="sr-only">Search prompts</label>
        <input
          id="prompt-studio-search-input"
          className="field"
          placeholder={tab === "templates" ? "Search templates…" : "Search shots…"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ maxWidth: 280 }}
          data-testid="prompt-studio-search"
        />
        <div className="spacer" />
        <button
          className="btn ghost sm"
          onClick={() => setActive("shots")}
          data-testid="prompt-studio-safe-action"
        >
          Open Shot List
        </button>
      </div>

      {/* ── main content ── */}
      <div className="scroll modpad">
        <div className="row" style={{ gap: 16, alignItems: "flex-start" }}>
          {/* list/grid */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div data-testid="prompt-studio-list">
              {isEmpty && (
                <div
                  className="panel"
                  style={{ padding: 24, textAlign: "center", color: "var(--tx-3)" }}
                  data-testid="prompt-studio-empty"
                >
                  No prompts match.
                </div>
              )}
              {!isEmpty && tab === "templates" && (
                <div className="two-col" style={{ gridTemplateColumns: "1fr 1fr" }}>
                  {filteredTemplates.map((t) => (
                    <TemplateCard
                      key={t.id}
                      t={t}
                      selected={selectedId === t.id}
                      onSelect={() => setSelectedId(selectedId === t.id ? null : t.id)}
                    />
                  ))}
                </div>
              )}
              {!isEmpty && tab === "shots" && (
                <div className="panel">
                  <div className="ph" style={{ gap: 8 }}>
                    <span style={{ color: "var(--ac)", fontSize: 13 }}>≡</span>
                    <h3 style={{ margin: 0, fontSize: 12 }}>Shot Prompts</h3>
                    <span className="spacer" />
                    <small className="dim">{filteredShots.length} shots</small>
                  </div>
                  {filteredShots.map((sh) => (
                    <ShotRow
                      key={sh.id}
                      sh={sh}
                      scene={scenes.find((sc) => sc.id === sh.scene_id)}
                      selected={selectedId === sh.id}
                      onSelect={() => setSelectedId(selectedId === sh.id ? null : sh.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* inspector panel */}
          {showInspector && (
            <InspectorPanel
              selectedTemplateId={selectedTemplateId}
              selectedShotId={selectedShotId}
              shots={shots}
              scenes={scenes}
              tab={tab}
              onClose={() => setSelectedId(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
