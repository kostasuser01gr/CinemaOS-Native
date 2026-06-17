# Real Movie Delivery Manifest — Last Fare Episode 1

## Status: FALLBACK_READY

**Updated:** 2026-06-17
**Commit:** 8d755d6 (tag: free-movie-generation-workflow-hardened)

---

## Delivery Summary

| Deliverable | Status |
|-------------|--------|
| Scene plan (Gemini API) | DELIVERED |
| Shot list (Gemini API) | DELIVERED |
| Veo prompts (Gemini API) | DELIVERED |
| Image prompts (Gemini API) | DELIVERED |
| Caption plan SRT | DELIVERED |
| Audio plan | DELIVERED |
| Render assembly plan | DELIVERED |
| QA readiness | DELIVERED |
| Free generation pack (12 shot prompts) | DELIVERED |
| Ultra-quality prompts (12 shots x 3 tools) | DELIVERED |
| Reference image prompts (4) | DELIVERED |
| Hardening docs (SHOT_QA, CONTINUITY, FIXES, IMPORT) | DELIVERED |
| Fallback cut (proof-of-concept title cards) | DELIVERED — FALLBACK_READY |
| YouTube delivery pack (fallback source, honest labeling) | DELIVERED |
| Final real AI video film | NOT DELIVERED — pending real clip generation |

---

## What Was Not Delivered and Why

Real AI video clips and final film are blocked: Veo API requires GCP billing (not enabled).
All 5 Veo models failed probe. No paid calls attempted.

---

## Fallback Cut

File: renders/fallback_free/fallback_cut.mp4
Codec: H.264 | Resolution: 1080x1920 | Duration: 82s | Type: Python/Pillow title cards
SHA-256: 29b82c3ae18ac4207af2006f3cdbe569f8478aac30f3c015797b870b8020cb22

Note: drawtext/subtitles FFmpeg filters not compiled in this build. No watermark, no burned captions.

---

## YouTube Pack

All files present in youtube_delivery_pack/:
- Last_Fare_Episode_1_FINAL.mp4 (fallback source, 82s)
- upload_title.txt, upload_description.txt (proof-of-concept disclosure included)
- upload_tags.txt, pinned_comment.txt, thumbnail_prompt.txt
- submission_note_to_foxelli.txt (discloses fallback, no false claims)
- upload_checklist.md

Upload guide: docs/YOUTUBE_UPLOAD_OPERATOR_GUIDE.md

---

## Upgrade Path to Real Film

1. Generate 12 real clips using Kling/Hailuo/Runway Gen-4/Pika (free tiers)
2. QA: free_generation_pack/ultra_prompts/SHOT_QA_CHECKLIST.md
3. npm run free-movie:import-clips -- --confirm
4. npm run free-movie:render-final -- --confirm
5. npm run free-movie:youtube-pack -- --confirm
6. Status upgrades to READY; re-upload with real final film
