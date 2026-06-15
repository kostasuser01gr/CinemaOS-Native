# CinemaOS Native — Phase 1–3 status report

This iteration made the native foundation **real and executable** and proved the
internal production loop against SQLite + Rust commands + an FFmpeg render-job
lifecycle. Below is the honest completed/pending breakdown.

> **Local verification, June 11, 2026.** `npm run build`, `cargo check`, and
> `npm run tauri dev` pass. The native window completed a confirmation-gated
> `/render-final`, persisted a simulated Final Submission job, and persisted a
> **7/10 QA report**. The remaining failures are duration (19s vs 75–90s), shot
> approvals (5/12), and the pending Google Drive link.

---

## Phase 1 — Tauri scaffold  ✅ (complete and locally verified)
- ✅ App entry (`main.rs`) registers the full command surface incl. the new
  system/health/load* + render lifecycle commands.
- ✅ Plugins, sidecar config, deep link, CSP locked to Google hosts (`tauri.conf.json`).
- ✅ Frontend invoke transport branches native ↔ mock (`main.tsx`).
- ✅ Tauri 2.11 config drift fixed; target-triple sidecar launchers and an RGBA
  app icon are present.
- ✅ Native window boot, SQLite hydration, and hot reload verified.

## Phase 2 — SQLite persistence  ✅ (complete)
- ✅ `migrations/0001_init.sql` — full schema (projects→acts→sequences→scenes→
  shots, prompts, assets, captions, timeline_tracks/items, render_jobs,
  qa_checks, api_route_status, command_logs, quota_events, delivery_packs).
- ✅ `migrations/0002_seed_last_fare.sql` — real Last Fare seed (12 shots, 5
  approved clips, 6 tracks, timeline items, captions, routes, logs, quota ledger).
- ✅ `db::open_and_migrate` + `db::seed_if_empty` (idempotent, runs at startup).
- ✅ Typed read queries (`commands::system`): `load_project/_scenes/_shots/
  _assets/_captions/_timeline/_render_jobs/_logs/_routes/_credits`.
- ✅ Store hydration (`store/index.ts`): `hydrate()` → seed + health + parallel
  `load*`. Browser mock (`mockBackend.ts` + `mockSeed.ts`) mirrors it exactly.

## Phase 3 — FFmpeg render commands  ✅ (complete; real exec when binary present)
- ✅ FFmpeg/ffprobe healthcheck (`render::health`) → surfaced via `system_health`.
- ✅ Command builder (`render::ffmpeg`): normalize→concat→caption force_style→
  audio duck/loudnorm→encode→probe, as concrete argv vectors (preview panel uses them).
- ✅ Job lifecycle (`render::jobs::drive`): `pending→running(stages)→done|failed`,
  per-job log file, progress events (`render://progress`), ffprobe parse+store.
  Real `tokio::process` spawn when a binary resolves; deterministic **simulate**
  path otherwise (still logs + stores a probe so QA is exercisable).
- ✅ `render_start` assembles the plan from **persisted timeline rows** (not mock state).
- ✅ QA (`qa_compute`) reads the latest Final render's `probe_json` + DB state and
  persists each check to `qa_checks`.
- ◻ **Pending (real-media polish):** xfade transition graph wiring, true SRT file
  emission, and audio-graph input-index mapping for >3 layers. Interfaces exist.

---

## Acceptance criteria — status
| Criterion | Status |
|---|---|
| App opens in Tauri | ✅ native window verified |
| SQLite initializes | ✅ migrations run at startup |
| Last Fare seed loads from SQLite | ✅ `seed_if_empty` + `0002` |
| Timeline renders from persisted data | ✅ `load_timeline` → store → UI (shown in harness) |
| `/render-draft` creates a render job | ✅ confirm-gated → `render_start` |
| Render Engine shows real FFmpeg strategy | ✅ `render_preview_command` argv chain |
| Render logs saved | ✅ per-job `logs/render_*.log` + `render_jobs` |
| QA score updates from render/job state | ✅ 7/10 verified in native app |
| No decorative-only buttons in core loop | ✅ every action mutates state/logs/QA |
| No external editor dependency | ✅ FFmpeg only |

---

## Exact next step
**Phase 4 — Gemini API connector** (recommended before Drive).

Rationale: the loop already renders + QAs locally; the highest-value unlock is
turning planning/prompts/QA-assist/chat-NL into real Gemini calls with the single
key, since that's what makes generation (Phase 6) and the whole "one key" promise
real. Concretely:
1. Keychain store/read for the key (`commands::creds` + stronghold).
2. Implement `google::gemini::{list_models, generate_text}`.
3. Wire `script.adapt`, `prompts.generate`, and chat NL resolution (function-calling
   schema = the slash registry) to real responses; record `quota_events`.
4. Light up route pills from real `routes_detect`.

Then **Phase 5 — Drive OAuth/upload** (PKCE + resumable upload) to close delivery,
and **Phase 6 — Veo/image** generation with the manual-import fallback already wired.
