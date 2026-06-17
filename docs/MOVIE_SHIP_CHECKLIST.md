# CinemaOS Native — Movie Ship Checklist

## Project: `last_fare_ep1`

Status as of Phase BH (2026-06-17): **READY FOR LOCAL SHIP ✓**

---

## Project Readiness

- [x] Project `last_fare_ep1` exists in database (`cinemaos.db`, 1 project)
- [x] Project seed is healthy (12 shots loaded)
- [x] Database is writable (`/Users/user/CinemaOS/cinemaos.db`)
- [x] Storage root accessible (`/Users/user/CinemaOS/`)

---

## Media Readiness

- [x] 12 seed clips present in `media/seed/`
  - `01_S1-01.mp4` through `12_S7-03.mp4`
- [x] FFmpeg 8.0.1 available (`/opt/homebrew/bin/ffmpeg`)
- [x] FFprobe 8.0.1 available (`/opt/homebrew/bin/ffprobe`)
- [ ] Audio music tracks mixed in — `audio/music/` is empty (deferred, not blocking)
- [ ] Audio SFX mixed in — `audio/sfx/` is empty (deferred, not blocking)
- [ ] Voice-over mixed in — `audio/vo/` is empty (deferred, not blocking)
- [x] Clip normalization folder present (`clips/norm/`)

---

## Timeline / Captions Checklist

- [x] 8 timeline items rendered in app (`timeline-item` count = 8)
- [x] 4 caption preset chips present in Caption module (`cap-preset-chip` count = 4)
- [x] SRT export present: `captions/export.srt` (3 dialogue captions, 158 bytes)
  - "One more." @ 00:15
  - "Pier 9. The old loading row." @ 00:28
  - "You work late often?" @ 00:42

---

## Render Checklist

- [x] `final.mp4` exists: `renders/final/final.mp4`
- [x] File size: 2.2 MB (2,297,692 bytes)
- [x] Codec: H.264
- [x] Resolution: 1080×1920 (portrait vertical)
- [x] Duration: 80.04 seconds (~1m 20s)
- [x] Bitrate: ~230 kbps
- [x] FFprobe metadata present: `renders/final/final.ffprobe.json`
- [x] Render produced by FFmpeg (real render, not placeholder)
- [x] `final_done = true` in QA state

---

## QA Checklist

- [x] QA score: 92% (12/13 checks passed)
- [x] 12/12 shots approved
- [x] QA module reachable at `nav-qa` → `qa-module`
- [x] `qa-compliance` element visible
- [x] 1 QA check deferred (non-blocking for local ship)
- [x] `npm run qa:all -- --confirm` passes (12 passed, 0 failed, 2 skipped)

---

## Delivery Pack Checklist

- [x] Submission Pack module reachable at `nav-submission` → `submission-pack-studio`
- [x] Process Note module reachable at `nav-process` → `process-note-studio`
- [x] Delivery Panel reachable at `nav-delivery` → `delivery-panel`
- [x] Visual Look Studio reachable at `nav-visual` → `visual-look-studio`
- [x] Audio Studio reachable at `nav-audio` → `audio-studio`
- [ ] Delivery pack auto-upload — intentionally disabled (local-only)
- [ ] Submission upload — intentionally disabled (local-only)

Manual delivery action: copy `renders/final/final.mp4` + `captions/export.srt` to delivery destination.

---

## Local Install / Build Checklist

- [x] `npm run typecheck` — clean
- [x] `npm run package:check` — ≥620 passed, 0 failed
- [x] `npm run build` — SUCCESS (tsc + vite, 788ms, 2.4 MB dist)
- [x] `npm run tauri:build` — SUCCESS (prior session 2026-06-13)
  - `.app` bundle: 27 MB (not signed)
  - `.dmg` installer: 9.7 MB
- [x] All smoke scripts pass (0 failures across all phases AX–BH)
- [x] Full E2E suite: 1028+ passed, 2 skipped (Tauri-only), 0 failed

---

## Security Checklist

- [x] No `generateVideo` / `runVeo` / `queueVeo` in frontend
- [x] No `autoUpload` / `autoPublish` / `autoSync` in frontend
- [x] No `autoCommit` / `git push` / `gh pr create` in frontend
- [x] No hardcoded `AIzaSy` / `sk-` / `client_secret` / tokens in frontend
- [x] No `openExternal` / `shell.open` / `spawnEditor` in frontend
- [x] No `bypassGate` / `forceCapability` / `skipGate` in frontend
- [x] All generation/upload/publish buttons are `disabled` in browser mode
- [x] OAuth tokens never surfaced in UI
- [x] No `.github/workflows/` directory
- [x] `src-tauri/target/` fully gitignored (0 tracked files)
- [x] `dist/` fully gitignored (0 tracked files)
- [x] No transient QA reports tracked in git

---

## Handoff Checklist

- [x] `docs/OPERATOR_HANDOFF.md` — complete
- [x] `docs/FINAL_PACKAGE_MANIFEST.md` — complete
- [x] `docs/NATIVE_BUILD_MANIFEST.md` — complete
- [x] `docs/LOCAL_INSTALL_CHECKLIST.md` — complete
- [x] `docs/BUILD_ARTIFACT_INVENTORY.md` — complete
- [x] `docs/NATIVE_ARTIFACT_INVENTORY.md` — complete (this phase)
- [x] `docs/MOVIE_SHIP_CHECKLIST.md` — complete (this phase)
- [x] `CHANGELOG.md` — up to date through 0.59.0
- [x] All phase tags present from `phase-ax-release-candidate-lock` through `phase-bh-movie-ship-lock`

---

## Exact Next Manual Actions (if needed)

1. **Local install**: Mount `CinemaOS Native_0.2.0_aarch64.dmg` → drag to Applications → right-click Open (bypass Gatekeeper)
2. **First launch**: App opens to Command Center, all 29 modules available
3. **Render delivery**: Manually copy `renders/final/final.mp4` + `captions/export.srt` to delivery destination
4. **Audio**: Add music/SFX/VO files to `audio/music/`, `audio/sfx/`, `audio/vo/` before mixing pass

---

## Deferred Items

- Audio mixing (music/SFX/VO) — no blocking dependency, tracked as deferred
- macOS notarization / Gatekeeper signing — out of scope for local ship
- App Store distribution — intentionally excluded
- Remote sync / publish automation — intentionally excluded
