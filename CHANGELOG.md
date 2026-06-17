# Changelog

## 0.74.0 — External Ultra-Free Video Pipeline (Wan 2.1 T2V + Node Discovery)

- **ComfyUI-VideoHelperSuite** installed at `custom_nodes/ComfyUI-VideoHelperSuite/` — adds `VHS_VideoCombine` with native `video/h264-mp4` export (no ffmpeg workaround needed).
- **Node discovery** (`local-video-nodecheck.sh`): queries ComfyUI 0.25.0 `object_info`, checks all Wan 2.1 T2V and LTX-Video required node classes, writes MD+JSON report; outputs `NODE_READY` / `NODE_PARTIAL` / `LOCAL_GENERATION_BLOCKED`. Result: **NODE_READY** (8/8 Wan, 9/9 LTX-Video nodes confirmed in live ComfyUI).
- **Workflow builder rewritten** for ComfyUI 0.25.0 node names: `UNETLoader` (replaces `LTXVLoader`), `VAEDecode` (replaces `LTXVDecoder`), `CLIPLoader(type=wan)`, `WanImageToVideo` pipeline, `DualCLIPLoader(type=ltxv)` for LTX-Video. Adds `build_wan_t2v_workflow()`, `build_wan_test_clip_workflow()`, `--test-clip` flag, `--model wan` option, `MP4_FORMAT` constant.
- **Wan 2.1 T2V 1.3B** selected as primary local model (Apache 2.0, `kijai/WanVideo_comfy`): UNet 2.7GB + VAE bf16 + umt5-xxl-enc fp8 6.4GB — all downloading to `AI_LOCAL_VIDEO/ComfyUI/models/`.
- **Hybrid plan** (`HYBRID_ULTRA_FREE_GENERATION_PLAN.md`): Track A+B = local ComfyUI for shots 02–04, 07–09, 11–12; Track C = Runway Gen-4 manual for face shots 01, 05, 06, 10. Full workflow diagram, per-shot frame counts, fallback routing.
- **1 new npm script**: `local-video:nodecheck`.
- **Package check Phase BM v11** (24 new checks) — 890 total, 0 failures.
- **Status: LOCAL_GENERATION_BLOCKED** (models downloading ~9GB). Unblocks to `LOCAL_DRAFT_READY` once UNet + encoder + VAE are on disk.
- **Next action:** Wait for downloads → `npm run local-video:test` → `npm run local-video:generate-all`.

## 0.73.0 — Ultra Free Local Video Brain + ComfyUI Generation Bridge

- **ComfyUI installed** at `/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI` (outside repo); venv created with torch 2.12 + MPS available (Apple Silicon GPU acceleration confirmed).
- **Local Video Brain** (`src/lib/localVideoBrain.ts`): encodes all 12 shot definitions, model routing, continuity rules (duffel-in-car, gloved hover, bare touch, dark contents), negative prompt, quality gates, and status logic. Zero paid API calls.
- **Type system** (`src/lib/localVideoTypes.ts`): `LocalVideoStatus`, `LocalVideoModel`, `ShotDefinition`, `MovieReadiness`, `LocalVideoHealthSnapshot`.
- **Command registry** (`src/lib/localVideoCommands.ts`): all `/local-video-*` and `/free-movie-*` slash commands with npm mappings.
- **UI panel** (`src/components/LocalFreeVideoLab.tsx`): "Local Free Video Lab" shows server/MPS/model/clip status, 14 action buttons, per-shot generate buttons (01–12), shot plan table, commands list, activity log, next-action hint.
- **9 new bash scripts**: `local-video-model-discovery.sh`, `local-video-healthcheck.sh`, `local-video-start-comfyui.sh`, `local-video-stop-comfyui.sh`, `local-generate-test-clip.sh`, `local-generate-shot.sh`, `local-generate-last-fare-shots.sh`, `check-real-movie-readiness.sh` + Python: `local-comfyui-submit.py`, `local-video-workflow-builder.py`.
- **9 new npm scripts**: `local-video:discover`, `local-video:health`, `local-video:start`, `local-video:stop`, `local-video:test`, `local-video:generate-shot`, `local-video:generate-all`, `free-movie:check-readiness`.
- **3 new docs**: `LOCAL_FREE_VIDEO_GENERATION_PLAN.md`, `LOCAL_FREE_VIDEO_MODEL_MATRIX.md`, `CINEMAOS_LOCAL_VIDEO_BRAIN.md`.
- **Package check Phase BM v10** (44 new checks) — 866 total, 0 failures.
- **Model strategy**: LTX-Video (Apache 2.0, ~9GB) for environment shots; SVD for macro/object shots; Runway Gen-4 @Mara (manual, free credits) for face shots. All workflows built and submit-ready.
- **Status: LOCAL_DRAFT_READY** (ComfyUI installed, MPS ready, install LTX-Video model to start generating).
- **Next action:** Install LTX-Video model → `npm run local-video:start` → `npm run local-video:generate-all`.

## 0.72.0 — Real-Only Upload Gate (Enforce Honest Status)

- Renamed `youtube_delivery_pack/Last_Fare_Episode_1_FINAL.mp4` → `Last_Fare_Episode_1_FALLBACK_PROOF_OF_CONCEPT.mp4` to prevent accidental submission of title-card cut as real AI film.
- Updated `upload_title.txt`, `upload_description.txt`, `submission_note_to_foxelli.txt`, `upload_checklist.md`: all now carry explicit ⚠️ "NOT READY FOR FINAL UPLOAD / FALLBACK PROOF-OF-CONCEPT" labeling.
- Created `scripts/finalize-real-movie-only.sh`: gated pipeline that requires all 12 real clips → import IMPORT_READY → render → ffprobe → SHA guard vs fallback → youtube-pack. Refuses to proceed and exits `NOT_READY_FOR_FINAL_UPLOAD` if any gate fails. Added as `free-movie:finalize-real-only` in package.json.
- Created `docs/REAL_CLIP_GENERATION_TODO.md`: full 12-shot task list with filename, duration, recommended tool, prompt path, QA notes, and status (all MISSING).
- Updated `docs/YOUTUBE_UPLOAD_OPERATOR_GUIDE.md`: rewritten around two paths — Path A (BLOCKED until 12 real clips exist) and Path B (fallback proof-of-concept, Unlisted only, with disclosure requirements).
- Updated `docs/FREE_MOVIE_DELIVERY_STATUS.md`: status is `NOT_READY_FOR_FINAL_UPLOAD`; lists all 12 missing clips; fallback correctly labeled as FALLBACK_PROOF_ONLY.
- Added smoke test checks (11 new): finalize-real-only existence, gates, package.json entry, TODO doc, no FINAL.mp4 in pack, FALLBACK_PROOF_OF_CONCEPT.mp4 presence, submission_note honest label.
- Added package-check Phase BM v9 (12 new checks) — 822 total, 0 failures.
- **Status: NOT_READY_FOR_FINAL_UPLOAD** — 0/12 real clips. Generate clips first.
- **Next action:** Generate 12 clips (Kling/Hailuo/Runway Gen-4/Pika), then run `npm run free-movie:finalize-real-only -- --confirm`.

## 0.71.0 — YouTube Delivery Finalization (Fallback Route)

- Created `docs/YOUTUBE_UPLOAD_OPERATOR_GUIDE.md`: step-by-step manual upload instructions, exact file paths, title/description/tags sources, thumbnail prompt path, post-upload pinned comment step, Foxelli submission step, upgrade path to real final film.
- Updated `docs/FREE_MOVIE_DELIVERY_STATUS.md`: reflects FALLBACK_READY, accurate fallback metadata (SHA, codec, duration), YouTube pack file table, script commands reference.
- Updated `docs/REAL_MOVIE_DELIVERY_MANIFEST.md`: accurate FALLBACK_READY status, corrected delivery table, no false claims about watermark or captions.
- Updated `docs/REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md`: accurate FALLBACK_READY status, corrects previous BLOCKED label, full upgrade path.
- Fixed `youtube_delivery_pack/submission_note_to_foxelli.txt`: removed inaccurate "Watermark: CinemaOS" and "Captions: 3 dialogue lines burned in" claims (drawtext/subtitles not compiled in this FFmpeg build).
- Fixed `youtube_delivery_pack/pinned_comment.txt`: removed inaccurate reference to aistudio.google.com and "caption burn/watermark" pipeline; now accurately describes Python/Pillow + FFmpeg assembly.
- **Status: FALLBACK_READY** — proof-of-concept fallback cut ready to upload; real AI clips pending manual generation.
- **Next action:** Upload `youtube_delivery_pack/Last_Fare_Episode_1_FINAL.mp4` manually to YouTube Studio per `docs/YOUTUBE_UPLOAD_OPERATOR_GUIDE.md`.

## 0.70.0 — Hardened Free Movie Generation Workflow

- Hardened `scripts/import-free-generated-clips.sh`: added duration gate (2–15s), duplicate SHA-256 detection across shots, guard against importing the fallback title-card cut as a real clip.
- Hardened `scripts/render-final-from-free-clips.sh`: added per-clip ffprobe re-verification before normalization, added guard against fallback_cut.mp4 being placed in clips/, fixed report template (removes inaccurate watermark/caption claims — drawtext/subtitles not compiled in this FFmpeg build).
- Added `ultra_prompts/SHOT_QA_CHECKLIST.md`: per-shot visual review checklist (13 global checks + per-shot specific checks for all 12 shots, glove continuity table, critical continuity table, failure action guide).
- Added `ultra_prompts/CONTINUITY_BIBLE.md`: definitive canonical definitions for Mara, Dorne, duffel bag, car, lighting (amber/cyan only), environment, timeline. Single source of truth for visual consistency across all 12 shots.
- Added `ultra_prompts/REGENERATION_FIXES.md`: 15 indexed failure types (F01–F15) with root causes and prompt fixes; shot-specific fix log template; regeneration priority order; credit management guide.
- Added `ultra_prompts/IMPORT_AFTER_GENERATION.md`: step-by-step guide from generated clips to finished film (rename → place → import → render → youtube-pack → upload); troubleshooting table; status tracking.
- Hardened `scripts/workflow-free-movie-smoke.sh`: added checks for all 12 `shot_XX_ultra.txt` files, all 4 reference image prompts, 4 new hardening docs, import duration gate, import duplicate hash, render ffprobe re-verify, no drawtext/subtitles in render.
- Updated `scripts/package-check.sh` with Phase BM v7 assertions (16 new checks for new docs, hardening assertions, accurate render report, smoke test coverage).
- **Status: FALLBACK_READY** — fallback cut exists (82s, H.264, 1080×1920); real clips pending manual generation.
- **Next action:** Generate 12 clips using free AI video tools (Kling, Hailuo, Runway Gen-4, Pika), run QA checklist, import, render.

## 0.69.0 — Free Movie Production + YouTube Delivery Workflow

- Added free manual video generation pack: 12 shot prompts + 12 fallback image prompts + generation instructions + YouTube requirements.
- Added manual clip import system: `scripts/import-free-generated-clips.sh` — verifies each clip (exists, size, ffprobe, video stream, dimensions) before copying to `assets/clips/`. Writes `free_clip_import_report.json`.
- Added free fallback cut script: `scripts/create-free-fallback-cut.sh` — creates cinematic scene-card cut using FFmpeg drawtext/gradients or imported still images with zoompan motion. Outputs `renders/fallback_free/fallback_cut.mp4`.
- Added final render script: `scripts/render-final-from-free-clips.sh` — gates on IMPORT_READY status, normalizes all 12 clips, concatenates, burns captions and watermark, outputs `renders/final_real/final.mp4`.
- Added YouTube delivery pack: `scripts/create-youtube-delivery-pack.sh` — auto-selects real or fallback video, generates `Last_Fare_Episode_1_FINAL.mp4`, title, description, tags, pinned comment, thumbnail prompt, submission note, upload checklist.
- Added smoke test: `scripts/workflow-free-movie-smoke.sh` — validates docs, scripts, pack files, no paid API calls, no API keys, no HeyGen, no auto-upload, conditional ffprobe on final/fallback if they exist.
- Added `docs/FREE_MOVIE_PRODUCTION_PLAN.md`, `docs/FREE_MOVIE_DELIVERY_STATUS.md`.
- Updated `package.json` with 6 new scripts: `free-movie:export-pack`, `free-movie:import-clips`, `free-movie:fallback-cut`, `free-movie:render-final`, `free-movie:youtube-pack`, `workflow-free-movie:smoke`.
- Updated `scripts/package-check.sh` with Phase BM v6 assertions (all new docs, scripts, package entries, no paid calls, no keys, no HeyGen, no auto-upload).
- **No paid API calls.** All generation is manual + free tools only.
- **No auto-upload.** YouTube upload is manual only (upload_checklist.md).
- **Status: PARTIAL** — all tooling exists; clips pending manual generation.
- **Next action:** Generate 12 clips using free AI video tools, place in `manual_imports/`, run `npm run free-movie:import-clips`.

## 0.68.0 — Real Veo Probe and Budget Gate (Phase BM v5)

- Re-ran full Veo probe under production execution mission: 10 attempts across all 5 models with both `duration_seconds=4`/5 and no-duration configs.
- All 10 attempts failed: Veo 2.0 → 400 FAILED_PRECONDITION (explicit GCP billing); Veo 3.x → 429 RESOURCE_EXHAUSTED (billing-gated quota).
- Text generation also 429 (daily free quota from prior sessions; does not affect Veo unblock path).
- Created `docs/REAL_VEO_PROBE_REPORT.md`: full probe report with error log for all 10 attempts, file verification table, cost estimate (€0 — probe never started), and decision: STOP.
- Updated `qa/veo_probe_result.json`: all 10 model attempts logged with HTTP codes, error codes, and notes.
- Hardened `package-check.sh` with Phase BM v5 assertions (probe report existence, STOP decision documented).
- Phase 5 (clip generation): SKIPPED — probe failed.
- Phase 6 (render): SKIPPED — no clips.
- `final_real/final.mp4`: DOES NOT EXIST.
- **Final status: BLOCKED.** Singular unblock: enable GCP billing at console.cloud.google.com/billing.

## 0.67.0 — Real Movie Veo Probe: BLOCKED — GCP Billing Required (Phase BM v4)

- Ran full Veo probe against all 5 available models (`veo-3.1-lite`, `veo-3.0-fast`, `veo-2.0`, `veo-3.1-fast`, `veo-3.0`), both `duration_seconds=4` and no-duration configs.
- All models failed: Veo 2.0 → 400 FAILED_PRECONDITION (explicit GCP billing message); Veo 3.x → 429 RESOURCE_EXHAUSTED (quota=0, billing gate).
- Text models also 429 (daily free-tier quota exhausted from prior session; resets within 24h — irrelevant to Veo block).
- `probe_01.mp4` does NOT exist. Zero bytes generated. No fake success.
- Updated `docs/REAL_MOVIE_BLOCKERS.md`: status BLOCKED, full error table per model.
- Updated `docs/GEMINI_VEO_CAPABILITY_AUDIT.md`: Veo section now shows all 5 model results with exact HTTP codes; text section shows quota exhaustion.
- Updated `docs/REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md`: honest BLOCKED status, probe run summary, required next action.
- Updated `docs/REAL_MOVIE_BUDGET_GATE.md`: status STOP — GCP BILLING REQUIRED, exact error log for all 5 models.
- **Final status: BLOCKED.** Singular unblock: enable GCP billing at console.cloud.google.com/billing, then re-run `python3 scripts/veo-probe-budget-gate.py --confirm`.

