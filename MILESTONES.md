# CinemaOS Native — Milestones (native build-out)

The HTML prototype proves the full UX. These phases turn the scaffold in this
folder into a shipping macOS app. Each phase is independently demoable and ends
with a concrete acceptance check.

---

## Phase 1 — Tauri scaffold  ◻
**Goal:** the app launches as a native window running the React frontend.
- `npm install`; install Rust toolchain + `tauri-cli`.
- Add `bin/ffmpeg`, `bin/ffprobe` sidecars; `icons/icon.icns`; `entitlements.plist`.
- `cargo build` the stubs in `src-tauri/`; `npm run tauri:dev` opens the window.
- Wire `configureInvoke` to real Tauri IPC (already branched in `main.tsx`).
**Done when:** the window opens, sidebar navigates, no panics, mock data renders.

## Phase 2 — SQLite persistence  ◻
**Goal:** real data lives in `~/CinemaOS/cinemaos.db`.
- Run `migrations/0001_init.sql` on launch (wired in `db::open_and_migrate`).
- Implement read commands for each store slice (project/scenes/shots/assets/
  timeline/captions/renders/logs/quota) and the write paths in `commands::project`.
- Replace `mockBackend` automatically in native (already branched).
- Seed Last Fare via a one-time `seed.sql` so the demo persists.
**Done when:** edits to shots/timeline/captions survive an app restart.

## Phase 3 — FFmpeg render commands  ◻
**Goal:** the app produces a real MP4 locally.
- Implement `render::jobs::run`: spawn each argv from `build_command_chain`
  through `tauri-plugin-shell` sidecar, parse `-progress pipe:1`.
- Emit `render://progress` events; the Render Engine UI subscribes via `lib/render`.
- Persist status + `ffprobe` JSON to `render_jobs`.
**Done when:** Draft + Final presets output playable 1080×1920 H.264 files with
captions burned in, watermark composited, and audio muxed.

## Phase 4 — Gemini API connector  ◻
**Goal:** planning/prompts/QA/chat run on the real Gemini API with one key.
- Keychain store/read for the key (`commands::creds`).
- Implement `gemini::list_models`, `generate_text`; wire `script.adapt`,
  `prompts.generate`, `qa.run`, and chat NL resolution (function-calling schema).
- Quota events recorded per call in `quota_events`.
**Done when:** entering a key lights up Gemini routes and `/adapt-script` returns
a real scene plan.

## Phase 5 — Google Drive OAuth + upload  ◻
**Goal:** built-in Drive auth, separate from the Gemini key.
- Register `cinemaos://oauth` deep link; implement PKCE in `google::drive`.
- Token exchange + refresh; store refresh token in keychain.
- Resumable upload + `set_anyone_link`; persist to `delivery_packs`.
**Done when:** "Authorize Google Drive" completes in-browser and the final MP4 +
pack upload, returning a shareable link.

## Phase 6 — Veo / image route connector  ◻
**Goal:** generation happens in-app when routes are available.
- Implement `gemini::generate_image` and `generate_video` (incl. image-to-video),
  with long-running operation polling for Veo + media download into the library.
- Route detection (`google::router::detect`) drives available/limited/unavailable.
- On unavailable → `RouteUnavailable` → UI manual-import fallback (already wired).
**Done when:** `/queue-veo` → `/run-queue` produces clips when available, and
cleanly falls back to manual import when not.

## Phase 7 — Production QA & packaging  ◻
**Goal:** ship a signed app and a complete submission flow.
- Full `qa_run` computation + persisted runs; auto-fix dispatch.
- Process-note generation; submission-pack assembly with prompt log + shot CSV.
- Code-sign + notarize; `.dmg` + auto-updater feed.
**Done when:** a notarized build runs the whole loop: script → render → QA → Drive
→ submission pack, with QA at 100% on the demo project.

---

### Cross-cutting (every phase)
- **Honest limits:** surface Google quota/credits, content-policy, disk, RAM,
  render time, source quality — never hide a real external limit.
- **Confirm gates:** any credit-spending command previews cost and waits for confirm.
- **No external editors:** all editing/captioning/mixing/rendering stays local (FFmpeg).
- **One credential:** only the Gemini key is entered by hand; Drive is OAuth.
