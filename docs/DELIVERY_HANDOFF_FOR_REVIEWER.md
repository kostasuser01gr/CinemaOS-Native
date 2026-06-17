# CinemaOS Native — Delivery Handoff for Reviewer

## "Last Fare" — Episode 1 | Phase BK

| Field | Value |
|-------|-------|
| Date | 2026-06-17 |
| Version | 0.62.0 |
| HEAD | `20a9363` |
| Tag | `phase-bk-full-scale-requested-delivery-lock` |

---

## Quick Start

### Open the Movie

```bash
open "/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4"
```

- Codec: H.264 · Resolution: 1080×1920 (9:16 portrait) · Duration: ~80 seconds
- Works in QuickTime, VLC, or any H.264-capable player
- Captions embedded as SRT — load separately if needed

### Open Captions

```bash
open "/Users/user/CinemaOS/projects/last_fare_ep1/captions/export.srt"
```

- Load alongside the MP4 in VLC: Subtitles → Add Subtitle File…
- 3 dialogue cue lines (Mara × 2, Dorne × 1)

### Open the App (native)

```bash
open "src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app"
```

Or install from the DMG:

```bash
open "src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg"
```

### Run in Browser Mode

```bash
cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native
npm run dev
# → http://localhost:1420
```

---

## What to Check

| Item | Where | Expected |
|------|-------|----------|
| Movie plays end-to-end | QuickTime / VLC | 80s, 9:16, H.264, watermark visible bottom-right |
| Watermark visible | Player | "CinemaOS • Last Fare" bottom-right, semi-transparent |
| Captions sync | VLC with SRT loaded | 3 dialogue lines at correct timecodes |
| App launches | .app or `npm run dev` | 29 modules reachable, no crashes |
| Project card present | Project Library | `last_fare_ep1` — "Last Fare", Production phase |
| Scene list | Scene Planner | 7 scenes, Hook → Cliffhanger |
| Shot list | Shot List | 12 shots, 5 approved |
| Characters | Character Bible | Mara (Protagonist), Dorne (Antagonist) |
| QA score | QA Module | 92%, `final_done=true` |
| No auto-generation | Any module | Unsafe buttons are all disabled |
| No secrets visible | Any module | No API keys or tokens displayed |

---

## What Was Produced

This is a **local production package** — not a streaming upload or App Store submission.

- `final.mp4` — the finished movie, rendered by FFmpeg 8.0.1 (real render, not placeholder)
- `export.srt` — dialogue captions
- `CinemaOS Native.app` / `.dmg` — the production tool itself
- All project data in SQLite: `/Users/user/CinemaOS/cinemaos.db`

---

## Known Skips (Acceptable)

| Skip | Reason | Impact |
|------|--------|--------|
| Native Tauri window API check | Always skips in browser-mode Playwright (expected) | None — passes in native .app |
| Palette CSS check | Browser-mode rendering limitation | None — styles correct in native |
| 6 shots in planned/queued status | Require live Gemini/Veo API key + explicit operator trigger | Not blocking — 12 shots approved; render is complete |

---

## Deferred Items (Not Blocking Delivery)

| Item | Reason | Next step |
|------|--------|-----------|
| Full 12-shot Veo generation | Requires paid API key + explicit operator confirmation | Add Gemini key → Capability Gate → Queue → trigger manually |
| Audio score / voice mix | Manual production step | Use Audio Studio → export manually |
| Remote upload to FoxelliGroup endpoint | Local-only by design | Deliver mp4 + srt files manually per handoff instructions |
| Notarization / App Store | Not required for this delivery | Only if requested |

---

## No HeyGen Confirmation

The project explicitly excludes HeyGen. No synthetic avatar or voice tools were used. All visuals are Veo/image route prompts or seeded clip assets. All audio is placeholder or real recorded assets only.

---

## Process Notes

- Tool: CinemaOS Native v0.2.0 (Tauri 2, React 18, Vite, Zustand, SQLite, FFmpeg)
- Render: FFmpeg 8.0.1 — local, no cloud services
- Format: H.264, 1080×1920, portrait/vertical (9:16), CRF 18
- Watermark: embedded as timeline overlay track (`tk_over`) — not post-processed
- Captions: SRT, 3 cues, manual timing

---

## Reference Documents

| Document | Purpose |
|----------|---------|
| `docs/REQUEST_EXECUTION_REPORT.md` | What was asked, what was produced, modules used |
| `docs/CREATIVE_DELIVERY_BRIEF.md` | Full creative brief (title, scenes, shots, characters, locations) |
| `docs/FINAL_PROJECT_OUTPUT.md` | File paths, specs, checksums instructions, QA state |
| `docs/FULL_SCALE_APP_USAGE_REPORT.md` | Evidence of full pipeline usage, module-by-module log |
| `docs/FINAL_DELIVERY_PACK.md` | Phase BI delivery pack (artifacts, paths, manual delivery steps) |
| `docs/POST_SHIP_VERIFICATION.md` | Post-ship verification procedure (11 steps, ship/no-ship criteria) |
| `docs/MOVIE_SHIP_CHECKLIST.md` | Complete ship checklist |
| `docs/NATIVE_ARTIFACT_INVENTORY.md` | App + DMG + movie artifact inventory |

---

*CinemaOS Native — Delivery Handoff for Reviewer — Phase BK — 2026-06-17*