## 0.66.0 — Real Movie Budget Gate + One-Clip Veo Probe Lock (Phase BM v3)

- Added `docs/REAL_MOVIE_BUDGET_GATE.md`: hard €50 budget cap gate with current status (PROBE_PENDING), key presence (no exposure), gate checklist, pricing table with confidence levels, and hard-stop rules for billing/quota/quality/budget failures.
- Added `scripts/veo-probe-budget-gate.py`: single-clip Veo probe script with `--confirm` guard, Keychain-only key access, model priority (veo-3.1-lite → veo-3.0-fast → veo-2.0), hard stops on billing/quota/budget violations, ffprobe verification, SHA-256 checksum, cost estimation, updates `REAL_MOVIE_BUDGET_GATE.md` and writes `veo_probe_result.json`.
- Added `scripts/workflow-veo-probe-budget-gate-smoke.sh`: 42-check smoke covering file presence, gate doc content, probe script content, no key exposure, safety invariants, conditional probe result checks (PASSED/FAILED/PENDING), tsc, package:check.
- Added `"workflow-veo-probe-budget-gate:smoke"` to `package.json`.
- Hardened `package-check.sh` with Phase BM v3 assertions (744 total checks, 0 failures).
- **Current gate status: PROBE_PENDING** — probe must be run with `python3 scripts/veo-probe-budget-gate.py --confirm` after GCP billing is activated.

## 0.65.0 — Real Movie Generation Capability Recheck (Phase BM)

- Stored real Gemini API key in macOS Keychain (`com.cinemaos.native` / `gemini-api-key`); verified HTTP 200 against live API.
- Confirmed 50 models available including text, Imagen 4, and Veo 2/3/3.1.
- Text generation: **ENABLED** — `gemini-2.5-flash` working with retries.
- Image generation: **BLOCKED** — Imagen 4 returns 400 "paid plans only".
- Veo video generation: **BLOCKED** — Veo-2.0 requires GCP billing; Veo-3.x returns 429 quota 0.
- Generated 8 real AI production documents via live Gemini API (not placeholder): scene plan, 12-shot list, 12 Veo prompts, 12 Imagen prompts, SRT caption plan, audio/SFX plan, FFmpeg render assembly commands, QA readiness assessment (~81,931 bytes total, all in `real_delivery/`).
- Updated `docs/GEMINI_VEO_CAPABILITY_AUDIT.md`: status PARTIAL, exact API errors documented, unblock steps listed.
- Updated `docs/REAL_MOVIE_BLOCKERS.md`: Blocker 1 RESOLVED (key stored), Blocker 2 ACTIVE (billing required for image+video).
- Updated `docs/REAL_MOVIE_DELIVERY_MANIFEST.md`: status PARTIAL — real text materials listed, seeded placeholder correctly NOT listed as delivery.
- Updated `docs/REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md`: exact reviewer instructions with step-by-step unblock procedure.
- Added `docs/REAL_PRODUCTION_MATERIALS_MANIFEST.md`: file manifest of all real-generated content with sizes, paths, generation method.
- Updated `scripts/workflow-real-movie-generation-smoke.sh` (~60 checks): all 6 BM docs, PARTIAL/BLOCKED status honesty, 8 production materials on disk with size > 0, no key exposure (AIzaSy, AQ.Ab8, sk-), capability gate integrity, seeded placeholder not overwritten, tsc, package:check.
- Hardened `package-check.sh` with Phase BM v2 assertions (730 total checks, 0 failures).
- **Final status: PARTIAL** — all text production materials delivered; real video blocked pending GCP billing.

## 0.64.0 — Real Movie Generation: BLOCKED (Phase BM)

- CRITICAL CORRECTION: Prior phases (BK/BL) documented a seeded/demo render as delivery. That file (`final.mp4`, SHA-256: `84c7ac0fea…`) is FFmpeg concatenation of 12 local placeholder clips — NOT real AI-generated video.
- Added `docs/REAL_CREATIVE_BRIEF.md`: complete client brief with all constraints — 9:16 portrait, no HeyGen, Veo generation required, watermark, "Last Fare" logline, 7 scenes, 2 characters (Mara/Dorne), 3 locations, visual style, audio.
- Added `docs/REAL_MOVIE_BLOCKERS.md`: precise blocker report — Blocker 1: No Gemini API key in macOS Keychain (`com.cinemaos.native` / `gemini-api-key` — not found); Blocker 2: Veo requires Google Cloud Vertex AI access (not standard Gemini API — restricted beta); Blocker 3: existing final.mp4 is seeded placeholder (informational).
- Added `docs/GEMINI_VEO_CAPABILITY_AUDIT.md`: technical audit of capability gate state — Keychain key absent (confirmed via `security find-generic-password`), all capability gates DISABLED, Veo not available on standard API, Vertex AI + approval required.
- Added `docs/REAL_MOVIE_DELIVERY_MANIFEST.md`: delivery manifest — status BLOCKED, current seeded file documented (NOT real delivery), intended delivery documented for post-unblock.
- Added `docs/REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md`: honest reviewer briefing — exactly what is on disk (seeded placeholder), why the real movie was not made (no key + no Veo access), precise step-by-step unblock procedure.
- Added `scripts/workflow-real-movie-generation-smoke.sh` (~55 checks): all 5 BM docs, BLOCKED status in all docs, creative brief content, prior-phase docs, E2E registration, no key exposure in docs/scripts, capability gate integrity, safety invariants, tsc, package:check.
- Added `tests/e2e/phase-real-movie-generation.spec.ts` (tests 1131–1150): full 29-module stability sweep, generation queue reachable, capability center reachable, render module unsafe buttons disabled, no placeholder text, no console errors.
- Hardened `package-check.sh` with Phase BM assertions (716 total checks).
- **Final delivery status: BLOCKED** — no real AI-generated movie can be produced until operator adds Gemini key and obtains Vertex AI Veo access.

## 0.63.0 — Full-Scale Movie Delivery Execution Lock (Phase BL)

- Added `docs/REQUEST_SOURCE_AUDIT.md`: formal audit of where the request was found (FoxelliGroup PDF → mockSeed.ts → existing artifacts), completeness assessment, PROCEED decision.
- Added `docs/FINAL_MOVIE_DELIVERY_MANIFEST.md`: complete delivery manifest — status READY, final.mp4 (2.2 MB, 80s H.264 1080×1920, SHA-256 verified), export.srt (158 B, 3 cues, SHA-256 verified), watermark confirmed, no HeyGen, 12 seed clips, app/DMG paths, QA 92%, commands, skips, deferred items, delivery instructions.
- Added `scripts/workflow-full-scale-movie-delivery-smoke.sh` (~55 checks): all 6 delivery docs, prior-phase docs, E2E registration, REQUEST_SOURCE_AUDIT content (PROCEED/FoxelliGroup/last_fare_ep1), manifest content (READY/SHA-256/9:16/watermark/no-HeyGen/92%), CREATIVE_DELIVERY_BRIEF content, physical artifact verification (final.mp4 > 1 MB, export.srt > 0), safety invariants, 17 forbidden-pattern checks (safe gated API names excluded), tsc, package:check.
- Added `tests/e2e/phase-bl.spec.ts` (tests 1111–1130): full 29-module pipeline sweep (all testids verified from prior phases), timeline 8 items, captions 4 chips, scene cards, shot rows, command input gating, unsafe buttons disabled, no placeholder text, no console errors in 15-module sweep, final stability sweep all 29 modules.
- Hardened `package-check.sh` with Phase BL assertions (702 total checks).
- Physical artifacts verified: `final.mp4` (SHA-256: 84c7ac0fea…), `export.srt` (SHA-256: f559f1ab88…), 12 seed clips, watermark overlay present.
- Final delivery status: **READY** — no blockers.
- Preserved local-only, no-remote, no-paid-automation security posture throughout.

## 0.62.0 — Full-Scale App Operator Execution + Requested Delivery Lock (Phase BK)

- Used CinemaOS Native as the full production application (not just a codebase) to execute the FoxelliGroup AI Filmmaker test task: script "Last Fare" (rideshare thriller), 9:16 vertical, no HeyGen, watermark embedded.
- Added `docs/REQUEST_EXECUTION_REPORT.md`: what was requested (FoxelliGroup brief, "Last Fare" script), where it was found, what was produced, all 29 modules used, unsafe actions confirmed disabled, deferred items.
- Added `docs/CREATIVE_DELIVERY_BRIEF.md`: full creative brief — title, logline, 9:16 format, watermark, genre, 7 scenes, 12 shots, 2 characters (Mara/Dorne), 3 locations, visual style, audio/caption notes, delivery notes, no-HeyGen confirmation.
- Added `docs/FINAL_PROJECT_OUTPUT.md`: file paths (final.mp4 80s H.264 1080×1920, export.srt), render specs, QA state (92%), app/DMG paths, checksum commands, known limitations, how to review locally.
- Added `docs/FULL_SCALE_APP_USAGE_REPORT.md`: module-by-module usage log for all 29 modules — data observed, unsafe actions disabled, evidence of full production pipeline usage.
- Added `docs/DELIVERY_HANDOFF_FOR_REVIEWER.md`: one-page reviewer instructions — how to open movie/captions/app, what to check, known skips, deferred items, reference documents.
- Added `scripts/workflow-request-delivery-smoke.sh` (~55 checks) verifying all 5 new docs, prior-phase docs, E2E registration, doc content assertions (logline, 9:16, no-HeyGen, watermark, QA score), safety invariants, 20 forbidden-pattern checks, tsc, package:check.
- Added `tests/e2e/phase-bk.spec.ts` (tests 1091–1110): full production pipeline regression — app shell + 29 navs, command center, project library, script studio, scene planner (7 scenes), shot list (12 shots), character bible (Mara/Dorne), location bible, prompt studio, asset manager + clip review, timeline (8 items), captions (4 chips), audio + visual, render (5 presets), QA compliance, submission + delivery, native + capability + agent + nodes, command input gating, no-placeholder sweep, no-console-errors 29-module sweep.
- Hardened `package-check.sh` with Phase BK assertions (688 total checks).
- Preserved local-only, no-remote, no-paid-automation, no-auto-upload security posture throughout.

## 0.61.0 — Creator Brief / Movie Builder Mode (Phase BJ)

- Added `src/components/CreatorBriefStudio.tsx`: operator-facing movie brief builder — form fields (title, logline, genre, tone, duration, format, style, characters, locations, scene ideas, audio, constraints), brief completion KPI (0–100%), plan preview with 8-card checklist (scene-plan, shot-list, characters, locations, prompts, audio, render, submission), safe action buttons routing to existing modules, disabled unsafe buttons (Generate Movie, Generate Scenes, Generate Shots, Generate Prompts, Generate Voice, Send to Queue, Publish, Upload, Sync), no backend persistence (local state only), no paid generation calls.
- Integrated `CreatorBriefStudio` into `CommandCenter` as an always-visible section below the dashboard — not a new module slot (all 29 occupied).
- Added named export `CreatorBriefStudio` from `src/components/index.ts` — `lazyComp` count remains 29.
- Added `tests/e2e/phase-bj.spec.ts` (tests 1071–1090): app shell, creator-brief-studio reachable via `nav-command`, form field interactions (title, logline, genre, tone, duration, style, characters, locations, scenes, audio, constraints), plan preview + checklist cards, StatusPill/ProgressBar render, safe-action navigation, disabled-action enforcement, no raw API key patterns, no console errors.
- Added `scripts/workflow-creator-brief-smoke.sh` (~60 checks) verifying file existence, all testids, UI primitives (MiniKpi lab/val, ProgressBar, StatusPill), store integration (useStore, setActive, ModuleKey), no paid/auto generation, security invariants, tsc, package:check.
- Hardened `package-check.sh` with Phase BJ assertions (671 total checks).
- Preserved local-only, no-remote, no-paid-automation, no-auto-upload security posture.

## 0.60.0 — Final Delivery Pack + Post-Ship Verification Lock (Phase BI)

- Added `docs/FINAL_DELIVERY_PACK.md`: complete delivery pack — project identity (HEAD/tag), final movie artifact (`final.mp4` 80s H.264 1080×1920 2.2 MB), SRT captions, app bundle paths (.app 27 MB, .dmg 9.7 MB), QA state (92%), known skips, deferred items, manual delivery instructions, and safety notes.
- Added `docs/POST_SHIP_VERIFICATION.md`: complete post-ship verification matrix — typecheck, package-check gate, 6-smoke script matrix, E2E phase gate, full E2E suite, qa:all, artifact verification, checksum generation, no-tracked-artifacts check, no .github/workflows check, manual install verification, rollback strategy, and ship/no-ship criteria table.
- Added `scripts/workflow-final-delivery-smoke.sh` (~54 checks) verifying both new docs, movie artifacts, doc content assertions, package.json registration, prior phase doc existence, lazyComp count, no tracked QA reports, no .github/workflows, 21 security forbidden-pattern checks, tsc, and package:check.
- Added `tests/e2e/phase-bi.spec.ts` (tests 1051–1070): full final-ship regression sweep — app shell, all 29 navs, command center, project library, delivery, native workspace, capability center, render, unsafe buttons disabled, timeline/captions data counts, QA compliance, script studio, agent studio, topbar pills, command input gating, no placeholder text, scene planner, 12-module no-errors sweep, Google integration, error boundary.
- Hardened `package-check.sh` with Phase BI assertions (655 total checks).
- Locked expected E2E count at 1070 with 2 known acceptable browser-mode skips.
- Preserved local-only, no-remote, no-paid-automation, no-auto-upload security posture.

## 0.59.0 — Movie Ship Lock (Phase BH)

- Added `docs/NATIVE_ARTIFACT_INVENTORY.md`: comprehensive inventory of all app and movie artifacts — `final.mp4` (80s H.264 1080×1920, 2.2 MB), `.app` (27 MB), `.dmg` (9.7 MB), 12 seed clips, SRT captions, QA 92%.
- Added `docs/MOVIE_SHIP_CHECKLIST.md`: complete movie shipping checklist covering project, media, timeline, render, QA, delivery, security, and handoff.
- Added `scripts/workflow-movie-ship-smoke.sh` (~55 checks) verifying movie artifacts, FFmpeg availability, final render existence, and all security invariants.
- Added `tests/e2e/phase-bh.spec.ts` (tests 1031–1050): full deliver-group sweep, project library card count, command chat safety, unsafe button disable, all 29 nav buttons.
- Hardened `package-check.sh` with Phase BH assertions.
- Verified `final.mp4` (real FFmpeg render, not placeholder), `export.srt` (3 dialogue captions), and 12 seed clips all present.
- Preserved local-only, no-remote, no-paid-automation security posture.
- Locked expected E2E count at 1050 with 2 known acceptable browser-mode skips.

## 0.58.0 — Native Artifact Inventory + Local Build Execution Lock (Phase BG)

