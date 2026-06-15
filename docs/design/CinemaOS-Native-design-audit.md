# CinemaOS Native — Design Audit

**Source:** `../CinemaOS Native.html` + `../cinemaos/` (10 JSX modules, 3 CSS files, store.js, seed.js)
**Target:** `project/cinemaos-native/` — Tauri 2 / React 18 / TypeScript / Vite / SQLite
**Audited:** 2026-06-15

---

## 1. Visual Layout

### Design specification

```
┌─────────────────────────────────────────── topbar (46px) ──┐
│ ● ● ●  [Project Title · Episode · Format · Dur]  [⌘K]  … Gemini Veo ⬤ 82%  [Chat] │
├─────────────┬───────────────────────────────┬──────────────┤
│ sidebar     │  main content (module)        │  ChatDock    │
│  232px      │  1fr                          │  384px       │
│             │                               │  (toggle)    │
└─────────────┴───────────────────────────────┴──────────────┘
```

CSS grid: `grid-template-columns: 232px 1fr` (closed) / `232px 1fr 384px` (chat open).
Topbar `grid-column: 1 / -1`. Topbar height `--topbar-h: 46px`. Total: 3 columns × 2 rows.

Traffic lights (`.traffic`) positioned at left of topbar as `.r .y .g` circles (12 px).
`-webkit-app-region: drag` on topbar; interactive elements override with `no-drag`.

### Current implementation

`App.tsx` renders the identical grid structure with `NativeWorkspaceShell` wrapping the entire
tree to add floating diagnostic panels on top. The shell CSS (`styles.css`, already imported)
defines the same grid, sidebar width, topbar height, and chat dock. No structural divergence.

**Status: MATCH** — layout grid is identical to design.

---

## 2. Shell / Navigation

### Design specification

**5 groups, 20 nav items** (`shell.jsx` `NAV_GROUPS`):

| Group | Items |
|---|---|
| Production | Command Center, Project Library |
| Develop | Script Studio, Scene Planner, Shot List, Character Bible, Location Bible, Prompt Studio |
| Generate | Google Integration, Generation Queue, Asset Manager, Clip Review |
| Assemble | Timeline Editor, Caption Studio, Audio Studio, Visual Look |
| Deliver | Render Engine, QA Engine, Process Note, Submission Pack |

Sidebar footer: 3-mode pill (`Manual / Google API / Auto-Pilot`) switching `state.mode`.

Topbar elements:
- Traffic lights
- `{project.title} · {episode} · {format} · {dur}s`
- `[⌘K Search & commands]`
- Integration dots: Gemini / Veo / Drive status
- Readiness gauge (`{ready}%`)
- `[Chat ⌘J]` toggle button

Command Palette (`⌘K`): unified search across all nav items + 20 slash commands. Arrow-key
navigation, Enter to execute, Escape to close.

### Current implementation

`App.tsx` defines the same 5 groups with the same keys. Current NAV adds 8 Tauri-specific
keys (`nodes`, `agents`, `health`, `audit`, `capability`, `gemini_prod`, `ai_drafts`,
`delivery`, `native`) at the top of the Production group — not in the design.

Sidebar footer mode pill is absent from the current app.

Topbar: has title, ⌘K, chat toggle. Integration status dots are rendered via a `Topbar()`
function in App.tsx but sourced from `useStore().integrationStatus` (Tauri backend) rather
than `state.integration` (localStorage).

CommandChat replaces ChatDock. It routes slash commands to `actions.*` rather than the
prototype `Actions.*` global dispatch.

**Status: MOSTLY MATCH** — structure correct; mode pill missing; 8 extra nav items not in
design; integration dot data source is different (Tauri vs prototype).

---

## 3. Panels (Modules)

### Fully implemented (not placeholder)

| Module key | Component file | Fidelity |
|---|---|---|
| `command` | `CommandCenter.tsx` | High — mirrors Command Center with pipeline, KPIs, readiness ring |
| `timeline` | `CoreModules.tsx::TimelineModule` | Partial — shows track rows from SQLite, no drag/zoom/playback |
| `captions` | `CoreModules.tsx::CaptionModule` | Thin — lists captions, no burn-in preview, no preset switcher |
| `render` | `CoreModules.tsx::RenderModule` | Partial — shows FFmpeg strategy, preset picker, render jobs |
| `qa` | `CoreModules.tsx::QaModule` | Partial — runs QA checks against Tauri backend |

### Placeholder stubs (15 modules)

