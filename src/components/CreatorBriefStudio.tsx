// Phase BJ: Creator Brief / Movie Builder Mode
// Operator-facing brief builder that converts movie intent into a local,
// reviewable production plan. All generation/upload/publish actions disabled.
// Data is UI-only local state; no backend persistence.
// Security: no paid generation, no API keys, no auto-commit, no external editor.
import { useState, useMemo } from "react";
import { useStore, type ModuleKey } from "@store/index";
import { MiniKpi, ProgressBar, StatusPill } from "./ui/Primitives";

// ── Brief data model (UI-only state) ─────────────────────────────────────────

interface CreatorBrief {
  title: string;
  logline: string;
  genre: string;
  tone: string;
  durationTarget: string;
  format: string;
  language: string;
  styleNotes: string;
  characters: string;
  locations: string;
  sceneIdeas: string;
  dialogueNotes: string;
  audioNotes: string;
  constraints: string;
  deliveryTarget: string;
}

const EMPTY_BRIEF: CreatorBrief = {
  title: "", logline: "", genre: "", tone: "",
  durationTarget: "", format: "9:16 Vertical", language: "English",
  styleNotes: "", characters: "", locations: "", sceneIdeas: "",
  dialogueNotes: "", audioNotes: "", constraints: "", deliveryTarget: "",
};

// ── Checklist card definitions ────────────────────────────────────────────────

const CHECKLIST_DEFS = [
  { key: "scene-plan",   label: "Scene Plan",         navTarget: "scenes"     as ModuleKey, items: ["Define scene count", "Add location per scene", "Set scene mood/tone", "Mark pivotal scenes"] },
  { key: "shot-list",    label: "Shot List",          navTarget: "shots"      as ModuleKey, items: ["List shots per scene", "Set camera angles", "Add dialogue cues", "Set shot duration estimates"] },
  { key: "characters",   label: "Character Bible",    navTarget: "characters" as ModuleKey, items: ["Name all characters", "Write character arcs", "Define visual look", "Set voice/dialogue tone"] },
  { key: "locations",    label: "Location Bible",     navTarget: "locations"  as ModuleKey, items: ["Name all locations", "Describe visual style", "Set day/night", "Note practical requirements"] },
  { key: "prompts",      label: "Prompt Studio",      navTarget: "prompts"    as ModuleKey, items: ["Draft image prompts per shot", "Add style modifiers", "Set lighting notes", "Review prompt pack"] },
  { key: "audio",        label: "Audio Plan",         navTarget: "audio"      as ModuleKey, items: ["Set music mood/genre", "List SFX needs", "Add dialogue VO notes", "Plan caption coverage"] },
  { key: "render",       label: "Render & Delivery",  navTarget: "render"     as ModuleKey, items: ["Set render preset", "Confirm aspect ratio", "Set output format", "Add delivery notes"] },
  { key: "submission",   label: "Submission Pack",    navTarget: "submission" as ModuleKey, items: ["Set platform target", "Add watermark note", "Add credits", "Review delivery checklist"] },
] as const;

type ChecklistKey = (typeof CHECKLIST_DEFS)[number]["key"];

interface ChecklistCard {
  key: ChecklistKey;
  label: string;
  navTarget: ModuleKey;
  items: readonly string[];
  status: "pending" | "partial" | "ready";
}

// ── Derived plan helpers ──────────────────────────────────────────────────────

function briefCompletionPct(b: CreatorBrief): number {
  const fields: (keyof CreatorBrief)[] = [
    "title", "logline", "genre", "tone", "durationTarget", "characters",
    "locations", "sceneIdeas", "audioNotes",
  ];
  const filled = fields.filter((f) => b[f].trim().length > 0).length;
  return Math.round((filled / fields.length) * 100);
}

function cardStatus(brief: CreatorBrief, key: ChecklistKey): "pending" | "partial" | "ready" {
  if (key === "scene-plan")  return brief.sceneIdeas.trim() ? (brief.locations.trim() ? "ready" : "partial") : "pending";
  if (key === "shot-list")   return brief.sceneIdeas.trim() ? "partial" : "pending";
  if (key === "characters")  return brief.characters.trim() ? "ready" : "pending";
  if (key === "locations")   return brief.locations.trim() ? "ready" : "pending";
  if (key === "prompts")     return brief.styleNotes.trim() ? "partial" : "pending";
  if (key === "audio")       return brief.audioNotes.trim() ? "ready" : "pending";
  if (key === "render")      return brief.format.trim() && brief.durationTarget.trim() ? "ready" : "partial";
  if (key === "submission")  return brief.deliveryTarget.trim() ? "partial" : "pending";
  return "pending";
}