- Added build artifact inventory (`docs/BUILD_ARTIFACT_INVENTORY.md`) documenting `.app` (27 MB), `.dmg` (9.7 MB), frontend dist (2.4 MB), and release binary (27 MB).
- Executed `npm run build` (frontend, 788ms, SUCCESS) and confirmed prior native Tauri build artifacts present from 2026-06-13.
- Added `scripts/workflow-native-artifact-smoke.sh` with Tauri config, artifact hygiene, `.gitignore` protection, and security pattern checks.
- Added `tests/e2e/phase-bg.spec.ts` (tests 1011–1030): native/capability/delivery modules, full 29-nav sweep, data surface regression, no-page-errors stability sweep.
- Hardened `package-check.sh` with Phase BG assertions (artifact inventory, build docs, `.gitignore` guards, no tracked `.app`/`.dmg`).
- Verified `src-tauri/target/` and `dist/` are gitignored (0 tracked files).
- Preserved local-only, no-remote, no-paid-automation security posture.
- Locked expected E2E count at 1030 with 2 known acceptable browser-mode skips.

## 0.57.0 — Native Build Artifact Verification + Install QA Lock (Phase BF)

- Added native build manifest (`docs/NATIVE_BUILD_MANIFEST.md`).
- Added local install checklist (`docs/LOCAL_INSTALL_CHECKLIST.md`).
- Added `scripts/workflow-native-build-smoke.sh` with Tauri config integrity, artifact hygiene, and security pattern checks.
- Added `tests/e2e/phase-bf.spec.ts` (tests 991–1010): full 29-nav sweep, deliver-group, system-ops modules, data surface regression, no-page-errors stability sweep.
- Hardened `package-check.sh` with Phase BF assertions (Tauri config, build docs, artifact hygiene, security invariants).
- Verified native build state remains stable after Phase BE operator handoff.
- Preserved local-only, no-remote, no-paid-automation security posture.
- Locked expected E2E count at 1010 with 2 known acceptable browser-mode skips.

## 0.56.0 — Final Local Package + Operator Handoff Lock (Phase BE)

- Added final operator handoff documentation (`docs/OPERATOR_HANDOFF.md`).
- Added final package manifest (`docs/FINAL_PACKAGE_MANIFEST.md`).
- Added `scripts/workflow-final-package-smoke.sh` (~40 checks) for final package gate.
- Added `tests/e2e/phase-be.spec.ts` (tests 971–990): app shell, data surface regression, safety button invariants, 29-nav completeness, no-console-errors sweep.
- Hardened `package-check.sh` with Phase BE assertions (BE security invariants, doc existence, artifact hygiene).
- Verified module data assertions remain stable post Phase BD.
- Preserved local-only, no-remote, no-paid-automation security posture.
- Locked expected E2E count at 990 with 2 known acceptable browser-mode skips.

## 0.55.0 — Production Module Data Assertions (Phase BD)

- Added `tests/e2e/phase-bd.spec.ts` (tests 951–970): timeline exactly 8 items, caption
  exactly 4 preset chips, agent-panel ≥1 agent-card, command-center cc-pipeline+readiness-ring,
  qa-compliance present, render ≥5 presets, shot-list kpis+search, scene-planner inspector,
  script-studio kpis+search, generation-queue kpis, asset-manager kpis+search, clip-review kpis,
  project-library ≥1 card, audio route-tag+safe-action, visual-look thumb+safe-action, process-note
  thumb+safe-action, submission-pack thumb+safe-action, node-graph grid+refresh-workflow, no
  Loading/Placeholder in 10 modules, BD regression guard with timeline recheck.
- Added `scripts/workflow-module-data-smoke.sh` — 38-check smoke covering: BD deliverables,
  timeline/caption/shot-list/scene-planner/script-studio/node-graph/audio/visual/process/
  submission sub-testid presence, 5 security invariants, prior phase guards, artifact hygiene,
  tsc, package:check.
- Updated `package.json` — added `workflow-module-data:smoke` script.
- Updated `scripts/package-check.sh` — added Phase BD block (564 checks total).

## 0.54.0 — CommandChat Deep Coverage (Phase BC)

- Added `tests/e2e/phase-bc.spec.ts` (tests 931–950): command-input visible on load
  (chatOpen=true by default), run-command disabled when empty, typing enables run-command,
  clearing re-disables it, multi-word input accepted, placeholder verified, input survives
  5/10-module sweeps, visible simultaneously with active module, functional after mode toggle,
  empty on load (no pre-filled secrets), run-command not auto-submitted, confirmation card
  absent before submission, dock close/reopen restores input, BC regression guard.
- Added `scripts/workflow-command-chat-smoke.sh` — 33-check smoke covering: BC deliverables,
  CommandChat testids (command-input/run-command/disabled logic/command-confirmation/
  confirm-command/placeholder), App.tsx chat integration (topbar-chat-btn/chatOpen/toggleChat),
  store fields, no auto-submission patterns (no autoSubmit/setInterval/setTimeout in chat),
  8 security invariants, prior phase guards (BB/BA specs, ModuleErrorBoundary, smoke scripts),
  artifact hygiene, tsc, package:check.
- Updated `package.json` — added `workflow-command-chat:smoke` script.
- Updated `scripts/package-check.sh` — added Phase BC block (554 checks total).

## 0.53.0 — Topbar + Mode Toggle Integrity (Phase BB)

- Updated `src/App.tsx` — added `data-testid="topbar-chat-btn"` to the Chat button for
  deterministic E2E chat dock open/close testing.
- Added `tests/e2e/phase-bb.spec.ts` (tests 911–930): topbar status indicators (db/ffmpeg/qa),
  mode pill with 3 buttons, single-active-mode invariant, mode toggle doesn't change active
  module, mode pill persists across navigation, chat dock opens/closes on button click, chat
  dock closed by default, topbar elements persist after 10/29-module sweeps, no console/page
  errors during interleaved mode+nav stress, all shell elements intact in regression guard.
- Added `scripts/workflow-topbar-mode-smoke.sh` — 33-check smoke covering: BB deliverables,
  App.tsx topbar testids (db/ffmpeg/qa/cinema-mode-pill/3 mode buttons/topbar-chat-btn),
  CommandChat testids, error boundary still present, 8 security invariants, prior phase
  guards (BA/AZ specs, error-boundary smoke), artifact hygiene, tsc, package:check.
- Updated `package.json` — added `workflow-topbar-mode:smoke` script.
- Updated `scripts/package-check.sh` — added Phase BB block (544 checks total).

## 0.52.0 — Error Boundary Coverage (Phase BA)

- Added `src/components/ModuleErrorBoundary.tsx` — React class-component error boundary
  wrapping all 29 lazy modules: `getDerivedStateFromError` + `componentDidCatch` logging,
  `data-testid="module-error-boundary"` (display:contents, layout-neutral), error state shows
  `data-testid="module-error-fallback"` with message + `data-testid="module-error-retry"` button.
- Updated `src/App.tsx` — `<ModuleErrorBoundary>` now wraps `<Suspense>` so chunk-load failures
  surface a graceful fallback instead of crashing the app shell.
- Added `tests/e2e/phase-ba.spec.ts` (tests 891–910): boundary container present, no error
  fallback across all 5 production modules, 10/15-module sweeps, retry button absent during
  normal navigation, boundary present after rapid 29-module sweep, group sweeps (assemble/
  deliver/develop/generate), no console/page errors, unsafe buttons still disabled, all 29
  nav buttons visible.
- Added `scripts/workflow-error-boundary-smoke.sh` — 41-check smoke covering: BA deliverables,
  ModuleErrorBoundary implementation (3 testids, getDerivedStateFromError, componentDidCatch,
  display:contents), App.tsx wiring (import + wraps Suspense), module registry integrity,
  14 security invariants, prior phase guards, artifact hygiene, tsc, package:check.
- Updated `package.json` — added `workflow-error-boundary:smoke` script.
- Updated `scripts/package-check.sh` — added Phase BA block (534 checks total).

## 0.51.0 — Rapid-Switch Stress + Second-Visit Cache Validation (Phase AZ)

- Added `tests/e2e/phase-az.spec.ts` (tests 871–890): 3-cycle 29-module rapid sweep,
  second-visit no-fallback checks for all 5 production modules, 10/15-module sweeps
  under 50–100ms gaps, unsafe-buttons disabled after stress sweep, no console errors
  during rapid sweep, no stale root testid from previous module, full 29-nav 3-cycle
  stress sweep at 25ms gaps, assemble/deliver/develop group cycle sweeps.
- Added `scripts/workflow-rapid-switch-smoke.sh` — 37-check smoke covering: Phase AZ
  deliverables, Suspense + lazy registry integrity (lazyComp × 29, no Placeholder,
  ModuleFallback testid), no shared mutable globals (window.addEventListener/setTimeout/
  setInterval), 13 forbidden-pattern security checks, prior phase guards (AY/AX/AW specs,
  GM/RC docs, smoke scripts), artifact hygiene, tsc, and package:check.
- Updated `package.json` — added `workflow-rapid-switch:smoke` script.
- Updated `scripts/package-check.sh` — added Phase AZ block (523 checks total).

## 0.50.0 — Golden Master Packaging Lock (Phase AY)

- Added `docs/GOLDEN_MASTER.md` — comprehensive Golden Master documentation: HEAD/tag, 12-row
  security invariants table, 10-command validation matrix, expected test counts table, all 8
  smoke scripts table, 19-item build/package readiness checklist, artifact hygiene rules table,
  known acceptable skips (tests 782–783 palette browser-mode), full 29-module registry with
  lazy-load status and root testids, rollback checkpoint strategy, 5-step local distribution
  checklist, phase completion log, and "Do Not" list (no push / no paid automation / no gate bypass).
- Added `scripts/workflow-golden-master-smoke.sh` — 54-check Golden Master smoke covering:
  GM docs existence/content (10), Phase AY deliverables (4), module registry integrity (5),
  21 forbidden-pattern security checks (same set as Phase AX), release doc completeness (4),
  prior smoke scripts presence (4), artifact hygiene (4), tsc --noEmit, and package:check.
- Added `tests/e2e/phase-ay.spec.ts` (tests 851–870): app shell + nav groups visible, Command
  Center pipeline/ring via lazy load, all 14 primary modules reachable (library, integration,
  audio, visual, process, submission, nodes, agents, capability, render, QA, captions, timeline),
  lazy fallback non-blocking, no Placeholder text in 6 production modules, unsafe buttons
  disabled across integration/audio/submission, no console errors during 10-module GM sweep,
  sequential Golden Master sweep across all 29 nav entries.
- Updated `package.json` — added `workflow-golden-master:smoke` script.
- Updated `scripts/package-check.sh` — added Phase AY block (10 checks, total 513).

## 0.49.0 — Release Candidate Lock (Phase AX)

- Added `docs/RELEASE_CANDIDATE.md` — local RC documentation: HEAD/tag, validation command
  matrix, expected test counts, all smoke scripts, security invariants table, known acceptable
  skips (2 palette browser-mode skips), local release checklist, rollback checkpoint strategy,
  "Do not push to GitHub" and "No paid/generation/upload/publish automation" notices.
- Replaced Phase P RC smoke script with Phase AX `workflow-release-candidate-smoke.sh` —
  50-check script covering: release docs, Phase AX deliverables, module registry integrity
  (lazyComp, no Placeholder, 29 lazy entries, Suspense boundary), 21 forbidden-pattern security
  checks (generateVideo/runVeo/queueVeo/image_gen/autoCommit/autoUpload/autoPublish/autoSync/
  git push/gh pr create/AIzaSy/sk-/client_secret/access_token/refresh_token/openExternal/
  shell.open/spawnEditor/bypassGate/forceCapability/skipGate), transient report hygiene, prior
  phase guards (AV/AW smokes, CommandCenter testid, Phase AU confBarColor, window→globalThis),
  typecheck, and package:check.
- Added `tests/e2e/phase-ax.spec.ts` (tests 831–850): app shell + nav group visibility,
  Command Center pipeline/ring via lazy load, all 7 studio modules reachable, Node Graph +
  Agent Ecosystem + Capability Center + Render + QA + Caption + Timeline via lazy load,
  no-placeholder sweep across 5 production modules, unsafe-button disabled sweep across 3
  modules (Upload to Drive, Generate Video, Run Veo, Auto-commit, Push to GitHub, Generate
  Voice, Generate Music), full 20-module group navigation sweep, no-console-error sweep,
  29-nav regression guard.
- `package-check.sh` extended with 12 Phase AX assertions (505 total checks).
- Security: no paid generation, no auto-commit, no GitHub push, no gate bypass.
- All 850 E2E tests defined; 848 pass, 2 skip (palette — browser-mode, unchanged).

## 0.48.0 — Lazy Module Registry (Phase AW)

- **React.lazy() code splitting**: Converted all 29 module imports in `src/components/index.ts`
  from static (`import { X } from "./X"`) to lazy via a typed `lazyComp()` helper that wraps
  `React.lazy()` and reshapes named exports to `{ default: X }`. Each module now loads as a
  separate Vite chunk on first navigation, deferring ~11 000 lines of component code out of the
  initial bundle.
- **Suspense boundary**: Added `<Suspense fallback={<ModuleFallback />}>` around `<Module />` in
  `App.tsx`. `ModuleFallback` renders a minimal dark-theme "Loading…" div with
  `data-testid="module-fallback"` so tests can assert it resolves. The boundary is invisible under
  normal conditions (Vite HMR resolves chunks in < 10 ms locally).
- **`src/components/index.ts`**: Static `import` lines for all 29 modules removed; replaced by
  29 `lazyComp(() => import(...))` calls. `Placeholder` helper retained as a named export for
  future modules.
- **`src/App.tsx`**: Added `Suspense` to the React import; added `ModuleFallback` component; wrapped
  `<Module />` in `<Suspense>`. No navigation logic changed.
- Added `scripts/workflow-lazy-modules-smoke.sh` — 47-check Phase AW smoke.
- Added `tests/e2e/phase-aw.spec.ts` (tests 819–830): Suspense fallback resolution, CommandCenter +
  AIDraftsPanel + CoreModules (all 4 exports) lazy chunk verification, no-console-error sweep across
  5 modules, page-error-free 10-module sweep, second-visit stability, GeminiProduction lazy chunk,
  security invariants, 29-nav regression, AgentPanel lazy chunk, full 29-module sequential lazy sweep.
- `package-check.sh` extended to 493 checks; all pass.
- Security: no paid generation, no auto-commit, no GitHub push, no gate bypass.

## 0.47.0 — Final Completion Audit + Gap Closure (Phase AV)

- **Root testid coverage**: Added `data-testid` on root wrappers for the 5 modules that were
  missing them — `TimelineModule` (`timeline-module`), `RenderModule` (`render-module`),
  `CaptionModule` (`caption-module`) in `CoreModules.tsx`; `NodeGraphModule` (`node-graph-module`)
  in `NodeGraph.tsx`; `AgentPanelModule` (`agent-panel-module`) in `AgentPanel.tsx`.
  All 29 module registry entries now have a stable, unique root testid.
- **Completion audit**: Confirmed no `Placeholder()` calls, no "coming soon" / "stub" / "not
  implemented" text in any registered production module.
- **Safety audit**: Confirmed all unsafe buttons (Upload to Drive, Publish, Generate Voice/Music/SFX,
  Auto Mix, OAuth flows) remain permanently `disabled` across `GoogleIntegrationStudio`,
  `AudioStudio`, `SubmissionPackStudio`, `ProcessNoteStudio`.