`ProjectLibrary`, `ScriptStudio`, `ScenePlanner`, `ShotList`, `CharacterBible`,
`LocationBible`, `PromptStudio`, `GoogleIntegration`, `GenerationQueue`, `AssetManager`,
`ClipReview`, `AudioStudio`, `VisualLook`, `ProcessNote`, `SubmissionPack`.

Each renders only `<h1>Label</h1>` with no UI.

### Tauri-only panels (not in design)

`NodeGraph`, `AgentPanel`, `SelfHealPanel`, `AuditPanel`, `DeliveryPanel`,
`NativeReadinessPanel`, `CapabilityCenter`, `GeminiProductionPanel`, `AIDraftsPanel`.
These are Phase A–Y additions. Keep them; they live alongside the design modules.

### Operator overlay panels (NativeWorkspaceShell)

`DiagnosticsPanel` and `NativeBridgePanel` float over the main shell. Keep. Not in design.

---

## 4. Typography

### Design tokens (`styles.css`)

```css
--font: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", system-ui, sans-serif;
--mono: ui-monospace, "SF Mono", "JetBrains Mono", "Menlo", monospace;
font-size: 13px base; line-height: 1.45; letter-spacing: 0.01em;
-webkit-font-smoothing: antialiased;
```

Module headers (`h1`): `font-size: 22px; font-weight: 740; letter-spacing: -0.02em`
Sub-labels: `font-size: 12px; color: var(--tx-2)`
Mono values: `font-family: var(--mono); font-variant-numeric: tabular-nums`

### Current status

`styles.css` is already imported in the Tauri app (`index.html` → Vite entry). The same
CSS file serves both prototype and production. No typography changes required.

---

## 5. Colors / Design Tokens

All tokens defined in `styles.css :root`:

| Token | Value | Semantic |
|---|---|---|
| `--bg-0` | `#06080e` | App void / deepest bg |
| `--bg-1` | `#0a0d16` | Primary panel |
| `--bg-2` | `#0f131f` | Raised panel |
| `--bg-3` | `#151a29` | Hover / input bg |
| `--bg-4` | `#1b2233` | Active row |
| `--ac` | `#3dd6f5` | Electric cyan accent |
| `--ac-soft` | `rgba(61,214,245,0.12)` | Accent fill |
| `--ac-glow` | `rgba(61,214,245,0.30)` | Glow/shadow |
| `--tx-0` | `#eef2fb` | Primary text |
| `--tx-1` | `#b7c0d6` | Secondary text |
| `--tx-2` | `#7f8aa6` | Muted label |
| `--tx-3` | `#555f78` | Placeholder / dim |
| `--good` | `#39e08b` | Success green |
| `--warn` | `#ffb23d` | Warning amber |
| `--danger` | `#ff5c6b` | Error red |
| `--violet` | `#9a8bff` | Music / overlay track |
| `--line` | `rgba(150,170,210,0.10)` | Default border |
| `--line-2` | `rgba(150,170,210,0.16)` | Stronger border |

Radii: `--r-s:6px --r-m:9px --r-l:13px --r-xl:18px`
Shadows: `--sh-1` through `--sh-3` + `--sh-glow`

**Status: MATCH** — the same `styles.css` is already in use. No token changes needed.

---

## 6. Component Vocabulary

Common JSX primitives in prototype (must be replicated in TypeScript):

| Prototype | TypeScript equivalent |
|---|---|
| `cx(a, b, cond && c)` | `clsx()` already in project |
| `useStore()` (vanilla subscribe) | `useStore()` (Zustand) |
| `Store.update(d => {...})` | Zustand `set()` / `actions.*` |
| `Actions.D.shotById(id)` | `useStore().shots.find(...)` |
| `Icon name="..."` | Lucide icon component (already in use) |
| `StatusPill status="..."` | Port from prototype util.jsx |
| `RouteTag route="..."` | Port from prototype util.jsx |
| `Stars value onChange` | Port from prototype util.jsx |
| `Thumb` (video thumbnail placeholder) | Port or approximate |
| `Ring` (SVG progress ring) | Already in CommandCenter.tsx |
| `.modwrap .modhead .modpad .scroll` | CSS already present |
| `.panel .panel-2 .ph` | CSS already present |
| `.split .two-col .cc-grid` | CSS already present |
| `.tbl th td` | CSS already present |

Key utility components to extract into `src/components/ui/Primitives.tsx`:
`StatusPill`, `RouteTag`, `Stars`, `SceneTag`, `Bar` (progress), `Thumb`

---

