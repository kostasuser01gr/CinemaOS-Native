# CinemaOS Native — Native Artifact Inventory

## Build Identity

| Field | Value |
|-------|-------|
| HEAD | `cba1e84` |
| Phase | BH — Movie Ship Lock |
| Tag | `phase-bh-movie-ship-lock` |
| Date | 2026-06-17 |
| Project | `last_fare_ep1` |
| Distribution | **LOCAL ONLY — DO NOT PUSH TO GITHUB** |

---

## Overall Status: READY ✓

All primary local shipping artifacts are present and verified.

---

## App / Package Artifacts

| Artifact | Path | Size | Tracked in git | Status |
|----------|------|------|----------------|--------|
| macOS .app bundle | `src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app` | 27 MB | NO (gitignored) | PRESENT ✓ |
| macOS .dmg installer | `src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg` | 9.7 MB | NO (gitignored) | PRESENT ✓ |
| Release binary | `src-tauri/target/aarch64-apple-darwin/release/cinemaos-native` | 27 MB | NO (gitignored) | PRESENT ✓ |
| Frontend dist | `dist/` | 2.4 MB | NO (gitignored) | PRESENT ✓ |

Build commands:
```bash
npm run build           # tsc + vite frontend build (788ms)
npm run tauri:build     # tauri build --target aarch64-apple-darwin
```

---

## Movie / Render Artifacts

### Project: `last_fare_ep1`

| Artifact | Path | Size | Status |
|----------|------|------|--------|
| Final render | `/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4` | 2.2 MB | PRESENT ✓ |
| FFprobe metadata | `/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.ffprobe.json` | 4.3 KB | PRESENT ✓ |
| Caption SRT | `/Users/user/CinemaOS/projects/last_fare_ep1/captions/export.srt` | 158 B | PRESENT ✓ |

### Final Render Metadata

| Field | Value |
|-------|-------|
| Codec | H.264 |
| Resolution | 1080×1920 (portrait/vertical) |
| Duration | 80.04 seconds |
| Bitrate | 229,662 bps (~230 kbps) |
| File size | 2,297,692 bytes (2.2 MB) |
| Produced by | `render-real-smoke.sh` via FFmpeg 8.0.1 |

### Seed Media (Source Clips)

12 clips present at `/Users/user/CinemaOS/projects/last_fare_ep1/media/seed/`:

```
01_S1-01.mp4  02_S1-02.mp4  03_S1-03.mp4
04_S2-01.mp4  05_S2-02.mp4  06_S2-03.mp4
07_S3-01.mp4  08_S3-02.mp4  09_S3-03.mp4
10_S4-01.mp4  11_S5-01.mp4  12_S7-03.mp4
```

### Caption Export

3 dialogue captions exported to SRT:
1. `00:15 → 00:17` — "One more."
2. `00:28 → 00:31` — "Pier 9. The old loading row."
3. `00:42 → 00:45` — "You work late often?"

---

## QA State

| Field | Value |
|-------|-------|
| QA score | 92% (12/13 checks passed) |
| Shots approved | 12/12 |
| Final render exists | YES |
| `final_done` | true |
| `real_render` | true |
| Database | `/Users/user/CinemaOS/cinemaos.db` (1.0 MB) |
| Project seed | Healthy (1 project, 12 shots) |

---

## Reports

| Artifact | Path | Tracked in git |
|----------|------|----------------|
| QA report (latest) | `reports/qa/qa-report-latest.md` | NO (gitignored) |
| QA JSON (transient) | `reports/qa/qa-report-*.json` | NO (gitignored) |

---

## Commands Used

```bash
# Render smoke (runs FFmpeg + ffprobe verification)
bash scripts/render-real-smoke.sh

# FFmpeg availability check
bash scripts/inspect-ffmpeg.sh

# QA suite
npm run qa:all -- --confirm

# Frontend build
npm run build

# Native Tauri build
npm run tauri:build
```

---

## Artifact Hygiene

```bash
# Verify no generated artifacts tracked
git ls-files dist/ src-tauri/target/ | wc -l   # → 0

# Clean transient QA reports
rm -f reports/qa/qa-report-*.json
```

---

## Known Limitations

- Unsigned .app triggers Gatekeeper — right-click → Open to bypass on local install
- Audio tracks (`audio/music/`, `audio/sfx/`, `audio/vo/`) are empty — music/VO not mixed into final render
- `clips/norm/` present but normalization pipeline is optional
- QA 92% (1 check deferred — not a blocker for local ship)

---

## Delivery Notes

- **Do not push to GitHub** — local-only distribution
- **Do not auto-upload the .dmg/.app** — manual install only
- **Do not expose API keys or tokens** — Gemini key stays in local keychain only
- Final render is local to `/Users/user/CinemaOS/` — not synced or published automatically