function buildChecklist(brief: CreatorBrief): ChecklistCard[] {
  return CHECKLIST_DEFS.map((d) => ({
    ...d,
    status: cardStatus(brief, d.key),
  }));
}

function buildPlanSummary(b: CreatorBrief): string {
  if (!b.title && !b.logline) return "";
  const parts: string[] = [];
  if (b.title)          parts.push(`Title: ${b.title}`);
  if (b.logline)        parts.push(`Concept: ${b.logline}`);
  if (b.genre || b.tone) parts.push(`Genre/Tone: ${[b.genre, b.tone].filter(Boolean).join(", ")}`);
  if (b.durationTarget) parts.push(`Target duration: ${b.durationTarget}`);
  if (b.format)         parts.push(`Format: ${b.format}`);
  if (b.characters)     parts.push(`Characters: ${b.characters}`);
  if (b.locations)      parts.push(`Locations: ${b.locations}`);
  if (b.sceneIdeas)     parts.push(`Scenes: ${b.sceneIdeas}`);
  if (b.audioNotes)     parts.push(`Audio: ${b.audioNotes}`);
  if (b.constraints)    parts.push(`Constraints: ${b.constraints}`);
  if (b.deliveryTarget) parts.push(`Delivery: ${b.deliveryTarget}`);
  return parts.join("\n");
}

// ── Status-pill adapter ───────────────────────────────────────────────────────

function pillStatus(s: "pending" | "partial" | "ready"): string {
  if (s === "ready")   return "approved";
  if (s === "partial") return "queued";
  return "pending";
}

// ── ChecklistCard component ───────────────────────────────────────────────────

interface CardProps {
  card: ChecklistCard;
  selected: boolean;
  onSelect: (key: ChecklistKey) => void;
  onOpen: (target: ModuleKey) => void;
}