## 7. Movie Creation Flow

### Design flow (`mod-command.jsx` → ChatDock slash commands)

```
/create-project
  → scaffold project in Library
  → sets project.title, format, targetMin/Max, deadline
/adapt-script
  → calls Actions.adaptScript() → 7 scenes with beats
/build-shotlist
  → Actions.generateShotlist() → 23 shots with prompts
/create-character-bible
  → Actions.createCharacterBible() → 3 profiles
/create-location-bible
  → Actions.createLocationBible() → 4 locations
/generate-prompts  [expensive, API]
  → Gemini-generated image + Veo prompts per shot
```

Each command has: `slash`, `route`, `desc`, `inputs`, `out`, `mod` (nav target), `credits`,
`expensive` (API flag), `gem` (Gemini flag), and a `run()` function.

### Current implementation

`CommandChat.tsx` handles slash commands routed to `actions.*`. The 20+ slash commands from
the prototype's `COMMANDS` array must be ported to the TypeScript `COMMANDS` array in
`CommandChat.tsx`. Currently it has a subset.

`actions.adaptScript()`, `actions.generateShotlist()` etc. must route to Tauri commands
that write to SQLite (already covered by existing Rust commands for projects/shots).

**Constraint (security invariant):** `/generate-prompts`, `/queue-veo`, `/queue-images`
must check the capability gate before invoking any paid API. Do not call generation APIs
automatically.

---

## 8. Timeline / Editor Flow

### Design (`mod-timeline.jsx`)

6 tracks: `video, voice, music, sfx, captions, overlay`
- `TRACK_HEAD_W: 116px` fixed left label column
- Clips rendered as absolutely positioned divs: `left = clip.start * zoom`, `width = dur * zoom`
- Drag modes: `move`, `trim-l`, `trim-r` via `pointermove`/`pointerup`
- Playback: `requestAnimationFrame` loop, updates `playhead` state
- `zoom` from store (pixels per second, default 20)
- Ruler with tick marks every 5 seconds
- Inspector panel on clip select (trim in/out, volume, fade, transitions)

### Current implementation

`CoreModules.tsx::TimelineModule` shows track rows with clips from SQLite, computes total
duration, renders a ruler. No drag, no `requestAnimationFrame` playback, no inspector.
Clip positions calculated from `item.start * scale` (scale=20) matching the design.

**Delta:** Port drag/resize/playback from `mod-timeline.jsx` → `TimelineModule.tsx`.
Playhead and selection state stay local (React `useState`). Trim edits persist via
`actions.updateTimelineItem(id, patch)` → Tauri command → SQLite.

---

## 9. Asset / Render / Export Flow

### Design render engine (`mod-render-qa.jsx`)

5 presets: Draft Preview (CRF 26), Final Submission (H.264 CRF 18), Archive Master
(ProRes), Audio-only mix (WAV −16 LUFS), Captions SRT.

`ffmpegStrategy()` generates multi-step FFmpeg command display per preset:
1. Normalize + scale/pad each clip to 1080×1920
2. Concat in scene order
3. Burn captions + composite watermark + title fade
4. Mux mixed audio + encode (H.264 or ProRes)
5. `ffprobe` metadata report

Render jobs tracked in `state.renders[]` with status: `idle → rendering → done/error`.
Progress bar and log tail shown in real time.

### Design QA engine (`mod-render-qa.jsx::ModQA`)

13 QA checks computed in `runQA()`:
final video, resolution 1080×1920, aspect 9:16, duration in range, all shots approved,
captions present + readable, audio present, watermark present, no HeyGen avatars,
no real logos, process note exists, Google Drive link exists.

Score = `(passed / 13) * 100`. Gate: score ≥ 90 to proceed to deliver.

### Current implementation

`RenderModule` shows FFmpeg strategy (thin, reads preset, generates display). No actual
FFmpeg invocation in prototype either — it is display-only. The Tauri backend has
`start_render` Rust command that logs to SQLite.

`QaModule` reads QA checks from `useStore().qaReport` populated by `actions.runQA()` →
Tauri command. Functional.

**Delta:** Minimal — deepen `RenderModule` preset switching + job progress tracking.

---

## 10. What the Current App Already Has

