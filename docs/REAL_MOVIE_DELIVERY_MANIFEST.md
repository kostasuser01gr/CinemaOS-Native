# Real Movie Delivery Manifest — "Last Fare" Episode 1

## Status: BLOCKED — Real AI-Generated Movie Not Yet Produced

**Phase:** BM  
**Date:** 2026-06-17  
**Project:** `last_fare_ep1`

This manifest documents the **intended** delivery once blockers are resolved.
The current `final.mp4` on disk is a seeded placeholder render (FFmpeg concat of
12 solid-colour placeholder clips) — it is NOT the requested AI-generated content.

---

## What Was Requested

- Real Veo-generated video clips, one per shot, queued through CinemaOS generation pipeline
- Clips assembled via CinemaOS render pipeline into a 9:16 H.264 output
- Watermark `CinemaOS • Last Fare` embedded via render module
- Captions exported as SRT
- No HeyGen at any stage

## What Was Delivered

Nothing. The real movie cannot be produced until Blockers 1 and 2 in `REAL_MOVIE_BLOCKERS.md` are resolved.

---

## Existing Placeholder File (NOT the real delivery)

| Field        | Value                                                             |
|--------------|-------------------------------------------------------------------|
| Path         | `/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4` |
| Duration     | 80.04 seconds                                                     |
| Resolution   | 1080×1920 (9:16)                                                  |
| Video codec  | H.264 High Profile, yuv420p, 24 fps                               |
| Audio codec  | AAC                                                               |
| Size         | ~2.2 MB                                                           |
| SHA-256      | `84c7ac0fea7455ba31ded269c450af19c4d0d12f2f32b29ba34f9be2996dda3c` |
| Origin       | FFmpeg concat of 12 local seeded placeholder clips (seed-media.sh) |
| AI content   | **NONE — this is NOT AI-generated video**                         |

---

## Intended Delivery (After Unblocking)

| Field             | Intended Value                                       |
|-------------------|------------------------------------------------------|
| Path              | `/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4` |
| Duration          | ~90 seconds                                          |
| Resolution        | 1080×1920 (9:16)                                     |
| Video codec       | H.264 (CinemaOS render module output)                |
| AI source         | Veo via Google Vertex AI, 12 shots, 18 credits/shot  |
| Watermark         | `CinemaOS • Last Fare` bottom-right                  |
| Captions          | `/Users/user/CinemaOS/projects/last_fare_ep1/captions/export.srt` |
| HeyGen used       | No                                                   |
| External editors  | No                                                   |
| Auto-upload       | No                                                   |

---

## Blockers

See `docs/REAL_MOVIE_BLOCKERS.md` for full details.

| # | Blocker                            | Severity |
|---|------------------------------------|----------|
| 1 | No Gemini API key in Keychain      | CRITICAL |
| 2 | Veo not available on standard API  | CRITICAL |

---

## Verification Steps (Once Unblocked)

```bash
# Confirm real clips are present (not placeholders)
ls -la ~/CinemaOS/projects/last_fare_ep1/assets/clips/

# Confirm final.mp4 is a real render
ffprobe ~/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4

# Get SHA-256 of real delivered file
shasum -a 256 ~/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4

# Confirm no placeholder markers
ffprobe -v error -show_entries stream_tags -of flat \
  ~/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4 \
  | grep -v "placeholder\|seed\|mock"
```