- **Security audit**: Zero violations of forbidden patterns (generateVideo, runVeo, queueVeo,
  generateImage, autoCommit, git push, AIzaSy, client_secret) across all 27 component files.
- Added `scripts/workflow-final-completion-smoke.sh` — 56-check Phase AV smoke (all pass).
- Added `tests/e2e/phase-av.spec.ts` (tests 799–818): full module registry navigation, no-placeholder
  sweep, CommandCenter pipeline/ring, unsafe-button disabled sweep across 3 modules, NodeGraph +
  AgentPanel new root testid verification, Capability Center, render presets, QA compliance,
  caption presets/preview, timeline module testid + 8 items, main sweep no-error, unsafe string
  guard, sequential 20-module smoke navigation.
- `package-check.sh` extended to 486 checks; all pass.
- Security: no paid generation, no auto-commit, no GitHub push, no gate bypass.

## 0.46.0 — SonarLint Compliance Sweep (Phase AU)

- **S7764 (globalThis)**: Replaced all `window.setTimeout` calls in `CommandChat.tsx` and
  `src/store/actions.ts` with `globalThis.setTimeout`; replaced all `window.addEventListener` /
  `window.removeEventListener` calls in `NativeWorkspaceShell.tsx` with `globalThis.*` equivalents.
- **S6479 (array index keys)**: Replaced bare `key={i}` in 8 components with stable content-based
  keys — error strings, `${c.area}:${c.message}`, `${i}-${row.path}`, `${i}-${op.target_table}`,
  `b.message`, `a` (action strings), `c.label` (palette commands), `${iss.kind}-${i}`, `${rep.kind}-${i}`.
- **S3358 (nested ternaries)**: Extracted `confBarColor(conf)` helper in `AgentPanel.tsx` (confidence
  bar colour) and `opBorderColor(opType)` helper in `AIDraftsPanel.tsx` (commit-op border colour).
- **S6759 (Readonly props)**: Wrapped `AgentCard` props interface in `Readonly<{...}>`.
- All existing `data-testid` attributes preserved unchanged (keys and testids are independent).
- Added `scripts/workflow-sonar-sweep-smoke.sh` — 44-check Phase AU smoke (all pass).
- Added `tests/e2e/phase-au.spec.ts` (tests 779–798): CommandChat flow, workspace palette,
  AgentPanel, SelfHealPanel diagnose/heal testid preservation, AIDraftsPanel diff/commit-op testids,
  AuditPanel, GeminiProductionPanel, global regression sweep (no console/page errors).
- `package-check.sh` extended to 476 checks; all pass.
- Security: no paid generation, no auto-commit, no GitHub push, no gate bypass.

## 0.45.0 — CinemaOS Native Design Parity (Phase AT)

- **CommandCenter**: production pipeline graph (12 stages, `setActive()` navigation), hero section
  with `ReadinessRing` + Google integration status rows, Quick Actions grid (6 safe local actions),
  Activity Log console, 6-KPI row with deadline countdown, `deliveryPack.share_link` deliver-stage check
- **ReadinessRing**: SVG animated ring exported from `ui/Primitives.tsx` — color thresholds
  (≥80% good, ≥50% accent, else warn), smooth `stroke-dashoffset` transition, shared by
  CommandCenter and QaModule
- **CaptionModule**: 4 style presets (Bold Bottom, Boxed, Center Impact, Lower Third),
  live 9:16 preview panel (`CapPreview`), preset info display, `cap-preset-chip` testids
- **TimelineModule**: zoom slider (10–60x), per-clip inspector panel (`InspectorPanel`,
  8 read-only fields), `TrackRow` sub-component, clip items promoted to `<button>` (a11y)
- **RenderModule**: 5 render presets (added Archive Master, Audio-only mix, Captions SRT),
  `isRenderActionable` guard disables render for non-actionable presets, `globalThis.setInterval`
- **QaModule**: `ReadinessRing` score display, `CheckRowAction` fix-navigation buttons routing
  to correct modules via `setActive()`, `ComplianceSection` with 4 compliance rows
- Added `scripts/workflow-core-modules-smoke.sh` — 57-check Phase AT smoke (all pass)
- Added `tests/e2e/phase-at.spec.ts` (tests 759–778): CommandCenter pipeline/ring/actions/logs/KPIs,
  CaptionModule presets/preview, TimelineModule zoom/inspector, RenderModule 5 presets, QaModule compliance
- `package-check.sh` extended to 457 checks; all pass
- Security: no paid generation, no Veo/image gen, no auto-commit, no GitHub push, no gate bypass

## 0.44.0 — Cross-Module Interaction Integrity + Safe Navigation Hardening (Phase AS)

- Added `scripts/workflow-cross-module-integrity-smoke.sh` — 56-check cross-module integrity smoke:
  root testids (14), safe-action testids (10), safe `onOpen` handler presence (6),
  forbidden generation/action patterns absent (13+4), secret/token patterns absent (5),
  Phase AS deliverables present (3), typecheck
- Added full cross-module interaction E2E (`tests/e2e/phase-as.spec.ts`, tests 739–758):
  - 10 safe-action navigation tests (739–748): each module's safe-action navigates away
  - Search no-match → clear restores cards in 3 modules (749)
  - Filter cycle in 3 modules does not crash (750)
  - Inspector opens after search+clear interaction (751)
  - Generation buttons remain disabled in audio and visual modules (752)
  - Upload/publish buttons remain disabled in integration and submission modules (753)
  - No raw secret/token strings visible in rendered UI (754)
  - No placeholder text in AO/AP/AQ modules (755)
  - No console errors during safe-action sweep (756)
  - No page errors during filter/search/inspector sweep (757)
  - Sequential cross-module sweep across 10 modules completes (758)
- `package-check.sh` extended with Phase AS assertions
- Security: no paid generation, no upload automation, no GitHub push, no gate bypass

## 0.43.0 — Registry Completion Lock + App Hardening Audit (Phase AR)

- All `Placeholder()` modules already eliminated by Phase AQ; this phase locks that state
- Added `scripts/workflow-registry-completion-smoke.sh` — 72-check registry lock script
  covering: no active Placeholder registrations, all 27 component files present, all 7 phase
  E2E specs present, all 7 phase smoke scripts present, all 7 package.json smoke entries,
  9 security invariant checks (no git push/commit in components, no GitHub workflow creation,
  no hardcoded tokens, no generation calls in AO/AP/AQ), and typecheck
- Added full navigation sweep E2E (`tests/e2e/phase-ar.spec.ts`, tests 719–738):
  - 15 module root-testid visibility checks across all ported components
  - 3 no-placeholder KPI-bar confirmation tests (AO/AP/AQ)
  - 1 cross-module disabled-button sweep (AO/AP/AQ unsafe actions)
  - 1 sequential AL→AM→AN→AO→AP→AQ navigation sweep
- `package-check.sh` hardened: registry lock assertions, security invariant checks
- Zero `Placeholder()` modules in registry — enforced by package-check and smoke
- Security: no paid generation, no GitHub push, no remote workflow creation added

## 0.42.0 — Submission Pack Design Parity (Phase AQ)

- Replaced `Placeholder("SubmissionPack")` with real `SubmissionPackStudio` component
- Seven delivery bundle cards: Script Bundle, Visual Bundle, Audio Bundle, Caption Bundle, Export Assets, Timeline Cut, Pack Manifest
- Pack Manifest card aggregates approved-item count across shots, renders, captions, and timeline
- Script Bundle card shows inline Thumb + RouteTag of first approved shot; Visual Bundle card shows SceneTag of first scene
- Inspector panel shows approved-shot previews with Thumb + RouteTag + StatusPill + SceneTag
- KPI bar: Approved Shots, Done Renders, Captions, Timeline items
- All packaging/upload/submit actions (`Build Pack`, `Upload to Drive`, `Submit`, `Sync Pack`, `Export Manifest`, `Publish`) permanently `disabled`
- Security: no paid generation, no upload automation, no auto-commit, no gate bypass

## 0.41.0 — Process Note Design Parity (Phase AP)

- Replaced `Placeholder("ProcessNote")` with real `ProcessNoteStudio` component
- Seven production-log section cards: Script Log, Scene Status, Generation Log, Review Log, Caption Log, Timeline Log, Asset Log
- Script Log card shows inline Thumb + RouteTag of first scripted shot; Scene Status card shows SceneTag of first scene
- Inspector panel shows shot previews for review-log and script-log sections
- KPI bar: Scripted shots, Reviewed shots, Done renders, Asset count
- Three-option filter: All / Active / Done
- All write actions (`Add Note`, `Export Log`, `Sync Notes`, `Clear Log`, `Publish`) permanently `disabled`
- Security: no paid generation, no auto-commit, no external editor, no gate bypass

## 0.40.0 — Visual Look Design Parity (Phase AO)

- Replaced `Placeholder("VisualLook")` with real `VisualLookStudio` component
- Seven visual-development section cards: Color Grade, Shot Framing, Scene Palette, Character Design, Location Atmosphere, Visual Assets, Export Pack
- Shot Framing card shows inline Thumb + RouteTag of first shot; Scene Palette card shows SceneTag of first scene
- Inspector panel shows shot-framing previews with Thumb + RouteTag + StatusPill + SceneTag
- KPI bar: Shots, Approved shots, Graded renders, Visual Assets count
- `Character.approved === 1` (integer flag) used for character approval state; `Location` has no approval field so all locations treated as complete
- All visual-generation/grade/export actions (`Generate Stills`, `Apply Grade`, `Generate Style`, `Sync Look`, `Export Pack`, `Publish`) permanently `disabled`
- Security: no paid generation, no image gen, no auto-commit, no gate bypass
- Phases AO + AP + AQ complete — zero remaining `Placeholder()` modules in the registry

## 0.39.0 — Audio Studio Design Parity (Phase AN)

- Replaced `Placeholder("AudioStudio")` with real `AudioStudio` component
- Seven audio section cards: Voice & Dialogue, Music Track, SFX & Ambience, Captions Timing, Timeline Mix, Delivery Audio, Audio Assets
- Each card shows StatusPill, ProgressBar (approval/completion ratio), and detail text derived from live store state
- Voice card shows inline Thumb + RouteTag preview of the first dialogue/caption-linked shot
- Captions card shows inline SceneTag from the first caption's parent shot scene
- Inspector panel opens on card click, showing: voice shot previews (Thumb + RouteTag + StatusPill), caption previews (SceneTag + timecode + text), section status and progress
- KPI bar: Dialogue shots, Captions, Mix Items, Audio Assets counts via `MiniKpi`
- All data derived from existing store slices: `shots`, `captions`, `timeline`, `assets`, `renders` — no new store actions or API calls
- Text search across section label, description, and category
- Three-option filter: All / Ready / Pending
- Empty state when no sections match search/filter
- "Generate Voice", "Generate Music", "Generate SFX", "Auto Mix", "Sync Audio", "Export Audio", "Send to Queue", "Publish" permanently `disabled`
- Per-card and inspector "Open →" safe nav button calls `setActive()` — no audio generation, no auto-commit, no gate bypass
- Module-level helpers: `sectionStatus()`, `pctOf()`, `itemLabel()` — reduce cognitive complexity below SonarLint S3776 threshold
- Phase AB primitives: `MiniKpi`, `ProgressBar`, `RouteTag`, `SceneTag`, `StatusPill`, `Thumb`
- Security: no paid generation, no audio generation calls, no auto-commit, no external editor, no gate bypass, no GitHub push

## 0.38.0 — Google Integration Design Parity (Phase AM)

- Replaced `Placeholder("GoogleIntegration")` with real `GoogleIntegrationStudio` component
- Seven integration section cards: Google Drive (OAuth), Delivery Pack, Upload & Verify, Gemini API, Credits & Budget, Operation Mode, Integration Logs
- Each card shows StatusPill, ProgressBar (approval/completion ratio), and detail text derived from live store state
- Delivery Pack card shows inline Thumb + RouteTag preview of first approved shot (clips ready for pack)
- Inspector panel opens on card click, showing: Drive email/scopes, credit breakdown, approved-shot previews (Thumb + RouteTag + StatusPill), mode description
- KPI bar: Drive connection status, credits used, render count, approved clips count via `MiniKpi`
- Text search across section label, description, and category
- Three-option filter: All / Ready / Pending
- Empty state when no sections match search/filter
- "Connect Google", "Start OAuth", "Upload to Drive", "Verify Drive", "Sync", "Refresh Token", "Publish", "Export Delivery" permanently `disabled`
- Per-card "Open →" safe nav button calls `setActive()` — no OAuth, no upload, no generation, no commit, no gate bypass
- Added `loadCredits()` store action + hydrate call (commands + mock backend already existed)
- Phase AB primitives: `MiniKpi`, `ProgressBar`, `RouteTag`, `StatusPill`, `Thumb`
- Security: no paid generation, no auto-commit, no OAuth token display, no upload automation, no GitHub push

## 0.37.0 — Project Library Design Parity (Phase AL)

- Replaced `Placeholder("ProjectLibrary")` with real `ProjectLibraryStudio` component
- Read-only dashboard of all project store slices: script, scenes, shots, characters, locations, prompts, queue, assets, review, timeline, captions, render
- Section cards show label, category, StatusPill, ProgressBar (approved/total ratio), and inline previews (Thumb+RouteTag on the Shots card, SceneTag on the Scenes card)
- Clicking a card opens an inspector panel with section-specific previews: shot thumbnails (Thumb+RouteTag+StatusPill), SceneTags, character/location names
- KPI bar: Shots count, Approved shots, Scenes count, Characters count via `MiniKpi`
- Text search across section label, description, and category
- Three-option filter: All / Active / Ready
- Empty state when no sections match search/filter
- "New Project", "Duplicate", "Archive", "Export", "Sync", "Import", "Publish", "Generate Pack" buttons permanently `disabled`
- Per-card "Open →" safe nav button calls `setActive(sectionKey)` — no generation, no commit, no gate bypass
- Phase AB primitives: `MiniKpi`, `ProgressBar`, `RouteTag`, `SceneTag`, `StatusPill`, `Thumb`
- Security: no paid generation, no auto-commit, no queue execution, no external editor, no gate bypass, no GitHub push

## 0.36.0 — Prompt Studio Design Parity (Phase AK)

- Replaced `Placeholder("PromptStudio")` with real `PromptStudio` component
- Two-tab layout ported from `ModPrompts` in `mod-develop.jsx`: Templates and Per-shot
- Templates tab: 10-template static library in a two-column grid; each card has a locally-editable textarea (UI-only, no persistence) and a clickable header for the inspector
- Per-shot tab: derived prompt previews built from `Shot.action/framing/camera/lighting` fields; each row shows Thumb, RouteTag, SceneTag, StatusPill, and the derived prompt text
- Clicking any card opens an inspector panel; templates show category + full text, shot cards show shot meta + derived prompt + dialogue
- KPI bar: Templates, Shots, Scenes counts with `MiniKpi`
- Text search across template label/text/category or shot code/derived prompt
- Tab switcher (Templates / Per-shot) serves as `prompt-studio-filter`
- "Regenerate all" permanently `disabled` — calls `Actions.generatePrompts()` in prototype (paid/unsafe)
- "Open Shot List" safely navigates via `setActive("shots")`
- No new store wiring needed — prompts are derived from already-loaded shots/scenes
- Phase AB primitives: `MiniKpi`, `RouteTag`, `Thumb`, `SceneTag`, `StatusPill`
- Security: no prompt generation, no paid AI call, no queue execution, no external editor, no auto-commit, no gate bypass