| Feature | Status |
|---|---|
| App shell grid (topbar + sidebar + main + chat) | ✓ Implemented |
| Design tokens (styles.css) | ✓ Already imported |
| Component CSS (components.css, modules.css) | ✓ Already imported |
| Command Center module | ✓ Implemented (high fidelity) |
| Timeline module (track display, ruler) | ✓ Partial |
| Caption module (list view) | ✓ Partial |
| Render module (preset picker, FFmpeg display) | ✓ Partial |
| QA module (13 checks, score) | ✓ Partial |
| ChatDock / CommandChat + slash commands | ✓ Implemented |
| ⌘K Command Palette | ✓ Implemented (Phase Y) |
| Store (Zustand + SQLite-backed) | ✓ Implemented |
| Seed data (Last Fare Ep1) | ✓ In seed.js + SQLite migration |
| Icon system (Lucide) | ✓ |
| clsx for class merging | ✓ |
| Tauri-native panels (Phases A–Y) | ✓ 9 extra panels |
| Diagnostics + Native Bridge overlay | ✓ NativeWorkspaceShell |
| Readiness % ring | ✓ In CommandCenter |
| `⌘K` unified palette | ✓ Phase Y |

---

## 11. What Is Missing

| Feature | Gap |
|---|---|
| **15 placeholder modules** | No UI at all (header text only) |
| Shot List Studio | No table, no inspector, no filters, no status badges |
| Generation Queue | No job list, no progress bars, no manual import |
| Clip Review | No clip cards, no star rating, no approve/reject |
| Asset Manager | No grid, no clip thumbnails, no metadata |
| Script Studio | No scene cards, no beat color bands, no version switcher |
| Scene Planner | No scene grid, no beat timeline, no status panel |
| Character Bible | No character cards, no continuity rules |
| Location Bible | No location cards, no reference imagery |
| Prompt Studio | No prompt editor, no negative prompt, no per-shot list |
| Google Integration | No key input, no model availability table, no fallback toggle |
| Audio Studio | No waveform, no level sliders, no ducking control |
| Visual Look | No LUT picker, no watermark position, no grade panel |
| Process Note | No markdown editor, no timeline/credits block |
| Submission Pack | No Drive uploader, no checklist, no manifest |
| Sidebar mode pill | Manual / Google API / Auto-Pilot missing |
| Timeline drag/resize | Clip move and trim not implemented |
| Timeline playback | requestAnimationFrame play loop missing |
| Timeline zoom control | Slider + zoom buttons absent |
| Caption burn-in preview | Video frame preview + preset switcher missing |
| Shared primitive components | StatusPill, RouteTag, Stars, Thumb not in TypeScript |

---

## 12. Conflicts with Current Architecture

| Area | Conflict | Resolution |
|---|---|---|
| **Data source** | Prototype reads `state.*` from localStorage. Tauri app reads from Zustand (backed by SQLite via Rust). | Port modules to use `useStore()` + `actions.*`. Same visual output, different source. |
| **State mutations** | Prototype: `Store.update(d => { d.shots... })`. Tauri: `actions.editShot(id, patch)` → Tauri command → SQLite write → Zustand update. | All user edits must go through `actions.*` to persist correctly. |
| **Generation buttons** | Prototype shows "Run queue" / "Queue Veo" buttons that call `Actions.runQueue()`. | These buttons must check `useStore().capabilities.veoEnabled` (Phase N gate) before dispatching. Do not auto-run. Show capability-gate warning when disabled. |
| **Google API key** | Prototype's Integration module renders a cleartext `<input type="password">` backed by `state.integration.geminiKey`. | Tauri app stores keys in OS Keychain (Phase L). The UI input must call `actions.saveApiKey()` which routes to the Tauri keychain command, never storing the value in Zustand state. |
| **Module registration** | Prototype uses `window.registerModule(key, comp)`. Tauri app uses `MODULES` record in `components/index.ts`. | Keep the TypeScript registry. No global registration. |
| **CSS class names** | Both use the same class names (`.modwrap`, `.modhead`, etc.) from `styles.css`. | No conflict — shared CSS file already in use. |
| **Slash command routing** | Prototype routes via `window.__runChat(slash)`. Tauri app routes via `CommandChat` → `actions.*`. | Port the `COMMANDS` array to `CommandChat.tsx`, mapping each `slash` to the corresponding `actions.*` call. |
| **Extra nav items** | Tauri app adds 8 Tauri-specific nav items not in the design. | Keep them in the NAV array. Add to a new group "Operator" or keep in Production, after the design's items. |
| **NativeWorkspaceShell overlay** | Floating diagnostic panels sit on top of the shell. | Keep. They do not conflict with module area since they use fixed positioning. |
| **Expensive actions** | Prototype labels commands as `expensive: true, gem: true`. | Tauri app must show a confirm dialog (Phase L guard) and check credit balance before dispatching any API call. |

