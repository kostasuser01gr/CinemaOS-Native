// ui/Primitives.tsx — shared design-system primitives, ported from cinemaos/util.jsx.
// These are the exact visual building blocks used across all 20+ modules.
// Data: useStore() for scene/project lookups; no API calls, no generation.

import { useStore } from "@store/index";

// Minimal SVG icon helper — paths from cinemaos/util.jsx ICONS map.
function SvgIcon({ d, size = 16 }: Readonly<{ d: string; size?: number }>) {
  // Use segment content (first 8 chars) as stable key — no array index.
  const segments = d.split("M").filter(Boolean);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      {segments.map((seg) => (
        <path key={seg.slice(0, 8)} d={"M" + seg} />
      ))}
    </svg>
  );
}

const STAR_PATH = "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z";
const FILM_PATH = "M4 3h16v18H4zM8 3v18M16 3v18M4 8h4M4 13h4M4 18h4M16 8h4M16 13h4M16 18h4";

// ── StatusPill ───────────────────────────────────────────────────────────────
// Renders a coloured badge for shot/render/asset status.
// CSS: .st.{status}  (styles.css lines 210-220)

interface StatusPillProps {
  readonly status: string;
  readonly "data-testid"?: string;
}

export function StatusPill({ status, "data-testid": testid }: StatusPillProps) {
  return (
    <span className={`st ${status}`} data-testid={testid}>
      {status}
    </span>
  );
}

// ── RouteTag ─────────────────────────────────────────────────────────────────
// Renders a route badge: Veo (violet), Image (ac/cyan), Manual (muted).

interface RouteTagProps {
  readonly route: string;
  readonly "data-testid"?: string;
}

const ROUTE_MAP: Readonly<Record<string, { c: string; t: string }>> = {
  veo:    { c: "violet", t: "Veo" },
  image:  { c: "ac",     t: "Image" },
  manual: { c: "muted",  t: "Manual" },
};

export function RouteTag({ route, "data-testid": testid }: RouteTagProps) {
  const m = ROUTE_MAP[route] ?? ROUTE_MAP.manual;
  return (
    <span
      className={`tag ${m.c}`}
      style={{ fontSize: 10.5, padding: "1.5px 7px" }}
      data-testid={testid}
    >
      {m.t}
    </span>
  );
}

// ── Stars ────────────────────────────────────────────────────────────────────
// 5-star rating widget. onChange is optional (read-only when omitted).

interface StarsProps {
  readonly value: number;
  readonly onChange?: (n: number) => void;
  readonly size?: number;
  readonly "data-testid"?: string;
}

export function Stars({ value, onChange, size = 13, "data-testid": testid }: StarsProps) {
  return (
    <div className="row" style={{ gap: 2 }} data-testid={testid}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          className="iconbtn"
          style={{
            width: "auto",
            height: "auto",
            padding: 1,
            color: n <= value ? "var(--warn)" : "var(--tx-3)",
          }}
          onClick={(e) => {
            e.stopPropagation();
            onChange?.(n === value ? 0 : n);
          }}
          aria-label={`Rate ${n} star${n !== 1 ? "s" : ""}`}
        >
          <svg width={size} height={size} viewBox="0 0 24 24"
            fill={n <= value ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"
            aria-hidden="true">
            <path d={STAR_PATH} />
          </svg>
        </button>
      ))}
    </div>
  );
}

// ── Thumb ────────────────────────────────────────────────────────────────────
// 9:16 video thumbnail placeholder with film-grain texture overlay.
// Mirrors .thumb CSS from components.css lines 143-147.

interface ThumbProps {
  readonly code: string;
  readonly route?: string;
  readonly dur?: number;
  readonly "data-testid"?: string;
  readonly style?: React.CSSProperties;
}

export function Thumb({ code, dur, "data-testid": testid, style }: ThumbProps) {
  return (
    <div
      className="thumb"
      data-testid={testid}
      style={{ width: 54, height: 84, borderRadius: 7, flexShrink: 0, ...style }}
    >
      <span className="tcode" style={{ fontSize: 8 }}>{code}</span>
      <div className="grain" />
      <div className="tplay">
        <SvgIcon d={FILM_PATH} size={16} />
      </div>
      {dur != null && <span className="tdur">{dur}s</span>}
    </div>
  );
}

// ── SceneTag ─────────────────────────────────────────────────────────────────
// Renders a scene number badge (S1, S2 …) by looking up the scene from the store.
// Always renders the testid container so tests can find it even before hydration.

interface SceneTagProps {
  readonly id: string;
  readonly "data-testid"?: string;
}