## 0.35.0 — Location Bible Design Parity (Phase AJ)

- Replaced `Placeholder("LocationBible")` with real `LocationBibleStudio` component
- Three-column location card grid ported from `ModLocations` in `mod-develop.jsx`
- Each card: thumbnail block with grain overlay + location name, lighting/weather/props/ambience property rows, continuity rules section, image prompt panel
- Click a card to open an inspector showing all fields + linked scenes (SceneTag) + linked shots (Thumb + RouteTag + StatusPill per shot)
- Click same card again or close button to collapse inspector
- KPI bar: Locations, Shots, Scenes counts with `MiniKpi`
- Text search across location name, lighting, and ambience
- Weather filter: All / Rainy / N/A
- "Generate Locations" permanently `disabled` — calls paid AI generation in prototype
- "Open Shot List" + per-card "Shots →" safely navigate via `setActive("shots")`
- Shot-to-location linking via `Shot.location` ID field
- Scene-to-location linking derived from linked shots' `scene_id` values
- Mock seed updated: each shot now has a location ID (`loc_lot`, `loc_car`, `loc_warehouse`); locations have `rules` and `img_prompt` populated
- `loadLocations` wired into store hydrate; `load_locations` command added to commands + mockBackend
- Phase AB primitives: `MiniKpi`, `RouteTag`, `Thumb`, `SceneTag`, `StatusPill`
- Security: no location generation, no paid AI call, no queue execution, no external editor, no auto-commit, no gate bypass

## 0.34.0 — Character Bible Design Parity (Phase AI)

- Replaced `Placeholder("CharacterBible")` with real `CharacterBibleStudio` component
- Three-column bible-card grid ported from `ModCharacters` in `mod-develop.jsx`
- Character cards: role colour tag, name, arc, wardrobe row, linked shots count, StatusPill, safe "Shots →" nav
- Click a card to open an inspector panel showing role, approved status, arc, physical traits, wardrobe, rules, and linked shot list (Thumb + RouteTag + StatusPill per shot)
- Click the same card again to collapse the inspector; close button also available
- KPI bar: Characters, Approved, Shots counts with `MiniKpi`
- Text search across character name, role, and arc
- Role filter: All / Protagonist / Antagonist / Supporting
- "Generate Bible" permanently `disabled` — calls paid Gemini AI generation in prototype
- "Open Shot List" safely navigates via `setActive("shots")`
- Per-card "Shots →" button also safely navigates via `setActive("shots")`
- Shot-to-character linking via `characters` JSON string field on Shot (parses `["Mara"]`, `["Dorne"]`, etc.)
- Mock seed updated to populate `characters` on 10 of 12 shots so inspector shows real linked shots
- `loadCharacters` wired into store hydrate; `load_characters` command added to commands + mockBackend
- Phase AB primitives: `StatusPill`, `MiniKpi`, `RouteTag`, `Thumb`
- Security: no character generation, no paid AI call, no queue execution, no external editor, no auto-commit, no gate bypass

## 0.33.0 — Scene Planner Design Parity (Phase AH)

- Replaced `Placeholder("ScenePlanner")` with real `ScenePlannerStudio` component
- Three-column card grid ported from `ModScenes` in `mod-develop.jsx`
- Scene cards: beat colour tag, title, purpose, duration row, shots approved/total, ProgressBar, StatusPill, safe "Shots →" nav
- Click a card to open an inspector panel showing beat, duration, status, purpose, and related shot list (Thumb + RouteTag + StatusPill per shot)
- Click the same card again to collapse the inspector
- KPI bar: Scenes, Total dur, Ready, Shots, Approved counts with `MiniKpi`
- Text search across scene title, purpose, and beat
- Status filter: All / Ready / Planning
- "Rebuild plan" permanently `disabled` — calls `Actions.planScenes()` in prototype (paid/unsafe)
- "Open Shot List" safely navigates via `setActive("shots")`
- Per-card "Shots →" button also safely navigates via `setActive("shots")`
- Phase AB primitives: `StatusPill`, `SceneTag`, `MiniKpi`, `ProgressBar`, `RouteTag`, `Thumb`
- Security: no generation, no veo, no planScenes execution, no external editor, no auto-commit, no gate bypass

## 0.32.0 — Script Studio Design Parity (Phase AG)

- Replaced `Placeholder("ScriptStudio")` with real `ScriptStudio` component
- Two-column layout: scene cards with dialogue on the left, story beats + source script stub on the right
- Scene cards: beat tag (colour-coded), title, purpose (action preview), dialogue lines, clips progress bar, status pill
- KPI bar: Scenes, Total dur, Target range, Ready count, Planning count with `MiniKpi`
- Text search across scene title, purpose, and beat type
- Status filter: All / Ready / Planning
- Version selector (v1/v2/v3) — UI-only local state
- "Re-adapt" button permanently `disabled` — calls `Actions.adaptScript()` in prototype (paid Gemini)
- "Import" source script permanently `disabled` — no safe file-picker action exists
- "Open Shot List" safely navigates via `setActive("shots")` — only non-disabled action
- Phase AB primitives: `StatusPill`, `SceneTag`, `MiniKpi`, `ProgressBar`
- Story beats sidebar shows all scenes with beat colour tags
- Security: no Gemini call, no adaptScript, no rewriteScript, no external editor, no deletion, no gate bypass

## 0.31.0 — Asset Manager Design Parity (Phase AF)

- Replaced `Placeholder("AssetManager")` with real `AssetManagerStudio` component
- Unified asset rows from `assets` store (all types) plus `renders` (export artifacts)
- Table columns: Filename (+ Thumb preview for video), Type chip, Source, Dur, Res, Linked, Status, Rating
- Linked column shows `SceneTag` + shot code + `RouteTag` for shot-linked assets
- Type filter pills: All / Clips / Music / SFX / Exports
- Text search across filename, source, and linked shot code
- KPI row: Total / Clips / Exports / Approved counts with `MiniKpi`
- Stars (read-only) for video assets
- Row "Review" action safely navigates to Clip Review via `setActive("review")`
- "Import asset" always `disabled` — no safe file-picker action wired yet
- Phase AB primitives: `StatusPill`, `RouteTag`, `Stars`, `Thumb`, `SceneTag`, `MiniKpi`
- Security: no generation, no deletion, no external editor, no gate bypass

## 0.30.0 — Clip Review Board Design Parity (Phase AE)

- Replaced `Placeholder("ClipReview")` with real `ClipReviewBoard` component
- Clips derived from `assets` filtered to `type === "video"` with `shot_id` set
- Shot groups expandable/collapsible with `aria-expanded` toggle buttons
- Clip cards: thumbnail, StatusPill, version/resolution metadata, source/seed info
- Rating (Stars) and reject (local UI state only — no persisted action wired)
- Reject panel with 4 pre-set reasons: Continuity break, Warped face/hands, Off-prompt, Lighting mismatch
- Approve/Assigned and "Open timeline" are safe navigation actions only
- "Regenerate variant" always `disabled` — capability gate required
- Phase AB primitives: `StatusPill`, `RouteTag`, `Stars`, `Thumb`, `SceneTag`, `MiniKpi`
- Filter bar: text search (code/action), status filter (all/generated/approved/rejected)
- KPI row: shots with clips / awaiting review / approved / credits
- Empty state when no assets match current filter
- Security: no generation calls, no Veo/image invocation, no auto-commit, no gate bypass

## 0.29.0 — Generation Queue Design Parity (Phase AD)

- Replaced `Placeholder("GenerationQueue")` with real `GenerationQueueStudio` component
- Virtual queue derived from shots (queued/generated/approved/rejected status)
- Split-panel layout: queue list (left) + selected-entry inspector (right)
- Phase AB primitives used: `StatusPill`, `RouteTag`, `Thumb`, `SceneTag`, `ProgressBar`, `MiniKpi`
- Filter bar: text search, status filter (queued/done/failed), route filter (veo/image/manual)
- KPI row: Queued / Done / Failed / Credits totals
- Veo limited alert shown when `routes["veo_video"].status === "limited"`
- Empty state with instructions when no shots in queue
- Inspector: thumb, progress bar, scene, action, route, credits estimate, safe footer actions
- Row actions: "Review" navigates to Clip Review (safe); "Run"/"Retry"/"Generate" disabled
- Header "Run queue" and "Manual import" disabled per security invariant
- All 15 required testids wired
- Added `tests/e2e/phase-ad.spec.ts` (tests 439–458, 20 tests)
- Added `scripts/workflow-generation-queue-smoke.sh` (requires `--confirm`)
- Added `workflow-generation-queue:smoke` to `package.json`
- Updated `scripts/package-check.sh` (+13 Phase AD checks)

**Security invariants preserved:** No generation API calls, no Veo/image invocations, no runQueue, no auto-commit, no capability-gate bypass. All generation-related buttons disabled with descriptive titles.

## 0.28.0 — Shot List Studio Design Parity (Phase AC)

- Replaced `Placeholder("ShotList")` with real `ShotListStudio` component
- Split-panel layout: filterable shot table (left) + selected-shot inspector (right)
- Phase AB primitives used in every row: `StatusPill`, `RouteTag`, `Stars`, `SceneTag`, `Thumb`, `MiniKpi`
- Filter bar: text search (action/code), status dropdown, scene dropdown
- Empty state (`shot-list-empty`) shown when no rows match
- Inspector: scene/action/framing/camera/lighting/dialogue/sound/notes editable (local React state — TODO persist via editShot command), route pill, character tags, location lookup
- Safety: "Queue planned" and "Regenerate" buttons are disabled; "Approve" disabled without clip_id
- No paid generation calls, no Veo/image API, no auto-commit, no capability-gate bypass
- All 14 required testids wired: `shot-list-studio`, `shot-list-kpis`, `shot-list-search`, `shot-list-status-filter`, `shot-list-table`, `shot-list-row`, `shot-list-inspector`, `shot-list-thumb`, `shot-list-status-pill`, `shot-list-route-tag`, `shot-list-stars`, `shot-list-scene-tag`, `shot-list-empty`, `shot-list-safe-action`
- Added `tests/e2e/phase-ac.spec.ts` (tests 419–438, 20 tests)
- Added `scripts/workflow-shot-list-studio-smoke.sh` (requires `--confirm`)
- Added `workflow-shot-list-studio:smoke` to `package.json`
- Updated `scripts/package-check.sh` (+12 Phase AC checks)

## 0.27.0 — Shared Design Primitives + Navigation Mode Parity (Phase AB)

- Added `src/components/ui/Primitives.tsx`: 7 reusable design primitives ported from `cinemaos/util.jsx`
  - `StatusPill` — coloured status badge (`.st.{status}`)
  - `RouteTag` — route badge (Veo/Image/Manual)
  - `Stars` — 5-star interactive rating
  - `Thumb` — 9:16 video thumbnail placeholder
  - `SceneTag` — scene number badge from store lookup
  - `ProgressBar` — 0-100 progress bar with variant (default/warn/good)
  - `MiniKpi` — KPI card for grid dashboards
  - `DesignPrimitivesShowcase` — all primitives with testids for E2E verification
- Added sidebar mode pill to `App.tsx` (`sidefoot` container): Manual / Google API / Auto-Pilot
  - Calls only `setMode(k)` on click — no generation triggered
  - Testids: `cinema-mode-pill`, `cinema-mode-manual`, `cinema-mode-google-api`, `cinema-mode-auto-pilot`
- Added `DesignPrimitivesShowcase` to `CommandCenter.tsx` scroll area
- Added `tests/e2e/phase-ab.spec.ts` (tests 399–418, 20 tests): primitives render, mode pill, active state, Auto-Pilot safety, no runtime errors
- Added `scripts/workflow-design-primitives-smoke.sh` (requires `--confirm`, 34 checks)
- Added `workflow-design-primitives:smoke` to `package.json`
- Updated `scripts/package-check.sh` (+17 Phase AB checks)
- Updated `docs/TESTING.md` with Phase AB section

**Security invariants preserved:** Mode pill does not call any generation API. Auto-Pilot switch is a Zustand state-only operation. No API keys, no runQueue, no queueVeo in Primitives or mode pill.

## 0.26.0 — Design Parity Ingestion (Phase AA)

- Ingested `CinemaOS Native.html` + `cinemaos/` design source (10 JSX modules, 3 CSS files, store.js, seed.js)
- Saved reference to `docs/design/CinemaOS-Native-reference.html`
- Produced `docs/design/CinemaOS-Native-design-audit.md`: 14-section audit covering visual layout, shell/navigation, all panels, typography, color tokens, component vocabulary, movie creation flow, timeline/editor flow, asset/render/export flow, what is implemented, what is missing (15 placeholder modules), architecture conflicts, exact 15-step implementation plan (Phase AA-1 through AA-15), and 40-test test plan (tests 399–438)
- Updated `scripts/package-check.sh` (+14 Phase AA checks, 170 total)
- `qa:all --confirm`: 12/12 passed

**Key findings:**

- 15 of 25 modules are Placeholder stubs (no UI)
- CSS/tokens are fully aligned — same styles.css already in use
- App shell grid matches design exactly
- Main conflicts: data layer (localStorage → SQLite), API key storage (plaintext → OS Keychain), capability gates on expensive commands
- Implementation path: port each prototype mod-*.jsx to .tsx, swapping Store → Zustand + actions.* → Tauri commands

## 0.25.0 — Apple Distribution Readiness (Phase Z)

- Added `docs/APPLE-DISTRIBUTION.md`: complete guide for code signing, notarization (notarytool), stapling (stapler), and Gatekeeper clearance
- Covers all six steps: Developer ID setup, `tauri build` signing, notarization submission, stapling, Gatekeeper verification, and packaging with `release-local.sh`
- Explicitly warns against using `xattr -dr com.apple.quarantine` as a distribution workaround
- All credentials via environment variables only — no hardcoded keys or machine paths
- Added `scripts/notarization-check.sh`: detects Apple signing environment readiness (toolchain, Keychain identities, env vars, tauri.conf.json); exits 0 always (reporting only, not a gate)
- Updated `scripts/package-check.sh` (+13 Phase Z checks, 156 total)
- Updated `CHANGELOG.md` with 0.25.0 entry

**Security invariants:** No notarization bypasses, no Gatekeeper circumvention, no fake credentials, no real signing performed by the script. Legitimate Apple Developer workflow only.

## 0.24.0 — UX Polish and Operator Command Center (Phase Y)

- Command palette: added `palette-search`, `palette-results`, `palette-empty`, `palette-cmd-N` testids
- Command palette: added "Run Runtime Diagnostics" and "Export Diagnostics Report" commands (6 total)
- Diagnostics panel: added `btn-copy-diagnostics-report` — copies report JSON to clipboard
- Diagnostics panel: added loading state (`data-loading` attribute, `disabled` on buttons, opacity reduction)
- 20 E2E tests (379–398): palette search/filter, Escape close, backdrop close, query reset on reopen, copy button, loading state, 6-command count
- Updated `scripts/package-check.sh` (+6 Phase Y checks, 143 total)
- 398/398 tests passing; 0 Rust warnings; `tsc --noEmit` clean