---

## 13. Exact Implementation Plan

### Phase AA-1 — Shared primitive components

**File:** `src/components/ui/Primitives.tsx`

Port from `util.jsx`:
- `StatusPill({ status })` — colored badge: planned/queued/generated/approved/rejected
- `RouteTag({ route })` — Veo/image pill
- `Stars({ value, onChange })` — 5-star rating
- `Thumb({ code, status, route })` — 9:16 video thumbnail placeholder with grain overlay
- `SceneTag({ id })` — scene number badge from store

Also extract `Icon` wrapper to `src/components/ui/Icon.tsx` if not already typed
(Lucide already in use; wrap to accept the same `name` string map from the prototype).

### Phase AA-2 — ShotList Studio

**File:** `src/components/ShotList.tsx`
Port `mod-shots.jsx::ModShots` → `ShotList`:
- Filterable table (by scene, by status)
- Inspector sidebar (framing, camera, lighting, dialogue, prompt, rating, regenerate count)
- Stats row: counts per status (planned/queued/generated/approved)
- Approve / reject / queue buttons routed to `actions.approveShot`, `actions.editShot`, `actions.queueShot`
- `/queue-veo` palette command triggers queue for all planned shots (capability gate enforced)

### Phase AA-3 — Generation Queue

**File:** `src/components/GenerationQueue.tsx`
Port `mod-generate.jsx::ModQueue`:
- 4 KPI cards (Queued/Running/Done/Failed)
- Job list: code + route + status + progress bar + credits
- Manual import button → `actions.importClip()`
- "Run queue" button → check capability gate → `actions.runQueue()`
- Veo-limited warning banner when `integrationStatus.veoStatus === "limited"`

### Phase AA-4 — Clip Review + Asset Manager

**File:** `src/components/ClipReview.tsx`  
Port `mod-generate.jsx::ModReview` and `ModAssets`:
- Grid of 9:16 Thumb cards; star rating; approve/reject buttons
- Asset Manager: same grid but browseable, filterable
- Approve → `actions.approveShot()` → persists clipId + status

### Phase AA-5 — Script Studio + Scene Planner

**File:** `src/components/DevelopModules.tsx`
Port `mod-develop.jsx::ModScript` and `ModScenes`:
- Script: scene cards with beat color bands, runtime compression slider, dialogue previews
- Scene Planner: scene list with status, purpose, duration, beat tags

### Phase AA-6 — Character Bible + Location Bible

**File:** `src/components/BibleModules.tsx`
Port `mod-develop.jsx::ModCharacters` and `ModLocations`:
- Character cards: face/hair/build/wardrobe/arc/rules with approved status
- Location cards: lighting/weather/props/ambience/continuity rules

### Phase AA-7 — Prompt Studio

**File:** `src/components/PromptStudio.tsx`
Port `mod-develop.jsx::ModPrompts`:
- Per-shot prompt editor with negative prompt block
- "Regenerate all prompts" button → capability gate → `actions.generatePrompts()`
- Copyable prompt text per shot

### Phase AA-8 — Google Integration Center

**File:** `src/components/GoogleIntegration.tsx`
Port `mod-deliver.jsx::ModIntegration`:
- Gemini key input → `actions.saveApiKey()` (OS Keychain; never store in state)
- Model availability table (Gemini Flash, Gemini Pro, Veo, Imagen)
- Manual fallback mode toggle
- Test connection button → `actions.testApi()`

### Phase AA-9 — Audio Studio + Visual Look

**File:** `src/components/MediaModules.tsx`
Port `mod-captions-av.jsx::ModAudio` and `mod-develop.jsx::ModVisual`:
- Audio: VO/music/SFX track volume sliders, ducking toggle, LUFS meter
- Visual Look: LUT picker, watermark position, grade presets

### Phase AA-10 — Process Note + Submission Pack

**File:** `src/components/DeliverModules.tsx`
Port `mod-deliver.jsx::ModProcess` and `ModSubmission`:
- Process Note: Gemini-generated markdown editor, credits/titles block, export
- Submission Pack: Drive upload status, checklist, manifest download

### Phase AA-11 — Timeline deepening

Extend `CoreModules.tsx::TimelineModule`:
- Add drag handlers (`pointermove`/`pointerup`) for move + trim-l + trim-r
- Add `requestAnimationFrame` playback loop updating local `playhead` state
- Add zoom slider (pixels per second: 10–60)
- Clip select → inspector panel (trim, volume, fade, transition)
- All mutations via `actions.updateTimelineItem(id, patch)` → SQLite

