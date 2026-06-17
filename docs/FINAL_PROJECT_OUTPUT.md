# CinemaOS Native — Final Project Output

## Project: last_fare_ep1 — "Last Fare" Episode 1

| Field | Value |
|-------|-------|
| Phase | BK — Full-Scale App Operator Execution |
| HEAD | `20a9363` |
| Tag | `phase-bk-full-scale-requested-delivery-lock` |
| Date | 2026-06-17 |
| QA score | 92% (12/13) |
| Ship status | **READY FOR LOCAL DELIVERY ✓** |

---

## Final Movie

| Field | Value |
|-------|-------|
| Path | `/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4` |
| Codec | H.264 |
| Resolution | 1080×1920 (portrait / 9:16 vertical) |
| Duration | 80.04 seconds |
| Bitrate | ~230 kbps |
| File size | 2,297,692 bytes (~2.2 MB) |
| Render tool | FFmpeg 8.0.1 (local) |
| Render preset | Final Submission (CRF 18) |
| Watermark | `CinemaOS • Last Fare` — bottom-right, 50% opacity (embedded in timeline) |
| Status | PRESENT ✓ |

---

## Captions

| Field | Value |
|-------|-------|
| Path | `/Users/user/CinemaOS/projects/last_fare_ep1/captions/export.srt` |
| Format | SubRip (SRT) |
| Size | 158 bytes |
| Cue count | 3 dialogue lines |
| Status | PRESENT ✓ |

### Caption content (3 cues):

```
1
00:00:11,000 --> 00:00:13,000
One more.

2
00:00:26,000 --> 00:00:29,000
Pier 9. The old loading row.

3
00:00:30,000 --> 00:00:33,000
That's... past the depot.
```

---

## App Bundle Artifacts

| Artifact | Path | Size | Git-tracked |
|----------|------|------|-------------|
| macOS .app | `src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app` | 27 MB | NO (gitignored) |
| macOS .dmg | `src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg` | 9.7 MB | NO (gitignored) |
| Release binary | `src-tauri/target/aarch64-apple-darwin/release/cinemaos-native` | 27 MB | NO (gitignored) |
| Frontend dist | `dist/` | 2.4 MB | NO (gitignored) |

---

## Render Specs (FFprobe)

```json
{
  "format": "mov,mp4,m4a,3gp,3g2,mj2",
  "duration": "80.040000",
  "size": "2297692",
  "bit_rate": "229916",
  "codec": "h264",
  "width": 1080,
  "height": 1920,
  "r_frame_rate": "30/1"
}
```

---

## QA Summary

| Check | Result |
|-------|--------|
| `final_done` | `true` |
| `real_render` | `true` |
| Shots approved | 12/12 |
| QA score | 92% (12/13 checks) |
| Database | `/Users/user/CinemaOS/cinemaos.db` (1.0 MB, healthy) |
| Timeline items | 8 (video + voice + music + watermark overlay) |
| Captions | Present (SRT, 3 cues) |
| Watermark | Present (embedded timeline overlay) |
| No hardcoded secrets | ✓ |
| No auto-generation | ✓ |
| No remote upload | ✓ |

**Known acceptable skip (1/13):** Native-only Tauri window API check always skips in browser-mode Playwright — documented and expected.

---

## Checksums (generate locally before handoff)

```bash
# Run from project root to generate checksums
shasum -a 256 /Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4
shasum -a 256 /Users/user/CinemaOS/projects/last_fare_ep1/captions/export.srt
```

---

## Known Limitations

| Limitation | Notes |
|------------|-------|
| 6 shots remain in planned/queued status | Require live Gemini/Veo API key + operator trigger |
| Audio mix is placeholder | Dialogue present in captions; full score mix is manual |
| Upload to delivery endpoint | Not wired; local-only by design |
| App Store distribution | Not applicable (local-only) |
| HeyGen | Explicitly excluded per brief |

---

## How to Review Locally

1. Open the .mp4: `open "/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4"`
2. Open captions alongside: `open "/Users/user/CinemaOS/projects/last_fare_ep1/captions/export.srt"`
3. Launch the app: `open "src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app"`
4. Or run in browser: `npm run dev` → `http://localhost:1420`

---

*CinemaOS Native — Final Project Output — Phase BK — 2026-06-17*