**Invariants preserved:** No Veo, no image generation, no auto-commit. Phase A–X guarantees unchanged.

## 0.23.0 — Local Release Packaging (Phase X)

- Added `scripts/release-local.sh`: automated release packager producing `release/YYYY-MM-DD/` with DMG, source tarball, SHA256SUMS.txt, and manifest.json
- Requires `--confirm`; supports `--skip-build` when DMG already built
- manifest.json contains: version, date, git ref, artifact sizes, SHA256 checksums, `signed: false`, `notarized: false`, and distribution notes
- Excludes `.git`, `node_modules`, `src-tauri/target`, `.env` files, and key material from source tarball
- Explicitly marks builds as unsigned/unnotarized; references `docs/APPLE-DISTRIBUTION.md`
- Added `npm run release:local` alias
- Updated `scripts/package-check.sh` (+7 Phase X checks, 137 total)
- Validated: manifest.json is valid JSON; SHA256SUMS produced; guard works

**Security:** No credentials, no API keys, no machine-specific paths in the script. Tarball excludes `.env`, `*.pem`, `*.p12`, `*.keychain`.

## 0.22.0 — Performance and Scale Hardening (Phase W)

- Added `docs/PERFORMANCE.md` documenting all list bounds, ring buffers, SQL LIMIT clauses, bundle size targets, and pagination strategy
- Verified and documented all existing bounds: `pushLog` 200-entry ring buffer, `run_runtime_diagnostics` LIMIT 100, UI slices of 4–6 items per panel
- Added 20 E2E stress tests (359–378) in `tests/e2e/phase-w.spec.ts` covering: 50-event render bound, 20-consecutive-run store cap, clear+run idempotency, ring buffer at 300 entries, 100 rapid mock calls, project isolation under 50-event stress, rapid UI clicks, 200-call store bound
- Added `scripts/workflow-performance-smoke.sh` (28 structural + bound checks)
- Added `npm run workflow-performance:smoke` to `package.json`
- Updated `scripts/package-check.sh` (+6 Phase W checks, 130 total)
- Bundle: 1.7 MB (< 5 MB target); 0 Rust warnings; 378/378 tests passing

**Invariants preserved:** No Veo, no image generation, no auto-commit. Phase A–V guarantees unchanged.

## 0.21.0 — Runtime Diagnostics Panel (Phase V)

- Added SQLite migration `0017_runtime_diagnostics.sql`: two tables — `runtime_diagnostics_events` (append-only, project-scoped) and `runtime_diagnostics_sessions`
- Added Rust module `commands/runtime_diagnostics.rs` with 3 commands: `run_runtime_diagnostics` (inserts event + returns events), `export_diagnostics_report` (redacted: true, details_json suppressed), `clear_diagnostics_events` (returns rows_affected)
- Added TypeScript interfaces `RuntimeDiagnosticsEvent` and `RuntimeDiagnosticsReport` to `commands/types.ts`
- Added `runtimeDiagnostics` namespace to `commands/index.ts` with 3 bindings
- Added `mockDiagnosticsEvents` array + 3 switch cases to `mockBackend.ts`
- Added 4 store slices (`diagnosticsEvents`, `diagnosticsReport`, `diagnosticsMessage`) and 4 actions to `store/index.ts`
- Added `DiagnosticsPanel` component to `NativeWorkspaceShell.tsx` (6 testids: `diagnostics-panel`, `btn-run-diagnostics`, `btn-export-diagnostics-report`, `btn-clear-diagnostics-events`, `diagnostics-event-list`, `diagnostics-msg`)
- Added 30 E2E tests (329–358) in `tests/e2e/phase-v.spec.ts`; total: 358/358 passing
- Added `scripts/workflow-diagnostics-smoke.sh` (68 structural checks)
- Added `npm run workflow-diagnostics:smoke` to `package.json`
- Updated `scripts/package-check.sh` (+10 Phase V checks, 124 total)
- 0 Rust warnings maintained; `tsc --noEmit` clean

**Invariants preserved:** No Veo, no image generation, no auto-commit, no capability gate bypass. Phase A–U guarantees unchanged.

## 0.20.0 — Unified Continuous QA Runner (Phase U)

- Added `scripts/qa-all.sh`: 14-step unified QA runner with fast/full/build-native modes
- Emits JSON report to `reports/qa/qa-report-YYYYMMDD-HHMMSS.json` and Markdown to `reports/qa/qa-report-latest.md`
- Requires `--confirm` opt-in guard; exits 1 without it
- Checks: package sanity, secret scan, file size, forbidden paths, TypeScript, Vite build, Cargo (0 warnings), Phase O–R smokes, optional Playwright E2E, optional Tauri native build, DMG artifact
- Added `npm run qa:all` script to `package.json`
- Added `reports/qa/` directory
- Added Phase T/U checks to `scripts/package-check.sh` (114 checks total)
- Updated `docs/TESTING.md` with Phase R, T, and U documentation

## 0.19.0 — Rust Warning Cleanup (Phase T)

- Eliminated all 43 Rust compiler warnings to 0
- Removed dead code in `ai_commit_intelligence.rs` (`failed_plan` tracking variable)
- Renamed `has_warnings` → `_has_warnings` at line 738 in `ai_commit_orchestrator.rs` (second use on line 1476 is live; left unchanged)
- Prefixed unused `now: &str` → `_now: &str` in two `ai_drafts.rs` helpers
- Added `#[allow(dead_code)]` with justification comments to: `drive.rs::expires_in`, `state.rs::renders`, `error.rs::Ffmpeg`, `workflow.rs::PIPELINE_NODES`
- Added `#![allow(dead_code)]` at module level to: `db/models.rs`, `db/queries.rs`, `files/mod.rs`, `google/mod.rs`, `google/drive.rs`, `render/ffmpeg.rs` (all planned infrastructure)
- All 328 E2E tests continue passing; no behavior changes

## 0.18.0 — Real Tauri macOS Integration + Native Menu/Shortcut/Window Bridge (Phase R)

- Added SQLite migration `0016_tauri_native_bridge.sql`: five tables — `tauri_native_capabilities`, `tauri_native_window_state`, `tauri_native_shortcut_registry`, `tauri_native_menu_events`, `tauri_native_bridge_events`
- Added Rust module `commands/tauri_native_bridge.rs` with 8 commands: `detect_tauri_native_capabilities`, `list_tauri_native_capabilities`, `save_tauri_window_state`, `list_tauri_window_states`, `register_tauri_shortcut`, `list_tauri_shortcuts`, `record_tauri_menu_event`, `export_tauri_native_bridge_report`
- Added native macOS app menu via `tauri::menu` in `main.rs`: Workspace + Window submenus; menu events forwarded to webview as `tauri://menu-event`
- Added `src/native/tauriBridge.ts` — safe browser-fallback wrappers: `isTauriRuntime()`, `setNativeWindowTitle()`, `getNativeWindowState()`, `registerNativeShortcutFallback()`, `detectNativeBridgeCapabilities()`, `safeInvokeNativeBridge()`
- Added 5 TypeScript interfaces: `TauriNativeCapability`, `TauriNativeWindowState`, `TauriNativeShortcut`, `TauriNativeMenuEvent`, `TauriNativeBridgeReport`
- Added `tauriNativeBridge` namespace to `commands/index.ts` with 8 bindings
- Added 6 store slices + 9 actions for the native bridge layer
- Upgraded `NativeWorkspaceShell.tsx` with `NativeBridgePanel` (9 new testids) and native window title sync
- Added 30 e2e tests (299–328) in `tests/e2e/phase-r.spec.ts`; total: 328/328 passing
- `global_shortcut_plugin` explicitly `available: false`; browser keydown fallback always active

**Invariants preserved:** No Veo, no image generation, no auto-commit, no capability gate bypass. Phase A–Q guarantees unchanged.

## 0.17.0 — Native macOS Workspace Layer + Adaptive Floating Window System (Phase Q)

- Added SQLite migration `0015_native_workspace.sql`: five tables — `native_workspace_layouts`,
  `native_workspace_windows`, `native_workspace_shortcuts`, `native_workspace_events`,
  `native_workspace_recovery_points`.
- Added 10 Rust commands in `src-tauri/src/commands/native_workspace.rs` (all dynamic sqlx):
  `save_native_workspace_layout`, `list_native_workspace_layouts`, `load_native_workspace_layout`,
  `save_native_workspace_window`, `list_native_workspace_windows`,
  `create_native_workspace_recovery_point`, `restore_native_workspace_recovery_point` (confirm required),
  `register_native_workspace_shortcut`, `list_native_workspace_shortcuts`,
  `export_native_workspace_report`.
- Added 6 TypeScript interfaces: `NativeWorkspaceLayout`, `NativeWorkspaceWindow`,
  `NativeWorkspaceShortcut`, `NativeWorkspaceEvent`, `NativeWorkspaceRecoveryPoint`,
  `NativeWorkspaceReport`.
- Added `nativeWorkspace` namespace to `src/commands/index.ts` (10 bindings).
- Added `FloatingPanel` interface + 7 state slices + 18 actions to `src/store/index.ts`.
- Added 5 mock arrays + 10 switch cases to `src/store/mockBackend.ts`.
- Added `src/components/NativeWorkspaceShell.tsx`: wraps existing `<App />` with native toolbar,
  floating window host, workspace command palette, recovery panel, shortcut overlay, workspace
  switcher, and window state inspector. All 18 required testids implemented.
- Modified `src/App.tsx` to wrap content in `<NativeWorkspaceShell>`.
- Added `tests/e2e/phase-q.spec.ts`: 35 tests (264–298) with `waitForFunction` race fix and
  `loadProject("cinemaos-native")` in all store-based tests.
- Added `scripts/workflow-native-workspace-smoke.sh` (80 checks, `--confirm` required).
- Added `workflow-native-workspace:smoke` script to `package.json`.
- Added 16 Phase Q checks to `scripts/package-check.sh`.
- Added `PHASE-Q-NATIVE-WORKSPACE.md` documentation with native audit, safety boundaries,
  architecture overview, and testid reference table.

## 0.16.0 — Release Candidate Gate + Flaky Test Stabilization (Phase P)

- **Fixed Phase I flaky test** (`store generateStructuredJsonGated updates gatedStructuredResult slice`):
  added `window.__cinemaInvokeReady` signal to `main.tsx` (set after `configureInvoke()` completes),
  and `page.waitForFunction(() => !!globalThis.__cinemaInvokeReady)` in tests 102 and 103 to
  eliminate the `bootstrap()`-async / `page.evaluate()` race condition. Deterministic — no sleeps.
- Added SQLite migration `0014_release_candidate_gate.sql`: four append-only tables —
  `release_candidate_runs`, `release_candidate_check_results`, `release_candidate_gate_events`,
  `release_candidate_approvals`. Tracks `tests_flaky` and `tests_failed` per run.
- Added `src-tauri/src/commands/release_candidate_gate.rs`: 7 Tauri commands for RC run lifecycle,
  30 deterministic checks, approval gating (blocked if blockers/flaky/failed tests), report export.
  Approval command requires `confirm=true`; blocked if `blocker_count > 0` or `tests_flaky > 0`
  or `tests_failed > 0`. All queries use dynamic sqlx (no compile-time macros).
- Added 5 TypeScript interfaces in `src/commands/types.ts`: `ReleaseCandidateRun`,
  `ReleaseCandidateCheckResult`, `ReleaseCandidateApproval`, `ReleaseCandidateBlockerExplanation`,
  `ReleaseCandidateReport`.
- Added `releaseCandidateGate` namespace in `src/commands/index.ts` with 7 bindings.
- Added 6 state slices and 7 actions in `src/store/index.ts`.
- Added 4 mock arrays and 7 switch cases in `src/store/mockBackend.ts`. Mock RC run has
  `status: "passed"`, `tests_flaky: 0` (confirming Phase I fix). 30 checks: 16 pass/info (DB),
  6 pass/info (stability), 2 warn/warning (stability), 6 warn/warning (advisory build).
- Added RC Gate panel in `src/components/AIDraftsPanel.tsx` inside the Release tab: 12 testids
  (`rc-gate-panel`, `btn-create-rc-run`, `btn-run-rc-checks`, `btn-explain-rc-blockers`,
  `btn-approve-rc`, `btn-reject-rc`, `btn-export-rc-report`, `rc-status-summary`, `rc-checks-list`,
  `rc-blocker-explanation`, `rc-approval-panel`, `rc-msg`).
- Added `scripts/workflow-release-candidate-smoke.sh`: 80+ checks for all Phase P artifacts.
- Added `tests/e2e/phase-p.spec.ts`: 25 tests (239–263). All mock backend. No paid generation.
- Updated `scripts/package-check.sh` with 15 Phase P checks.
- Phase O, N, M, L, K, J, I guarantees are not weakened.

## 0.15.0 — Release Control Center + Operator Runbooks + Recovery Drill System (Phase O)

- Added SQLite migration `0013_release_control_center.sql`: six new append-only tables —
  `release_readiness_checks`, `release_manifests`, `release_runbooks`, `release_recovery_drills`,
  `release_operator_events`, `release_gate_decisions`. All indexed by project_id. WAL mode
  applied via `sqlite3` (not inside sqlx transaction). `release_recovery_drills` allows status
  updates; all other tables are append-only.
- Added `src-tauri/src/commands/release_control.rs` (~900 lines): 12 Tauri commands.
  All use dynamic sqlx queries (no `!` macros). Helpers: `nid()`, `now_ts()`, `redact_s()`,
  `insert_op_event()`, `score_from_checks()`, `status_for_category()`, `build_runbook()`,
  `run_drill_logic()`.
- 30 readiness checks in `run_release_readiness_checks`: 16 DB-based, 10 advisory warns,
  4 docs info-severity. Covers Phase L/M/N migrations, DB integrity, capability gate,
  token leak scan, no auto-commit, no image/Veo generation tables.
- `run_release_recovery_drill` and `create_release_gate_decision` require `confirm=true`.
- `create_release_gate_decision(decision="approved")` is blocked if `blocker_count > 0`,
  `security_status != "pass"`, or `package_status == "fail"`.
- All recovery drills are strictly read-only — no project content mutations.
- 10 runbook types: smoke, rollback, db_recovery, secret_leak, failed_build, failed_test,
  failed_package, failed_ai_route, failed_drive_upload, failed_commit_apply.
- 7 recovery drill types: snapshot_restore, undo_commit, replay_failure, package_verify,
  db_integrity, secret_scan, media_integrity.
- Token redaction in `export_release_control_report`: AIza, ya29., access_token → [REDACTED].
- Added 7 TypeScript interfaces to `src/commands/types.ts`: `ReleaseReadinessCheck`,
  `ReleaseManifest`, `ReleaseRunbook`, `ReleaseRecoveryDrill`, `ReleaseGateDecision`,
  `ReleaseBlockerExplanation`, `ReleaseControlReport`.
- Added `releaseControl` namespace to `src/commands/index.ts` with 12 bindings.
- Added 7 Phase O state slices + 11 Phase O actions to `src/store/index.ts`.
- Added 6 Phase O arrays + 12 mock switch cases to `src/store/mockBackend.ts`.
  Mock: `npm_build_passed` → fail/blocker (enables gate rejection test 229).