### Phase AA-12 — Caption Studio deepening

Extend `CoreModules.tsx::CaptionModule`:
- Burn-in preview (9:16 frame with caption overlay at preset position)
- Preset switcher (Bold 64px / Standard 48px / Lower Third 48px)
- "Export SRT" → copy to clipboard
- "Burn in" button → flags timeline for burn-in at render

### Phase AA-13 — Sidebar mode pill

Add mode pill to sidebar footer in `App.tsx` sidebar:
- 3 modes: Manual / Google API / Auto-Pilot
- Reads `useStore().mode`, writes via `actions.setMode()`

### Phase AA-14 — ChatDock slash command completeness

Extend `src/components/CommandChat.tsx` `COMMANDS` array to cover all 20+ prototype slash
commands, each routing to the correct `actions.*` function.

### Phase AA-15 — E2E test suite

**File:** `tests/e2e/phase-aa.spec.ts` — tests 399–438 (40 tests):
- All 15 module stubs now render real UI (not just `<h1>`)
- Shot list table visible, filterable
- Generation queue job list renders
- Clip review grid renders
- All modules testid-covered
- Primitive components render correctly
- Sidebar mode pill visible and clickable
- No runtime errors across all modules

---

## 14. Exact Test Plan

### Unit-level (per module)

| Test # | Module | Assertion |
|---|---|---|
| 399 | ShotList | `[data-testid="shot-list-table"]` is visible |
| 400 | ShotList | Filter by scene renders subset of rows |
| 401 | ShotList | Filter by status renders subset of rows |
| 402 | ShotList | Click row opens inspector sidebar |
| 403 | ShotList | Star rating widget renders with correct value |
| 404 | GenerationQueue | `[data-testid="gen-queue-panel"]` visible |
| 405 | GenerationQueue | KPI cards Queued/Running/Done/Failed present |
| 406 | GenerationQueue | Job list items render with status badges |
| 407 | GenerationQueue | Run queue button disabled when 0 queued |
| 408 | ClipReview | Clip card grid renders |
| 409 | ClipReview | Approve button invokes action (mock) |
| 410 | AssetManager | Asset grid visible |
| 411 | ScriptStudio | Scene cards render with beat color |
| 412 | ScriptStudio | Runtime total displays in sub-header |
| 413 | ScenePlanner | Scene list visible with beat tags |
| 414 | CharacterBible | Character cards render |
| 415 | CharacterBible | Approved badge visible on approved characters |
| 416 | LocationBible | Location cards render |
| 417 | PromptStudio | Per-shot prompt text visible |
| 418 | PromptStudio | Negative prompt block visible |
| 419 | GoogleIntegration | API key input renders (masked) |
| 420 | GoogleIntegration | Model availability rows render |
| 421 | GoogleIntegration | Test connection button visible |
| 422 | AudioStudio | Volume sliders visible |
| 423 | VisualLook | LUT picker / preset selector visible |
| 424 | ProcessNote | Process text area or rendered markdown visible |
| 425 | SubmissionPack | Checklist items visible |
| 426 | Timeline | Drag handle elements present on clips |
| 427 | Timeline | Zoom slider renders |
| 428 | Timeline | Playhead element present in ruler |
| 429 | Captions | Burn-in preview frame visible |
| 430 | Captions | Preset switcher renders 3 options |
| 431 | Sidebar | Mode pill visible with 3 buttons |
| 432 | Sidebar | Mode pill click updates active mode |
| 433 | Primitives | StatusPill renders for each status value |
| 434 | Primitives | RouteTag renders for veo and image |
| 435 | Primitives | Stars renders 5 star elements |
| 436 | Chat | All 20 slash commands present in COMMANDS array |
| 437 | Chat | Expensive commands show confirm / capability gate |
| 438 | Integration | No module produces a JS runtime error on mount |

### Cross-module invariants

- `/queue-veo` via chat → capability gate checked before dispatch
- `/render-final` → confirm dialog required (Phase L guard)
- API key input → writes to OS Keychain via `actions.saveApiKey()`, not to Zustand state
- Auto-Pilot mode pill → does not trigger generation automatically (Phase O invariant)
- All modules: no hardcoded paths, no API keys in JSX, no auto-commit

### Regression

- 398 existing tests (phases A–Y) remain passing
- `package-check.sh` at 156+ checks
- `tsc --noEmit` clean
- 0 Rust warnings