function BriefChecklist({ card, selected, onSelect, onOpen }: CardProps) {
  return (
    <div
      className="panel"
      data-testid="creator-brief-card"
      style={{ marginBottom: 8, cursor: "pointer" }}
      onClick={() => onSelect(card.key)}
    >
      <div className="lib-card-body" style={{ borderRadius: 8 }}>
        <div className="row">
          <span className="b">{card.label}</span>
          <StatusPill status={pillStatus(card.status)} data-testid="creator-brief-status-pill" />
        </div>
        {selected && (
          <ul style={{ margin: "8px 0 4px 16px", padding: 0, color: "var(--muted)" }}>
            {card.items.map((item) => (
              <li key={item} style={{ fontSize: 12, marginBottom: 3 }}>{item}</li>
            ))}
          </ul>
        )}
        <div className="row mt2" style={{ justifyContent: "flex-end" }}>
          <button
            type="button"
            data-testid="creator-brief-safe-action"
            className="tag good"
            style={{ cursor: "pointer", border: "none", background: "none", padding: "2px 8px" }}
            onClick={(e) => { e.stopPropagation(); onOpen(card.navTarget); }}
          >
            Open {card.label} →
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function CreatorBriefStudio() {
  const { setActive } = useStore();
  const [brief, setBrief] = useState<CreatorBrief>(EMPTY_BRIEF);
  const [selectedCard, setSelectedCard] = useState<ChecklistKey | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  const pct = useMemo(() => briefCompletionPct(brief), [brief]);
  const checklist = useMemo(() => buildChecklist(brief), [brief]);
  const planSummary = useMemo(() => buildPlanSummary(brief), [brief]);

  const readyCount = checklist.filter((c) => c.status === "ready").length;
  const partialCount = checklist.filter((c) => c.status === "partial").length;
  const pendingCount = checklist.filter((c) => c.status === "pending").length;

  function field(key: keyof CreatorBrief, value: string) {
    setBrief((prev) => ({ ...prev, [key]: value }));
  }

  const hasMinBrief = brief.title.trim().length > 0 && brief.logline.trim().length > 0;

  return (
    <section
      data-testid="creator-brief-studio"
      style={{ marginTop: 20, border: "1px solid var(--line)", borderRadius: 12, overflow: "hidden" }}
    >
      {/* ── Header ── */}
      <div className="ph" style={{ background: "var(--surface)", borderBottom: "1px solid var(--line)" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>Creator Brief</h2>
          <div className="dim" style={{ fontSize: 12, marginTop: 2 }}>
            Describe your movie and get a structured local production plan
          </div>
        </div>
        <span className="spacer" />
        <button
          type="button"
          className={`tag${showPreview ? " good" : ""}`}
          style={{ cursor: "pointer", border: "none", background: "none" }}
          onClick={() => setShowPreview((v) => !v)}
        >
          {showPreview ? "← Back to Brief" : "View Plan Preview →"}
        </button>
      </div>

      {/* ── KPI row ── */}
      <div
        data-testid="creator-brief-kpis"
        className="cc-grid"
        style={{ gridTemplateColumns: "repeat(4,1fr)", gap: 10, padding: "12px 14px", background: "var(--surface)" }}
      >
        <MiniKpi lab="Completion" val={`${pct}%`} />
        <MiniKpi lab="Ready" val={String(readyCount)} />
        <MiniKpi lab="In Progress" val={String(partialCount)} />
        <MiniKpi lab="Pending" val={String(pendingCount)} />
      </div>

      {/* ── Progress bar ── */}
      <div style={{ padding: "0 14px 10px", background: "var(--surface)" }}>
        <ProgressBar value={pct} data-testid="creator-brief-progress" />
      </div>

      {showPreview ? (
        // ── Plan Preview ──
        <div data-testid="creator-brief-preview" style={{ padding: "14px 16px" }}>
          <div className="ph" style={{ paddingLeft: 0 }}>
            <h3 style={{ margin: 0 }}>Movie Creation Plan</h3>
            <span className="dim" style={{ fontSize: 12 }}>Local read-only preview — not persisted</span>
          </div>
          {planSummary ? (
            <pre
              style={{
                fontFamily: "var(--font-mono, monospace)",
                fontSize: 12,
                lineHeight: 1.7,
                whiteSpace: "pre-wrap",
                background: "var(--surface)",
                padding: 14,
                borderRadius: 8,
                marginTop: 12,
                color: "var(--text)",
                border: "1px solid var(--line)",
              }}
            >
              {planSummary}
            </pre>
          ) : (
            <div data-testid="creator-brief-empty" className="empty" style={{ padding: 28, textAlign: "center" }}>
              Fill in the brief to generate a plan preview
            </div>
          )}

          {/* ── Checklist in preview mode ── */}
          <div data-testid="creator-brief-checklist" style={{ marginTop: 18 }}>
            <div className="ph" style={{ paddingLeft: 0, paddingBottom: 8 }}>
              <h4 style={{ margin: 0 }}>Production Checklist</h4>
            </div>
            {checklist.map((card) => (
              <BriefChecklist
                key={card.key}
                card={card}
                selected={selectedCard === card.key}
                onSelect={(k) => setSelectedCard(selectedCard === k ? null : k)}
                onOpen={setActive}
              />
            ))}
          </div>

          {/* ── Disabled unsafe actions ── */}
          <div style={{ marginTop: 16, padding: "10px 0", borderTop: "1px solid var(--line)" }}>
            <div className="dim" style={{ fontSize: 11, marginBottom: 8 }}>
              Generation actions — disabled (requires operator gate approval)
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {[
                "Generate Movie", "Auto Create Project", "Generate Scenes",
                "Generate Shots", "Generate Prompts", "Generate Voice",
                "Send to Queue", "Publish", "Upload", "Sync",
              ].map((label) => (
                <button
                  key={label}
                  type="button"
                  data-testid="creator-brief-disabled-action"
                  disabled
                  style={{ opacity: 0.38, cursor: "not-allowed", padding: "4px 12px", borderRadius: 6, fontSize: 12 }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        // ── Brief Form ──
        <div
          data-testid="creator-brief-form"
          style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0 }}
        >
          {/* Left: inputs */}
          <div style={{ padding: "14px 16px", borderRight: "1px solid var(--line)" }}>
            <h4 style={{ margin: "0 0 12px" }}>Brief</h4>

            <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Title</label>
            <input
              type="text"
              data-testid="creator-brief-title"
              value={brief.title}
              onChange={(e) => field("title", e.target.value)}
              placeholder="Your movie title"
              style={{ width: "100%", marginBottom: 12 }}
            />

            <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Logline / Concept</label>
            <textarea
              data-testid="creator-brief-logline"
              value={brief.logline}
              onChange={(e) => field("logline", e.target.value)}
              placeholder="One or two sentence description of your movie..."
              rows={3}
              style={{ width: "100%", marginBottom: 12, resize: "vertical" }}
            />

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
              <div>
                <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Genre</label>
                <input
                  type="text"
                  data-testid="creator-brief-genre"
                  value={brief.genre}
                  onChange={(e) => field("genre", e.target.value)}
                  placeholder="e.g. Thriller, Drama"
                />
              </div>
              <div>
                <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Tone</label>
                <input
                  type="text"
                  data-testid="creator-brief-tone"
                  value={brief.tone}
                  onChange={(e) => field("tone", e.target.value)}
                  placeholder="e.g. Tense, Warm"
                />
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
              <div>
                <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Target Duration</label>
                <input
                  type="text"
                  data-testid="creator-brief-duration"
                  value={brief.durationTarget}
                  onChange={(e) => field("durationTarget", e.target.value)}
                  placeholder="e.g. 2:30"
                />
              </div>
              <div>
                <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Format / Ratio</label>
                <input
                  type="text"
                  data-testid="creator-brief-style"
                  value={brief.format}
                  onChange={(e) => field("format", e.target.value)}
                  placeholder="9:16 Vertical"
                />
              </div>
            </div>

            <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Visual Style Notes</label>
            <input
              type="text"
              value={brief.styleNotes}
              onChange={(e) => field("styleNotes", e.target.value)}
              placeholder="e.g. Cinematic noir, warm colour grade"
              style={{ width: "100%", marginBottom: 12 }}
            />
          </div>

          {/* Right: production details */}
          <div style={{ padding: "14px 16px" }}>
            <h4 style={{ margin: "0 0 12px" }}>Production Details</h4>

            <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Characters</label>
            <textarea
              data-testid="creator-brief-characters"
              value={brief.characters}
              onChange={(e) => field("characters", e.target.value)}
              placeholder="List main characters, one per line..."
              rows={3}
              style={{ width: "100%", marginBottom: 12, resize: "vertical" }}
            />

            <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Locations</label>
            <textarea
              data-testid="creator-brief-locations"
              value={brief.locations}
              onChange={(e) => field("locations", e.target.value)}
              placeholder="List key locations, one per line..."
              rows={2}
              style={{ width: "100%", marginBottom: 12, resize: "vertical" }}
            />

            <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Scene Ideas</label>
            <textarea
              data-testid="creator-brief-scenes"
              value={brief.sceneIdeas}
              onChange={(e) => field("sceneIdeas", e.target.value)}
              placeholder="Key scenes, story beats, or moments you want to capture..."
              rows={3}
              style={{ width: "100%", marginBottom: 12, resize: "vertical" }}
            />

            <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Audio / Music Mood</label>
            <input
              type="text"
              data-testid="creator-brief-audio"
              value={brief.audioNotes}
              onChange={(e) => field("audioNotes", e.target.value)}
              placeholder="e.g. Tense score, ambient rain, sparse dialogue"
              style={{ width: "100%", marginBottom: 12 }}
            />

            <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Constraints / Notes</label>
            <textarea
              data-testid="creator-brief-constraints"
              value={brief.constraints}
              onChange={(e) => field("constraints", e.target.value)}
              placeholder="Technical or creative constraints..."
              rows={2}
              style={{ width: "100%", marginBottom: 12, resize: "vertical" }}
            />

            <label className="b" style={{ display: "block", fontSize: 12, marginBottom: 4 }}>Delivery Target</label>
            <input
              type="text"
              value={brief.deliveryTarget}
              onChange={(e) => field("deliveryTarget", e.target.value)}
              placeholder="e.g. Facebook Watch, 9:16 MP4"
              style={{ width: "100%", marginBottom: 16 }}
            />

            {/* Quick-nav to modules */}
            <div style={{ borderTop: "1px solid var(--line)", paddingTop: 12 }}>
              <div className="b" style={{ fontSize: 12, marginBottom: 8 }}>Quick Navigate</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {(["scenes", "shots", "characters", "locations", "prompts", "audio", "render", "submission"] as ModuleKey[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    data-testid="creator-brief-safe-action"
                    className="tag good"
                    style={{ cursor: "pointer", border: "none", background: "none", padding: "3px 10px", fontSize: 12 }}
                    onClick={() => setActive(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {!hasMinBrief && (
              <div data-testid="creator-brief-empty" className="dim" style={{ fontSize: 11, marginTop: 10 }}>
                Add a title and logline to unlock the plan preview
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