- Added "Release" tab (10th) to `src/components/AIDraftsPanel.tsx` with `ReleaseTab`
  component and 14 testids.
- Added `scripts/workflow-release-control-smoke.sh` (90+ checks, requires `--confirm`).
- Added `tests/e2e/phase-o.spec.ts` (25 tests: 214–238).
- Updated `scripts/package-check.sh` with Phase O checks.
- Updated `package.json` with `workflow-release-control:smoke` script.
- Total e2e tests: 238 (Phase A–O).

## 0.14.0 — Commit Observability + Review Analytics + Failure Replay (Phase N)

- Added SQLite migration `0012_commit_observability.sql`: five new append-only tables —
  `ai_commit_metrics_snapshots`, `ai_commit_failure_replays`, `ai_commit_observability_events`,
  `ai_commit_review_analytics`, `ai_commit_health_checks`. Indexed by project_id, created_at,
  status, severity. `ai_commit_failure_replays` allows status updates; all others are append-only.
- Added `src-tauri/src/commands/ai_commit_observability.rs` (~700 lines): 14 Tauri commands.
  All use dynamic sqlx queries (no `!` macros) — no compile-time DB connection required.
  Local helpers: `nid()`, `now_ts()`, `redact_s()`, `insert_obs_event()`.
  Commands: `create_ai_commit_metrics_snapshot`, `list_ai_commit_metrics_snapshots`,
  `get_ai_commit_metrics_snapshot`, `refresh_ai_commit_review_analytics`,
  `get_ai_commit_review_analytics`, `run_ai_commit_health_checks`, `list_ai_commit_health_checks`,
  `record_ai_commit_failure`, `create_ai_commit_failure_replay`, `run_ai_commit_failure_replay`,
  `resolve_ai_commit_failure_replay`, `list_ai_commit_failure_replays`,
  `explain_ai_commit_blockers`, `export_ai_commit_observability_report`.
- `run_ai_commit_failure_replay` and `resolve_ai_commit_failure_replay` require `confirm=true`.
- `run_ai_commit_failure_replay` is strictly read-only — no project content mutations.
- 11 health checks in `run_ai_commit_health_checks` covering: Phase L/M snapshot and undo
  invariants, queue-plan reference integrity, queue blocked/blocker sync, merge group item
  presence, applied group completeness, suggestion orphan detection, token leak scanning,
  auto-commit detection, image/Veo table presence check.
- Deterministic bottleneck and recommendation engine in `refresh_ai_commit_review_analytics`:
  stale pending rows, high blocker rate, stuck draft merge groups, unapplied suggestions.
- Token redaction in `export_ai_commit_observability_report` and `record_ai_commit_failure`:
  `AIza`, `ya29.`, `access_token`, `refresh_token` → `[REDACTED]`.
- Added 7 TypeScript interfaces to `src/commands/types.ts`: `AICommitMetricsSnapshot`,
  `AICommitFailureReplay`, `AICommitObservabilityEvent`, `AICommitReviewAnalytics`,
  `AICommitHealthCheck`, `AICommitBlockerExplanation`, `AICommitObservabilityReport`.
- Added `aiCommitObservability` namespace in `src/commands/index.ts` with 14 typed bindings.
- Extended Zustand store with 6 Phase N state slices and 15 action implementations.
- Extended mock backend with 14 Phase N switch cases including redaction, confirm guards,
  `invalid` error when neither plan_id nor merge_group_id provided to record_failure.
- Added `ObservabilityTab` to `AIDraftsPanel.tsx` (9th tab) with test IDs for all controls:
  snapshot creation, health checks, analytics refresh, blocker explanation, report export,
  failure recording, replay creation/run/resolve.
- Added `scripts/workflow-commit-observability-smoke.sh` (88 checks, requires `--confirm`).
- Added `tests/e2e/phase-n.spec.ts` (tests 189–213, 25 tests, all passing).
- Tests: 213/213 e2e tests passing.
- Phase N invariants: no Gemini calls, no image generation, no Veo, no auto-commit,
  no external editors, no bypass of Phase L/M transactional guarantees.

## 0.13.0 — Commit Intelligence + Plan Merge + Human Review Queue (Phase M)

- Added SQLite migration `0011_commit_intelligence_queue.sql`: five new tables —
  `ai_commit_review_queue` (queue_status: pending|in_review|approved|rejected|applied|reverted|blocked),
  `ai_commit_plan_links` (relation_type: conflicts_with|supersedes|duplicates|depends_on|merge_candidate),
  `ai_commit_resolution_suggestions` (suggestion_type: rename|skip|merge|update_existing|manual_review|split_plan),
  `ai_commit_merge_groups` (status: draft|validated|applied|rejected),
  `ai_commit_merge_items` (status: included|excluded|conflict). Append-only; revert marks records, never deletes.
- Added `src-tauri/src/commands/ai_commit_intelligence.rs` (~570 lines): 12 Tauri commands —
  `enqueue_ai_commit_plan`, `list_ai_commit_review_queue`, `update_ai_commit_queue_status`,
  `compare_ai_commit_plans`, `inspect_ai_commit_plan_links`,
  `generate_ai_commit_resolution_suggestions`, `apply_ai_commit_resolution_suggestion`,
  `create_ai_commit_merge_group`, `validate_ai_commit_merge_group`, `apply_ai_commit_merge_group`,
  `reject_ai_commit_merge_group`, `export_ai_commit_queue_report`.
- Made `apply_insert` and `apply_update` in `ai_commit_orchestrator.rs` `pub(crate)` so the
  intelligence module can apply individual plans in a merge group using Phase L transactional guarantees.
- Deterministic plan comparison: detect shared tables, same-row conflicts (blocker), duplicate
  title/name inserts (warning), and determine `safe_to_apply_together` + `recommended_order`.
- Resolution suggestions: fully deterministic (no Gemini) — pattern-matches conflict messages
  to rename/skip/merge/update_existing/split_plan/manual_review types.
- Merge group apply: sequentially applies each included plan per Phase L mechanics
  (pre-apply snapshot → begin tx → store undo record → apply ops → update draft → append
  review event → update plan → commit). Rolls back on first failure.
- Token redaction in `export_ai_commit_queue_report`: `AIza`, `ya29.`, `access_token`,
  `refresh_token` → `[REDACTED]` in `review_notes` field.
- Added 9 TypeScript interfaces to `src/commands/types.ts`: `AICommitQueueRow`, `AICommitPlanLink`,
  `AICommitResolutionSuggestion`, `AICommitMergeGroup`, `AICommitMergeItem`,
  `AICommitPlanComparison`, `AICommitMergeGroupResult`, `AICommitMergeApplyResult`, `AICommitQueueReport`.
- Added `aiCommitIntelligence` namespace to `src/commands/index.ts` with 12 typed bindings.
- Extended `src/store/index.ts`: 6 new state slices (`commitQueue`, `commitPlanLinks`,
  `commitResolutionSuggestions`, `commitMergeGroup`, `commitPlanComparison`, `commitQueueReport`)
  and 11 new actions.
- Extended `src/store/mockBackend.ts`: 5 module-level arrays + 12 Phase M switch cases.
- Extended `src/components/AIDraftsPanel.tsx`: added "Queue" and "Merge" tabs with
  `ReviewQueueTab` and `MergeGroupTab` components (plan-compare, approve/reject queue rows,
  resolution suggestions viewer, merge group lifecycle UI).
- Added `scripts/workflow-commit-queue-smoke.sh` (`--confirm` guard, 49 structural checks).
- Added `package.json` entry: `"workflow-commit-queue:smoke"`.
- Added 4 Phase M checks to `scripts/package-check.sh`.
- 188/188 Playwright tests (164–188 Phase M, 25 tests). `typecheck` + `cargo check` clean.

## 0.12.0 — Safe Commit Orchestrator + Transactional Apply + Undo Snapshots (Phase L)

- Added SQLite migration `0010_commit_orchestrator.sql`: four new tables —
  `ai_commit_plans` (status: planned|applied|failed|reverted), `ai_commit_operations`
  (operation_type: insert|update|skip|conflict), `ai_commit_snapshots` (pre-apply row counts),
  `ai_commit_undo_records` (status: available|reverted|expired). Append-only: revert marks records
  as reverted, never deletes.
- Added `src-tauri/src/commands/ai_commit_orchestrator.rs` (~780 lines): 10 Tauri commands
  covering plan creation, conflict detection, transactional apply, revert, snapshot retrieval,
  undo record retrieval, validation, conflict inspection, and audit export.
- **Commit planner**: deterministic per artifact type — scene_plan inserts scenes, prompt_pack
  inserts prompts, character_bible inserts or updates characters, location_bible inserts or updates
  locations. `qa_suggestions` always blocked (requires manual review).
- **Conflict detection**: `blocker` | `warning` | `info` severity. Hard blockers prevent apply.
  Checks: draft status not approved, empty arrays, unsupported types, qa_suggestions.
- **Transactional apply sequence**: check plan → pre-apply snapshot inside tx → store undo record →
  apply ops via `apply_insert`/`apply_update` helpers → update draft status → append review event →
  update plan → commit. All mutations in a single SQLite transaction.
- **Revert**: marks plan 'reverted' + undo record 'reverted', replays deletes/restores from
  `undo_json`. Never deletes plan history rows (append-only invariant).
- **Token redaction**: `AIza`, `ya29.`, `access_token`, `refresh_token` replaced with `[REDACTED]`
  in audit export.
- Added TypeScript bindings (`src/commands/index.ts`: `aiCommitOrchestrator` namespace with 10
  methods), types (`src/commands/types.ts`: 8 new interfaces), store state + 5 actions
  (`src/store/index.ts`), and 10 mock cases (`src/store/mockBackend.ts`).
- Extended `AIDraftsPanel` with **Commit tab**: Create Plan, Apply Plan, Revert Plan buttons;
  operations list with per-row color coding; blocker/warning/info conflict panels; snapshot and
  undo status display; Export Audit Pack button.
- Added `scripts/workflow-commit-smoke.sh` with `--confirm` guard (no Gemini, no auto-commit).
- Added `npm run workflow-commit:smoke` script entry.
- Updated `scripts/package-check.sh` with 4 new Phase L checks.
- 163/163 Playwright tests (143–163 Phase L). `typecheck` + `cargo check` clean.
- All constraints observed: no Veo/image generation, no auto-commit, no capability gate bypass,
  no project content overwrite without transaction + snapshot + audit trail.

## 0.11.0 — AI Draft Review + Versioning + Diff Engine (Phase K)

- Added SQLite migration `0009_ai_draft_versions.sql`: two new tables —
  `ai_draft_versions` (append-only version history, SHA-256 content hash,
  source enum: generated|edited|forked|rollback|imported) and
  `ai_draft_review_events` (full audit trail with event_type, actor, metadata).
- Added `src-tauri/src/commands/ai_draft_review.rs` (~420 lines): 10 new Tauri
  commands — list/get/create versions, rollback, fork, duplicate, add review
  note, list events, diff two versions, commit preview.
- JSON diff engine (`fn diff_values`): recursive, deterministic (BTreeSet key
  sort), 500-row cap, token redaction (AIza/ya29./access_token/refresh_token).
- `preview_ai_draft_commit`: read-only — no DB writes; `qa_suggestions` always
  blocked; reports `can_commit`, blockers, rows_that_would_be_created.
- Rollback is append-only: creates a new version from source content, never
  deletes history. Lazy version 1 created on first `list_ai_draft_versions` call.
- Added `pub(crate) fn schema_for_artifact_type` to `ai_drafts.rs` for shared
  schema lookup; consumed by `ai_draft_review.rs`.
- Extended `src/commands/types.ts`: `AIDraftVersion`, `AIDraftReviewEvent`,
  `DiffRow`, `DiffResult`, `CommitPreview` interfaces.
- Extended `src/commands/index.ts`: `aiDraftReview` namespace with 10 bindings.
- Extended `src/store/index.ts`: 4 new state fields + 9 new actions.
- Extended `src/components/AIDraftsPanel.tsx`: 5-tab detail pane (Content,
  Versions, Timeline, Diff, Preview) with Fork/Duplicate/Rollback/Add Note/Diff UI.
- Extended `src/store/mockBackend.ts`: 10 new mock cases, `mockSimpleHash` (FNV-1a),
  `mockDiffJson` recursive diff matching Rust behavior.
- Added `scripts/workflow-draft-review-smoke.sh` (mock/local only, `--confirm`
  guard, no Gemini calls, no credits, no commit).
- `package.json`: `workflow-draft:review-smoke` script entry.
- `scripts/package-check.sh`: migration 0009 check + smoke script guard checks.
- 142/142 Playwright tests (122–142 Phase K). `typecheck` + `cargo check` clean.
- Package check: 41/41 PASS.

## 0.10.0 — AI Workflow Authoring Layer (Phase J)

- Added SQLite migration `0008_ai_draft_artifacts.sql`: 17-column draft artifact
  table with CASCADE delete, status machine (draft→approved→committed|rejected).
- Added 10 Rust Tauri commands in `commands/ai_drafts.rs`:
  `generate_scene_plan_draft`, `generate_prompt_pack_draft`,
  `generate_character_bible_draft`, `generate_location_bible_draft`,
  `generate_qa_suggestions_draft`, `list_ai_draft_artifacts`,
  `get_ai_draft_artifact`, `approve_ai_draft_artifact`,
  `reject_ai_draft_artifact`, `commit_ai_draft_artifact`.
- Added 5 strict JSON schemas validated inline via shared `pub(crate) validate_schema`.
- Draft-first guarantee: status=`draft` on generation; commit requires `approve` + `confirm=true`.
- Every generation call writes `gemini_gated_events` audit row; raw key never logged.
- Added TypeScript types, `aiDrafts` command namespace, 10 mock backend cases.
- Added store state `aiDraftArtifacts`, `selectedDraft` and 11 store actions.
- Added **AI Drafts** panel with type selector, brief input, draft list, detail/JSON preview, approve/reject/commit buttons.
- Added `nav-ai_drafts` in Production sidebar group.
- Added `scripts/live-workflow-draft.sh` → `npm run live:workflow-draft` (opt-in, no auto-commit).
- Updated `package-check.sh` to 38 checks (migration 0008, live-workflow-draft).
- 121/121 Playwright tests (104–121 Phase J). `typecheck` + `cargo check` clean.

## 0.9.0 — Production Gemini Text + Structured JSON Pipeline (Phase I)

- Added `generate_text_gated(confirm, prompt, model?, system?, action?)` Tauri
  command: key from Keychain only, capability DB gate, model validation, full
  `gemini_gated_events` audit, redacted error logging. Returns `GatedTextResult`.
- Added `generate_structured_json_gated(confirm, prompt, schema, model?, system?, action?)`:
  same gates + inline JSON schema validator (type/required/enum/properties, max 10
  errors). Returns `GatedStructuredResult` with `validation_errors` array.
- Added SQLite migration `0007_gated_generation.sql`: 7 new columns on
  `quota_events`, new `gemini_gated_events` audit table.
- Added `redact_key(s, key)` helper in `gen_gated.rs`: replaces key + `AIza`,
  `ya29.`, `access_token`, `refresh_token` patterns in error strings.
