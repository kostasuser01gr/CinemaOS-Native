# Free Movie Production Plan — "Last Fare" Episode 1

## Objective

Produce the complete FoxelliGroup "Last Fare — Episode 1" short film for free, using manually generated or freely available AI video clips, assembled and rendered locally via FFmpeg and CinemaOS.

---

## Why Paid Veo API Is Blocked

All 5 Veo models require GCP billing on the Google Cloud project linked to the API key. The probe ran 10 attempts across all models (veo-2.0 → 400 FAILED_PRECONDITION; veo-3.x → 429 RESOURCE_EXHAUSTED). No paid call will be made.

---

## Free / Manual Strategy

1. **Export free generation pack** — all 12 shot prompts, optimized for free web UIs.
2. **Generate clips manually** — use any free-access AI video generator available.
3. **Import clips** — drop renamed MP4s into `manual_imports/`, run import script.
4. **Verify each clip** — ffprobe on every file before assembly.
5. **Assemble film** — concatenate clips, add captions, watermark, audio.
6. **Render** — `renders/final_real/final.mp4`.
7. **Package for YouTube** — create upload metadata, title, description, checklist.
8. **Fallback** — if no video clips, build still-image motion cut using FFmpeg.

---

## Accepted Free Clip Sources

| Tool | Access | Notes |
|------|--------|-------|
| Google Labs / Flow (aistudio.google.com/generate/video) | Free tier if available | Preferred — nearest to Veo prompts |
| Gemini web UI with video generation | Free tier | Paste prompt, download MP4 |
| Google Vids | Free via Google account | Limited but worth trying |
| Runway Gen-3 free tier | 125 free credits on signup | 5-second clips, 720p |
| Kling AI free tier | Free daily credits | Good vertical support |
| Hailuo (MiniMax) free tier | Free daily credits | Strong cinematic results |
| Pika free tier | Free credits on signup | Good for CU shots |
| Stable Video Diffusion (local) | Free, local GPU | If macOS supports it |
| FFmpeg still-image motion (fallback) | Always free | zoompan + drawtext |

---

## Forbidden Sources

- HeyGen (explicit client restriction)
- Paid API calls (Veo, OpenAI, Stability, Runway paid)
- Pirated or unlicensed tools
- Copyrighted media (music, stock footage) without clear free/CC license
- Any method that requires billing to execute

---

## Final Delivery Target

| Spec | Value |
|------|-------|
| Format | MP4 H.264 |
| Resolution | 1080×1920 (9:16 vertical) |
| Frame rate | 24 or 30 fps |
| Duration | ~82 seconds (12 shots) |
| Audio | Ambient/score if available; silent otherwise |
| Captions | SRT burned in (3 dialogue lines) |
| Watermark | `CinemaOS • Last Fare` bottom-right |
| Filename | `Last_Fare_Episode_1_FINAL.mp4` |

---

## Status System

| Status | Meaning |
|--------|---------|
| `READY` | `final_real/final.mp4` exists, ffprobe passes, built from real generated clips |
| `FALLBACK_READY` | `fallback_free/fallback_cut.mp4` exists from stills/motion; no real video clips |
| `PARTIAL` | Prompt pack and import scripts exist; no final video yet |
| `BLOCKED` | No free generation path available and fallback cannot be produced |

---

## Current Status: PARTIAL

All production materials exist. No video clips have been imported yet. Run:

```bash
npm run free-movie:export-pack       # exports all 12 prompts to free_generation_pack/
# Generate clips manually using any free tool above
# Rename: shot_01.mp4, shot_02.mp4 ... shot_12.mp4
# Place in: /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports/
npm run free-movie:import-clips      # verify + copy clips
npm run free-movie:render-final      # assemble final.mp4
npm run free-movie:youtube-pack      # prepare YouTube upload files
```

Or if no video clips are available:

```bash
npm run free-movie:fallback-cut      # stills/motion fallback cut
npm run free-movie:youtube-pack      # prepare YouTube upload from fallback
```