export function SceneTag({ id, "data-testid": testid }: SceneTagProps) {
  const { scenes } = useStore();
  const sc = scenes.find((s) => s.id === id);
  const label = sc ? `S${sc.n}` : "—";
  return (
    <span className="tag muted" style={{ fontSize: 10 }} data-testid={testid}>
      {label}
    </span>
  );
}

// ── ProgressBar ───────────────────────────────────────────────────────────────
// Horizontal progress bar (0-100). CSS: .bar / .bar > i (styles.css lines 171-174).

type BarVariant = "default" | "warn" | "good";

interface ProgressBarProps {
  readonly value: number;
  readonly variant?: BarVariant;
  readonly "data-testid"?: string;
}

function barClass(variant: BarVariant): string {
  if (variant === "warn") return "bar warn";
  if (variant === "good") return "bar good";
  return "bar";
}

export function ProgressBar({
  value,
  variant = "default",
  "data-testid": testid,
}: ProgressBarProps) {
  return (
    <div className={barClass(variant)} data-testid={testid}>
      <i style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

// ── MiniKpi ───────────────────────────────────────────────────────────────────
// Small KPI card used in grid dashboards. CSS: .panel-2.kpi

interface MiniKpiProps {
  readonly lab: string;
  readonly val: string | number;
  readonly sub?: string;
  readonly warn?: boolean;
  readonly good?: boolean;
  readonly "data-testid"?: string;
}

function kpiColor(good?: boolean, warn?: boolean): string {
  if (good) return "var(--good)";
  if (warn) return "var(--warn)";
  return "var(--tx-0)";
}

export function MiniKpi({ lab, val, sub, warn, good, "data-testid": testid }: MiniKpiProps) {
  return (
    <div className="panel-2 kpi" data-testid={testid}>
      <div className="lab">{lab}</div>
      <div className="val" style={{ color: kpiColor(good, warn) }}>{val}</div>
      {sub && <div className="dim" style={{ fontSize: 10.5, marginTop: 3 }}>{sub}</div>}
    </div>
  );
}

// ── DesignPrimitivesShowcase ──────────────────────────────────────────────────
// Renders one instance of every primitive with testids. Used in Command Center
// ── ReadinessRing ──────────────────────────────────────────────────────────────

function ringColor(value: number): string {
  if (value >= 80) return "var(--good)";
  if (value >= 50) return "var(--ac)";
  return "var(--warn)";
}

export function ReadinessRing({ value, size = 116 }: Readonly<{ value: number; size?: number }>) {
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: size, height: size, flexShrink: 0 }} data-testid="readiness-ring">
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bg-3)" strokeWidth={9} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={ringColor(value)}
          strokeWidth={9} strokeLinecap="round" strokeDasharray={c}
          strokeDashoffset={c * (1 - value / 100)}
          style={{ transition: "stroke-dashoffset .6s ease" }}
        />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
        <div>
          <div style={{ fontSize: Math.round(size * 0.26), fontWeight: 760, letterSpacing: "-0.03em", lineHeight: 1 }}>
            {value}<small style={{ fontSize: Math.round(size * 0.13), color: "var(--tx-2)" }}>%</small>
          </div>
          <div style={{ fontSize: 9.5, color: "var(--tx-2)", textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: 700, marginTop: 4 }}>
            Ready
          </div>
        </div>
      </div>
    </div>
  );
}

// so E2E tests can verify all primitives render without importing the module
// directly. Styled as a compact "Status Reference" strip.

export function DesignPrimitivesShowcase() {
  return (
    <section
      className="panel"
      style={{ marginTop: 14 }}
      data-testid="design-primitives-showcase"
    >
      <div className="ph">
        <h3>Status Indicators</h3>
        <span className="spacer" />
        <small>design primitives</small>
      </div>
      <div
        style={{
          padding: "10px 14px",
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          alignItems: "center",
        }}
      >
        <StatusPill status="approved"   data-testid="primitive-status-pill" />
        <StatusPill status="queued"     />
        <StatusPill status="planned"    />
        <StatusPill status="generated"  />
        <RouteTag   route="veo"   data-testid="primitive-route-tag" />
        <RouteTag   route="image" />
        <Stars      value={3}     data-testid="primitive-stars" />
        <Thumb      code="S1-01"  data-testid="primitive-thumb" />
        <SceneTag   id="sc1"      data-testid="primitive-scene-tag" />
      </div>
      <div style={{ padding: "0 14px 10px" }}>
        <ProgressBar value={65} data-testid="primitive-progress-bar" />
      </div>
    </section>
  );
}