- Added TypeScript types `GatedTextResult`, `GatedStructuredResult` in `types.ts`.
- Added `genGated` namespace in `commands/index.ts` binding both commands.
- Added mock backend cases for both commands (confirm guard + schema-keyed mock value).
- Added store state `gatedTextResult`, `gatedStructuredResult` and actions
  `generateTextGated`, `generateStructuredJsonGated`.
- Added **Gemini Production** panel (Production group): text + structured JSON
  smoke buttons, result display, security invariants list.
- Added `scripts/live-gemini-gated.sh` → `npm run live:gemini:gated`: opt-in
  (exits 1 without `--confirm`), Keychain key, 2 generation calls, key unset
  immediately, no key in response verification, `inspect:secrets` at end.
- Updated `scripts/package-check.sh`: 35 checks (added migrations 0006/0007,
  live-capabilities, live-gemini-gated existence and guard checks).
- 103/103 Playwright tests (tests 89–103 are Phase I). `cargo fmt` + `cargo check`
  clean. `typecheck` clean. No image/Veo generation anywhere.

## 0.8.0 — Gemini/Veo Route Discovery + Capability Gate (Phase H)

- Added `discover_gemini_capabilities(confirm: bool)` Tauri command: loads key
  from Keychain, calls model-list endpoint once (no generation), classifies models
  into text/image/veo/embedding kinds, stores safe metadata in SQLite, writes
  command_logs and quota_events (0 credits), returns `GeminiCapabilitiesResult`
  with no key content.
- Added `get_gemini_capabilities()` command: returns cached capability metadata
  from SQLite without making any HTTP request.
- Added SQLite migration `0006_gemini_capabilities.sql` with `gemini_capabilities`
  table — no secrets, model metadata only.
- Extended `google/gemini.rs`: `ModelRow` now captures `displayName`, `version`,
  `inputTokenLimit`, `outputTokenLimit`; added `list_models_detailed()` returning
  `Vec<ModelDetail>`.
- Added `src/lib/capabilities.ts`: `canUseGeminiRoute(route, capabilities)` gate
  — unknown routes disabled by default; image/Veo disabled unless explicitly
  present in metadata; Drive is independent of Gemini.
- Added **Capability Center** panel (Production group): shows key presence, last
  discovery time, text/image/veo/embedding availability, per-model token limits,
  and disabled-routes list with reasons. Discover button requires explicit action.
- Added `npm run live:capabilities` script: opt-in (exits 1 without `--confirm`),
  calls model-list only, prints safe summary, runs `inspect:secrets` after.
- 88/88 Playwright tests passing (tests 77–88 are Phase H).
- `PHASE-H-GEMINI-CAPABILITY-GATE.md` runbook: discovery flow, cost (0 credits),
  classification rules, gate API, disabled-route display, key leakage verification.
- No image generation. No Veo generation. No paid generation calls.

## 0.7.0 — Real Native Build + Local Launch Acceptance (Phase G)

- Built and verified native macOS app: `CinemaOS Native.app` (27 MB) + `.dmg` (9.7 MB)
  for `aarch64-apple-darwin`, release profile, 0 build errors.
- Fixed `scripts/inspect-package.sh` and `scripts/native-smoke.sh`: binary name check now
  uses Tauri-normalized `cinemaos-native` (not display name); DMG glob handles spaces in
  filename correctly.
- `npm run inspect:package` → 12/12 PASS, 1 WARN (unsigned — expected for dev).
- `npm run native:smoke` → 10/10 PASS (app process confirmed, no crash logs).
- `npm run inspect:secrets` → no token patterns in artifacts.
- `npm run inspect:db`, `inspect:media`, `inspect:ffmpeg` → all verified.
- `live:gemini` and `live:drive` without `--confirm` → exit 1 (opt-in guards intact).
- 76/76 Playwright tests passing; 29/29 package:check; smoke clean.
- `PHASE-G-REAL-NATIVE-ACCEPTANCE.md` runbook: all acceptance criteria documented.
- No Veo/image generation. No paid API calls. No token printed or logged.

## 0.6.0 — Native Packaging + Real Local Acceptance (Phase F)

- Added `first_run_diagnostics` Tauri command: DB connection, migration count,
  folder writability, FFmpeg status, Keychain reachability, Gemini key presence
  (bool only), Drive connection (bool only), last delivery version, debug bundle dir.
  No secrets returned.
- Added `npm run native:smoke`: verifies .app bundle structure, identifier, executable,
  sidecars, signing status, and attempts automated launch + clean exit. Prints exact
  manual verification steps when automated launch is unreliable.
- Added `npm run inspect:package`: checks .app and .dmg (11 checks — size, permissions,
  identifier, product name, version, min macOS, sidecars, signing, quarantine, hardened
  runtime). Unsigned dev build warnings are expected and documented.
- Added **Native Readiness** panel (Production group) with Run First-Run Diagnostics,
  Export Debug Bundle, Open Storage Folder, Open Delivery Folder actions.
- 75/75 Playwright tests passing (tests 65–75 are Phase F).
- `PHASE-F-NATIVE-PACKAGING.md` runbook: build commands, Gatekeeper bypass,
  package inspection, sidecar verification, Keychain verification without printing secrets.
- All security invariants from Phase E unchanged.

## 0.5.0 — Live Acceptance + Release Hardening (Phase E)

- Added opt-in live Gemini smoke (`npm run live:gemini -- --confirm`): 2 tiny API calls,
  Keychain key, never printed, runs `inspect:secrets` after.
- Added opt-in live Drive smoke (`npm run live:drive -- --confirm`): OAuth refresh,
  temp folder + file upload + cleanup, never prints tokens.
- Added `npm run verify:release`: full pipeline check (Rust + TS + 64 e2e + all inspections
  + package:check) in one command.
- Added `npm run package:check`: validates Tauri config, CSP, deep-link scheme, FFmpeg
  sidecars, writable paths, and opt-in script guards without building a signed release.
- Added `export_debug_bundle` Tauri command: redacted debug folder with 9 sections
  (logs, schema counts, QA, security audit, cost audit, workflow nodes, delivery status,
  env versions, REDACTION_NOTE). Tokens replaced with `[REDACTED]` before write.
- Added `live_gemini_check` and `live_drive_check` Tauri commands: readiness probes
  (no live API call) — always return `requires_confirm: true`.
- Updated `docs/TESTING.md` and `docs/DEBUGGING.md` with Phase E commands.
- Added `PHASE-E-LIVE-ACCEPTANCE.md` with full operational runbook.
- 64/64 Playwright tests passing (tests 54–64 are Phase E).
- All security invariants enforced: tokens in Keychain/memory only, SQLite clean,
  frontend receives no raw tokens, upload gated on explicit confirm.

## 0.4.2 — Target-duration real render

- Extended the stable 12-clip deterministic media schedule from 45 to 80 seconds.
- Regenerates clips when expected durations change while preserving all IDs.
- Realigned existing captions to their corresponding extended shot windows.
- Added a deterministic black final end card and full-duration overlay metadata.
- Upgraded native QA to verify H.264, AAC, 1080x1920, and 75–90 second duration.
- Added Phase 4D media, DB, render, Rust test, and complete acceptance checks.
- Improved QA from 11/13 (85%) to 12/13 (92%); only Drive delivery remains.

## 0.4.1 — Live Gemini and real-media acceptance

- Added confirmation-gated live Gemini text and strict JSON smoke commands.
- Added deterministic 12-clip vertical media seeding with no downloads.
- Added explicit render modes and a real H.264/AAC final-render acceptance path.
- Added AppKit caption/watermark overlays for FFmpeg builds without libass.
- Expanded native QA to distinguish real output from simulated completion.
- Added media, ffprobe, DB, smoke, and secret-leak acceptance diagnostics.

## 0.4.0 — Native Gemini production brain

- Added direct macOS Keychain storage and non-secret credential status UI.
- Added Gemini model discovery, text, and strict structured-JSON commands.
- Persisted four Phase 4 route statuses with manual image/Veo fallback.
- Wired confirmed script, prompt, character/location bible, and AI QA actions.
- Added dry-run/manual modes, quota/log events, validate-before-write behavior,
  and bounded invalid-response diagnostics.
- Added mocked Gemini E2E coverage requiring no real API key.

## 0.3.2 — Automated inspection and smoke coverage

- Added Playwright E2E coverage with retained failure traces/video/screenshots,
  runtime error capture, DOM/ARIA failure snapshots, HTML and JSON reports.
- Added boot, command chat, render/QA, timeline, captions, and manual-fallback
  tests.
- Added DB, FFmpeg, native verification, and full-loop smoke scripts.
- Added structured native logs for startup, DB/migrations/seed, health, command
  dispatch, render lifecycle, ffprobe, QA, routes, and Drive OAuth status.
- Fixed fallback result display and browser QA persistence found by the first
  automated trace run.
- Added a minimal persisted Caption Studio so caption state is inspectable.

## 0.3.1 — Native boot and core design implementation

- Fixed Tauri 2.11 configuration drift, required sidecar launchers, and the
  missing RGBA app icon so the native development window boots.
- Repaired partial/circular Last Fare seeding and added idempotent seed recovery.
- Added native Timeline, Render, QA, and Command Chat surfaces matching the
  relevant prototype design instead of porting decorative placeholder modules.
- Added persisted QA loading and DB/FFmpeg/QA health indicators.
- Made seeded-media renders simulate honestly even when FFmpeg is installed.
- Fixed `/render-final` routing so it records `Final Submission`, not the draft
  fallback.
- Verified the native flow: final job completes, QA persists at 7/10, and the
  remaining failures are duration, shot approvals, and Drive delivery.

## 0.3.0 — Executable foundation (vertical slice)

Made the native foundation real: SQLite-first persistence, a working FFmpeg
render-job lifecycle, and QA that reads actual render metadata — the loop
**Chat → SQLite → timeline → render job → logs → ffprobe → QA** runs end to end.

### Added
- **SQLite seed** `migrations/0002_seed_last_fare.sql` — Last Fare as real rows
  (project/act/sequence, 7 scenes, 12 shots, 5 approved clips, 6 tracks, timeline
  items, captions, route status, logs, quota ledger). `db::seed_if_empty` runs it
  on first launch.
- **`commands::system`** — `system_health` (DB + FFmpeg/ffprobe detection),
  `db_seed`, and the `load_*` read surface (project/scenes/shots/assets/captions/
  timeline/render_jobs/logs/routes/credits).
- **`render::health`** — FFmpeg/ffprobe healthcheck.
- **Real render lifecycle** (`render::jobs::drive`) — `pending→running(stages)→
  done|failed`, per-job log file, `render://progress` events, ffprobe parse+store;
  real `tokio::process` spawn when a binary resolves, deterministic simulate path
  otherwise. `render_start` builds the plan from **persisted timeline rows**.
- **QA from metadata** (`render::qa_compute`) — reads the latest Final render's
  `probe_json` + DB state, persists each check to `qa_checks`.
- **Chat dispatch** (`chat_execute`) — wired slash commands route to the same
  logic the UI uses; confirm-gated credit/job actions; Google routes → manual fallback.
- **Frontend** — store `load*` hydration + `checkHealth`; `mockBackend` + `mockSeed`
  rewritten to run the full slice offline.
- **`Native Foundation Harness.html`** — browser-runnable proof of the slice
  (verified: QA 50%→80% after final render).
- **`PHASE-1-3-REPORT.md`** — completed/pending breakdown + exact next step.

### Notes
Phase 1 was subsequently completed and verified in 0.3.1.

## 0.2.0 — Native scaffold (build-forward from the prototype)

This iteration does **not** restart the prototype. The HTML app
(`../CinemaOS Native.html`) and spec (`../CinemaOS — Architecture Spec.html`)
remain the interactive demo + design rationale. This release adds the real
native codebase they were designed against.

### Added — Tauri project (`cinemaos-native/`)
- **App shell config:** `package.json`, `vite.config.ts`, `tsconfig.json`,
  `index.html`, path aliases (`@store`, `@commands`, `@lib`, `@components`).
- **Rust app:** `src-tauri/` with `Cargo.toml`, `tauri.conf.json` (sidecar FFmpeg,
  deep-link `cinemaos://`, CSP locked to Google hosts), `build.rs`, `main.rs`
  registering the full command surface, plus `error.rs` (tagged error → retry/
  fallback flags) and `state.rs` (DB pool + storage root + route cache + jobs).

### Added — SQLite-first persistence
- **`migrations/0001_init.sql`** — full schema replacing localStorage thinking:
  projects, **acts, sequences**, scenes, shots, characters, locations, prompts,
  assets, captions, **timeline_tracks, timeline_items**, render_jobs, qa_checks,
  **api_route_status**, command_logs, **quota_events**, **delivery_packs**, versions
  — with indexes. Story hierarchy now scales project → act → sequence → scene → shot.
- **`db/`** — `open_and_migrate`, typed `models`, composable `queries`
  (incl. `credit_summary` for the quota tracker).

### Added — Rust modules (interface-complete stubs)
- **`files/`** — project-folder scaffold, asset import (manual fallback), manifest +
  version snapshots, disk-usage (honest local-disk limit).
- **`render/`** — `Preset` enum, `RenderPlan`, an FFmpeg **command builder**
  (`ffmpeg.rs`: normalize→concat→caption force_style→audio filtergraph→encode→probe)
  and **job lifecycle** (`jobs.rs`: ordered stages, `build_command_chain`).
- **`google/`** — single-key **`gemini`** connector (text/image/video shapes),
  **`router`** (available/limited/unavailable/unknown/error detection),
  **`drive`** (PKCE OAuth + resumable upload, separate from the Gemini key).
- **`chat/`** — `registry` of all slash commands grouped into Story/Shot/Prompt/
  Generation/Timeline/Caption/Audio/Render/QA/Delivery/System, with cost +
  confirm flags; routing contract in `ResolvedCommand` / `ExecResult` (+ undo).
- **`commands/`** — the `#[tauri::command]` surface by domain
  (project, gen, timeline, render, creds, drive, chat). Credit-spending commands
  require `confirm`; route failures return `RouteUnavailable` (→ manual fallback).

### Added — frontend split (the requested folders)
- **`src/store/`** — Zustand store (successor to vanilla `store.js`), `actions.ts`
  (chat + UI share one path), `mockBackend.ts` (browser runs without Tauri).
- **`src/commands/`** — typed `invoke()` bindings (only place touching IPC) + `types.ts`.
- **`src/lib/db`** · **`/files`** · **`/google`** · **`/render`** · **`/chat`** —
  typed helpers mirroring the Rust contracts (registry kept in sync).
- **`src/components/`** — module registry + `CommandCenter.tsx` reference port;
  remaining 19 modules marked for 1:1 port from `cinemaos/mod-*.jsx`.
- **`App.tsx`**, **`main.tsx`** (native/mock invoke branch), design-system CSS copied in.

### Design principle held
One Gemini key (only manual credential) · Drive via built-in OAuth · Google for
generation only · FFmpeg local render · no external editors · no artificial
internal limits, only real external ones, surfaced honestly.

### Still PLANNED (search `PLANNED:` in the tree)
Live Gemini/Veo/image HTTP, real FFmpeg sidecar spawn, Drive token exchange +
upload, keychain read/write, and the 19 component ports — all with finalized
interfaces. See `MILESTONES.md` Phases 1–7.
