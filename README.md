# CinemaOS Native

A standalone, native AI filmmaking operating system for macOS (Apple Silicon / MacBook Air M4).

**Product principle.** Google generates raw AI assets. CinemaOS plans, commands, edits, captions, mixes, renders, QA-checks, uploads, and packages the final video — entirely inside the app.

- The **only** manually entered credential is the **Gemini API key**.
- The **only** auth flow is **built-in Google Drive OAuth** (separate from the Gemini key).
- External usage is **Google credits/routes only** (Gemini planning/chat/QA, Gemini image generation, Veo video) **+ Google Drive**.
- Final video editing & rendering happen locally via a **bundled FFmpeg** sidecar.
- **No** CapCut / DaVinci / Premiere / external caption tools / external dashboards.

> This package implements the core native slice from the HTML prototype
> (`../CinemaOS Native.html`). The remaining provider integrations are marked
> `PLANNED:` at their native boundary.

---

## Current state

| Phase | Status | Tests |
|---|---|---|
| A — Agent System + Workflow Graph | Complete | — |
| B — Self-Heal + Health Checks | Complete | — |
| C — QA Autofix + Security + Cost Audit | Complete | — |
| D — Delivery Pack + Drive OAuth | Complete | — |
| E — Live Acceptance + Release Hardening | Complete | 54–64 |
| F — Native Packaging + First-Run Diagnostics | Complete | 65–76 |
| G — Real Native Build + Local Launch Acceptance | Complete | all 76 |
| **H — Gemini/Veo Route Discovery + Capability Gate** | **Complete** | **77–88** |

**88/88 Playwright tests passing. Native build verified: .app (27 MB) + .dmg (9.7 MB).**

## Stack

| Layer | Choice | Why |
|---|---|---|
| Shell | **Tauri 2** | React/TS frontend + Rust backend commands, small signed macOS bundle |
| Frontend | **React + TypeScript** + Zustand store | Mirrors the prototype's module UIs |
| Persistence | **SQLite** (`tauri-plugin-sql`) + local project folders | DB holds metadata + paths; binaries live on disk |
| Render | **FFmpeg / ffprobe** sidecars (`tauri-plugin-shell`) | Local trim/concat/scale/captions/mix/encode |
| AI | **Gemini API** (one key: planning, image, Veo where available) | Single key for all Gemini-compatible routes |
| Storage | **Google Drive API** via built-in **OAuth (PKCE)** | Upload requires Drive scope, not the Gemini key |
| Secrets | **macOS Keychain** (`security-framework`) | The Gemini key never touches SQLite, logs, localStorage, or frontend state |

## Folder map

```
cinemaos-native/
├─ package.json · vite.config.ts · tsconfig.json · index.html
├─ src/                         # React + TypeScript frontend
│  ├─ main.tsx · App.tsx
│  ├─ components/               # module UIs (ported from prototype)
│  ├─ store/                    # Zustand store + actions (state engine)
│  ├─ commands/                 # typed invoke() bindings → Rust commands
│  └─ lib/
│     ├─ google/                # gemini, model router, drive client (TS side)
│     ├─ render/                # ffmpeg command builder + job client
│     ├─ db/                    # query helpers + row types
│     ├─ files/                 # project folder paths + asset import
│     └─ chat/                  # command parser + slash registry + router
└─ src-tauri/                   # Rust backend
   ├─ Cargo.toml · tauri.conf.json · build.rs
   ├─ migrations/0001_init.sql  # full SQLite schema
   └─ src/
      ├─ main.rs · error.rs · state.rs
      ├─ db/                    # models + queries
      ├─ files/                 # project folder storage
      ├─ render/                # ffmpeg builder + render job lifecycle
      ├─ google/                # gemini, router, drive (OAuth + upload)
      ├─ chat/                  # command registry + router
      └─ commands/              # #[tauri::command] handlers by domain
```

## Run (once Rust toolchain + Node are installed)

```bash
npm install
npm run tauri:dev      # dev with hot reload
npm run tauri:build    # signed .dmg for aarch64-apple-darwin
```

> No Rust/Node toolchain handy? Open **`Native Foundation Harness.html`** directly
> in a browser — it runs the exact vertical slice (seed → timeline → render job
> lifecycle → ffprobe → QA) using the same backend contracts the native app uses,
> so you can see the loop without building.

## Vertical slice (this iteration)

The production loop is wired and demonstrable:

```
AI Command Chat → SQLite project data → Timeline items → FFmpeg render job
  → render logs → ffprobe metadata → QA update
```

- **SQLite-first.** `migrations/0001_init.sql` (schema) + `migrations/0002_seed_last_fare.sql`
  (demo) run on launch via `db::open_and_migrate` + `db::seed_if_empty`.
- **Hydration.** The Zustand store calls `load_project/_shots/_timeline/_assets/
  _captions/_render_jobs/_logs/_routes` (Rust `commands::system`).
- **Render lifecycle.** `render_start` assembles a `RenderPlan` from persisted
  timeline rows, resolves the FFmpeg/ffprobe binary (bundled sidecar → PATH),
  and drives a job `pending → running(stages) → done|failed` — spawning the real
  binary when present, else a **simulate** path that still walks the stages,
  writes a per-job log, and stores a synthetic ffprobe report. (`render::jobs`)
- **QA from metadata.** `qa_compute` reads the latest Final render's
  `probe_json` (resolution + duration) plus DB state (approved shots, captions,
  audio, watermark, Drive link) and persists each check.
- **Chat = UI.** `chat_resolve`/`chat_execute` dispatch the wired slash commands
  to the same logic the UI calls; credit/job actions are confirm-gated; Google
  routes degrade to manual import.

### Health & honesty
`system_health` reports DB connected, seed status, and FFmpeg/ffprobe detection
("detected" vs "sidecar/simulate"). Google routes show available/limited/
unavailable; limited/unavailable always offer manual import as a first-class path.

## Implementation status

Verified locally on June 12, 2026:

- `npm run build` and `cargo check` pass.
- `npm run tauri dev` opens the native window and hydrates Last Fare from SQLite.
- The database seed contains 12 shots and 3 captions. `npm run seed:media`
  creates and links 12 deterministic vertical H.264/AAC clips.
- `/render-final` records an explicit `real_render`, `simulated_render`,
  `missing_media`, or `ffmpeg_unavailable` mode.
- The real-media acceptance render is 1080x1920 H.264/AAC, 80.04 seconds, with
  timed caption overlays, watermark, and a black end card. Native QA persists
  12/13 (92%); Drive delivery is the only remaining readiness failure.

Phase 4 adds the native Gemini text/structured-JSON connector, Keychain-backed
save/rotate/delete/test commands, persisted route detection, and confirmed
production actions for script adaptation, prompts, bibles, and AI QA. Image,
Veo, and Drive remain manual/planned boundaries.

Add or rotate a key in **Command Center → Gemini Credential**. The frontend only
receives `key_exists`, `status`, `last_tested`, and `available_models`; it never
receives a masked or raw key. See `PHASE-4-GEMINI.md` for security and diagnostics.

See `PHASE-4C-LIVE-GEMINI.md` for the optional confirmed live smoke workflow and
`PHASE-4D-REAL-RENDER.md` for target-duration real-media acceptance.

See `MILESTONES.md` for the Phase 1–7 plan and `../CinemaOS — Architecture Spec.html` for the design rationale.
