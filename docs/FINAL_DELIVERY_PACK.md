# CinemaOS Native — Final Delivery Pack

## Identity

| Field | Value |
|-------|-------|
| Project | `last_fare_ep1` |
| HEAD | `f17f382` |
| Phase | BI — Final Delivery Pack + Post-Ship Verification Lock |
| Tag | `phase-bi-final-delivery-post-ship-verification` |
| Date | 2026-06-17 |
| Ship status | **READY FOR LOCAL DELIVERY ✓** |
| Distribution | **LOCAL ONLY — DO NOT PUSH TO GITHUB** |

---

## Final Movie Artifact

| Artifact | Path | Size | Status |
|----------|------|------|--------|
| Final render | `/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4` | 2.2 MB | PRESENT ✓ |
| FFprobe metadata | `/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.ffprobe.json` | 4.3 KB | PRESENT ✓ |
| Caption SRT | `/Users/user/CinemaOS/projects/last_fare_ep1/captions/export.srt` | 158 B | PRESENT ✓ |

### Render Specs

| Field | Value |
|-------|-------|
| Codec | H.264 |
| Resolution | 1080×1920 (portrait/vertical) |
| Duration | 80.04 seconds (~1m 20s) |
| Bitrate | ~230 kbps |
| File size | 2,297,692 bytes (2.2 MB) |
| Render tool | FFmpeg 8.0.1 |
| QA score | 92% (12/13 checks, `final_done=true`) |
| Shots approved | 12/12 |

---

## App Bundle Artifacts

| Artifact | Path | Size | Tracked in git |
|----------|------|------|----------------|
| macOS .app bundle | `src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app` | 27 MB | NO (gitignored) |
| macOS .dmg installer | `src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg` | 9.7 MB | NO (gitignored) |
| Release binary | `src-tauri/target/aarch64-apple-darwin/release/cinemaos-native` | 27 MB | NO (gitignored) |
| Frontend dist | `dist/` | 2.4 MB | NO (gitignored) |

---

## QA State

| Field | Value |
|-------|-------|
| QA score | 92% (12/13) |
| Shots approved | 12/12 |
| `final_done` | true |
| `real_render` | true |
| Database | `/Users/user/CinemaOS/cinemaos.db` (1.0 MB, healthy) |

---

## Known Skips

- 2 E2E tests skipped in browser-mode Playwright (palette/native Tauri-only — expected)
- Audio mixing (music/SFX/VO) — deferred, not blocking local ship
- 1 QA check deferred — not blocking

---

## Deferred Items

- macOS notarization / Gatekeeper signing (requires Apple Developer account)
- App Store distribution (intentionally excluded)
- Auto-update channel (intentionally excluded)
- Audio music/SFX/VO mixing (manual follow-up)
- CI/CD pipeline (intentionally excluded)

---

## Manual Delivery Instructions

### Step 1 — Verify artifacts

```bash
# Verify final movie
ls -lh /Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4
ls -lh /Users/user/CinemaOS/projects/last_fare_ep1/captions/export.srt

# Verify app bundle
ls -lh "src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg"
```

### Step 2 — Install app (macOS)

```bash
# Mount DMG
open "src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg"
# Drag CinemaOS Native.app to Applications
# Right-click → Open (to bypass Gatekeeper on unsigned build)
```

### Step 3 — Deliver movie

```bash
# Copy final render + captions to delivery destination (manual, no automation)
cp /Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4 <delivery-destination>/
cp /Users/user/CinemaOS/projects/last_fare_ep1/captions/export.srt <delivery-destination>/
```

---

## Safety Notes

- **Do not push to GitHub.** Local-only distribution.
- **Do not auto-upload the .dmg/.app or final.mp4.** Manual delivery only.
- **Do not expose API keys or tokens.** Gemini key stays in local keychain.
- **Do not run generation automation.** All generation/upload/publish buttons are intentionally disabled.
