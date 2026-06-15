// CharacterBibleStudio.tsx — port of cinemaos/mod-develop.jsx (ModCharacters section)
// Three-column bible-card grid with click-to-open inspector panel.
// "Generate Bible" is disabled (calls paid Gemini generation in prototype).
// Security: no character generation, no paid AI call, no queue execution, no external editor, no auto-commit, no file deletion.

import { useState, useMemo } from "react";
import { useStore } from "@store/index";
import type { Character, Shot } from "@lib/db/types";
import { StatusPill, RouteTag, Thumb, MiniKpi } from "./ui/Primitives";

// ── Role colours ──────────────────────────────────────────────────────────────

const ROLE_COLORS: Readonly<Record<string, string>> = {
  Protagonist: "var(--ac)",
  Antagonist:  "var(--danger)",
  Supporting:  "var(--violet)",
  Minor:       "var(--tx-3)",
};

function roleColor(role: string): string {
  return ROLE_COLORS[role] ?? "var(--tx-2)";
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const ROLE_OPTIONS = ["all", "Protagonist", "Antagonist", "Supporting"] as const;
type RoleOption = typeof ROLE_OPTIONS[number];

function approvedLabel(approved: number): string {
  if (approved === 1) return "approved";
  return "pending";
}

// ── Bible card ────────────────────────────────────────────────────────────────

interface BibleCardProps {
  readonly character: Character;
  readonly shots: Shot[];
  readonly selected: boolean;
  readonly onSelect: () => void;
  readonly onOpenShots: () => void;
}

function parseCharNames(raw: string | null | undefined): string[] {
  try { return JSON.parse(raw ?? "[]") as string[]; } catch { return []; }
}

function BibleCard({ character, shots, selected, onSelect, onOpenShots }: BibleCardProps) {
  const linkedShots = shots.filter((sh) => parseCharNames(sh.characters).includes(character.name));
  const rc = roleColor(character.role ?? "");

  // Outer div avoids nested buttons (S6848 / invalid HTML).
  return (
    <div
      className="panel bible-card"
      style={{
        outline: selected ? "2px solid var(--ac)" : "none",
        outlineOffset: 2,
      }}
      data-testid="character-bible-card"
    >
      {/* Selectable body */}
      <button
        type="button"
        style={{
          display: "block", width: "100%", textAlign: "left",
          background: "none", border: "none", padding: 0, cursor: "pointer",
        }}
        aria-pressed={selected}
        onClick={onSelect}
      >
        {/* header row: name + role tag */}
        <div className="row" style={{ marginBottom: 8 }}>
          <span className="b" style={{ fontSize: 13.5 }}>{character.name}</span>
          <span className="spacer" />
          {character.role && (
            <span
              className="tag"
              style={{ color: rc, background: `color-mix(in srgb, ${rc} 14%, transparent)`, fontSize: 10.5, padding: "1.5px 7px" }}
              data-testid="character-bible-role-tag"
            >
              {character.role}
            </span>
          )}
        </div>

        {/* arc */}
        <div className="muted" style={{ fontSize: 11.5, marginBottom: 10, minHeight: 28 }}>
          {character.arc ?? "—"}
        </div>

        {/* wardrobe row */}
        {character.wardrobe && (
          <div className="drow" style={{ padding: "4px 0", border: "none" }}>
            <span className="dk" style={{ width: 72 }}>Wardrobe</span>
            <span className="dv" style={{ fontSize: 11 }}>{character.wardrobe}</span>
          </div>
        )}

        {/* linked shots row */}
        <div className="drow" style={{ padding: "4px 0", borderTop: character.wardrobe ? "1px solid var(--line)" : "none", borderBottom: "none" }}>
          <span className="dk" style={{ width: 72 }}>Shots</span>
          <span className="dv">{linkedShots.length}</span>
        </div>
      </button>

      {/* Footer row — outside selectable button */}
      <div className="row" style={{ marginTop: 10 }}>
        <StatusPill
          status={approvedLabel(character.approved)}
          data-testid="character-bible-status-pill"
        />
        <span className="spacer" />
        <button
          type="button"
          className="btn ghost sm"
          onClick={onOpenShots}
          data-testid="character-bible-safe-action"
        >
          Shots →
        </button>
      </div>
    </div>
  );
}

// ── Inspector panel ───────────────────────────────────────────────────────────

interface InspectorProps {
  readonly character: Character;
  readonly shots: Shot[];
  readonly onClose: () => void;
}

function InspectorPanel({ character, shots, onClose }: InspectorProps) {
  const rc          = roleColor(character.role ?? "");
  const linkedShots = shots.filter((sh) => parseCharNames(sh.characters).includes(character.name));

  return (
    <div
      className="panel"
      style={{ minWidth: 260, flexShrink: 0 }}
      data-testid="character-bible-inspector"
    >
      {/* inspector header */}
      <div className="ph" style={{ gap: 8 }}>
        <span className="b" style={{ fontSize: 13 }}>{character.name}</span>
        <span className="spacer" />
        <button type="button" className="btn ghost sm" onClick={onClose} aria-label="Close inspector">
          ✕
        </button>
      </div>

      <div style={{ padding: "10px 13px", display: "flex", flexDirection: "column", gap: 10 }}>
        {/* role */}
        {character.role && (
          <div className="drow" style={{ borderBottom: "none" }}>
            <span className="dk">Role</span>
            <span
              className="tag"
              style={{ color: rc, background: `color-mix(in srgb, ${rc} 14%, transparent)`, fontSize: 10.5, padding: "1.5px 7px" }}
            >
              {character.role}
            </span>
          </div>
        )}

        {/* approved */}
        <div className="drow" style={{ borderBottom: "none" }}>
          <span className="dk">Status</span>
          <StatusPill status={approvedLabel(character.approved)} />
        </div>

        {/* arc */}
        {character.arc && (
          <div>
            <div className="lab" style={{ marginBottom: 4 }}>Arc</div>
            <div className="dim" style={{ fontSize: 11.5 }}>{character.arc}</div>
          </div>
        )}

        {/* physical traits */}
        {(character.face ?? character.hair ?? character.build) && (
          <div>
            <div className="lab" style={{ marginBottom: 4 }}>Physical</div>
            {character.face     && <div className="dim" style={{ fontSize: 11 }}>Face: {character.face}</div>}
            {character.hair     && <div className="dim" style={{ fontSize: 11 }}>Hair: {character.hair}</div>}
            {character.build    && <div className="dim" style={{ fontSize: 11 }}>Build: {character.build}</div>}
          </div>
        )}

        {/* wardrobe */}
        {character.wardrobe && (
          <div>
            <div className="lab" style={{ marginBottom: 4 }}>Wardrobe</div>
            <div className="dim" style={{ fontSize: 11.5 }}>{character.wardrobe}</div>
          </div>
        )}

        {/* rules */}
        {character.rules && (
          <div>
            <div className="lab" style={{ marginBottom: 4 }}>Rules</div>
            <div className="dim" style={{ fontSize: 11 }}>{character.rules}</div>
          </div>
        )}

        {/* linked shots */}
        {linkedShots.length > 0 && (
          <div>
            <div className="lab" style={{ marginBottom: 6 }}>Linked Shots</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {linkedShots.map((sh) => (
                <div
                  key={sh.id}
                  className="panel-2"
                  style={{ padding: "6px 9px", display: "flex", alignItems: "center", gap: 8 }}
                  data-testid="character-bible-related-shot"
                >
                  <Thumb code={sh.code} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row" style={{ gap: 6, marginBottom: 2 }}>
                      <span className="mono b" style={{ fontSize: 11, color: "var(--ac)" }}>{sh.code}</span>
                      <RouteTag route={sh.route} />
                    </div>
                    <div className="dim truncate" style={{ fontSize: 10.5 }}>
                      {sh.action ?? "—"}
                    </div>
                  </div>
                  <StatusPill status={sh.status} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export function CharacterBibleStudio() {
  const { characters, shots, setActive } = useStore();
  const [query,      setQuery]      = useState("");
  const [fRole,      setFRole]      = useState<RoleOption>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const approvedCount = useMemo(() => characters.filter((c) => c.approved === 1).length, [characters]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase();
    return characters.filter((c) => {
      if (fRole !== "all" && c.role !== fRole) return false;
      if (q) {
        return (
          (c.name ?? "").toLowerCase().includes(q) ||
          (c.role ?? "").toLowerCase().includes(q) ||
          (c.arc  ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [characters, query, fRole]);

  const selectedCharacter = useMemo(
    () => characters.find((c) => c.id === selectedId) ?? null,
    [characters, selectedId],
  );

  return (
    <div className="modwrap" data-testid="character-bible-studio">
      {/* ── header ── */}
      <div className="modhead">
        <div>
          <h1>Character Bible</h1>
          <div className="sub">
            {characters.length} character{characters.length === 1 ? "" : "s"}
          </div>
        </div>
        <div className="spacer" />
        {/* Generate Bible disabled — calls paid Gemini AI generation in prototype */}
        <button className="btn" disabled title="Requires Gemini capability gate">
          Generate Bible
        </button>
      </div>

      {/* ── KPI bar ── */}
      <div className="row" style={{ padding: "10px 20px", gap: 16 }} data-testid="character-bible-kpis">
        <MiniKpi lab="Characters" val={characters.length} />
        <MiniKpi lab="Approved"   val={approvedCount} good={approvedCount === characters.length && characters.length > 0} />
        <MiniKpi lab="Shots"      val={shots.length} />
      </div>

      {/* ── filter bar ── */}
      <div className="row" style={{ padding: "0 20px 12px", gap: 10 }}>
        <label htmlFor="character-bible-search-input" className="sr-only">Search characters</label>
        <input
          id="character-bible-search-input"
          className="field"
          placeholder="Search characters…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ maxWidth: 240 }}
          data-testid="character-bible-search"
        />
        <div className="seg" data-testid="character-bible-role-filter">
          {ROLE_OPTIONS.map((r) => (
            <button
              key={r}
              className={fRole === r ? "on" : undefined}
              onClick={() => setFRole(r)}
              aria-pressed={fRole === r}
            >
              {r}
            </button>
          ))}
        </div>
        <div className="spacer" />
        <button
          className="btn ghost sm"
          onClick={() => setActive("shots")}
          data-testid="character-bible-safe-action"
        >
          Open Shot List
        </button>
      </div>

      {/* ── main content ── */}
      <div className="scroll modpad">
        <div className="row" style={{ gap: 16, alignItems: "flex-start" }}>
          {/* character grid */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div data-testid="character-bible-list">
              {filtered.length === 0 ? (
                <div
                  className="panel"
                  style={{ padding: 24, textAlign: "center", color: "var(--tx-3)" }}
                  data-testid="character-bible-empty"
                >
                  No characters match.
                </div>
              ) : (
                <div className="three-col">
                  {filtered.map((c) => (
                    <BibleCard
                      key={c.id}
                      character={c}
                      shots={shots}
                      selected={selectedId === c.id}
                      onSelect={() => setSelectedId(selectedId === c.id ? null : c.id)}
                      onOpenShots={() => setActive("shots")}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* inspector panel — shown when a character is selected */}
          {selectedCharacter && (
            <InspectorPanel
              character={selectedCharacter}
              shots={shots}
              onClose={() => setSelectedId(null)}
            />
          )}
        </div>
      </div>
    </div>
  );
}
