# Free Movie Delivery Status — Last Fare Episode 1

**Status: SHOT_GENERATION_IN_PROGRESS**
**Local Stack:** LOCAL_DRAFT_READY — ComfyUI 0.25.0 + Wan 2.1 T2V 1.3B + WanVideoWrapper RUNNING
**Updated:** 2026-06-18
**Commit:** cinemaos-external-ultra-free-video-pipeline

---

## Current Status Table

| Component | Status | Path |
|-----------|--------|------|
| Free generation pack (12 prompts) | COMPLETE | `free_generation_pack/` |
| Ultra-quality prompts (12 shots x 3 tools) | COMPLETE | `free_generation_pack/ultra_prompts/` |
| Reference image prompts (4) | COMPLETE | `free_generation_pack/reference_images/` |
| Hardening docs | COMPLETE | `free_generation_pack/ultra_prompts/SHOT_QA_CHECKLIST.md` etc. |
| Real clip generation TODO | COMPLETE | `docs/REAL_CLIP_GENERATION_TODO.md` |
| ComfyUI local stack | RUNNING | `AI_LOCAL_VIDEO/ComfyUI` — WanVideoWrapper, 965 nodes, MPS |
| test_clip.mp4 | VERIFIED | h264, 480×848, 1.06s, 16fps ✓ |
| 33-frame VAE tiling test | VERIFIED | h264, 480×848, 2.06s, 16fps ✓ |
| shot_02 generation | SHOT_GENERATION_IN_PROGRESS | 97 frames @ 480×848, step 2/15, ETA ~3.5h |
| Manual clip imports | **0 / 12** | `assets/manual_imports/` — generating now |
| Verified clips | **NOT RUN** | `assets/clips/` |
| Free fallback cut | FALLBACK_PROOF_ONLY | `renders/fallback_free/fallback_cut.mp4` (82s, title cards) |
| Final real render | **DOES NOT EXIST** | `renders/final_real/final.mp4` |
| YouTube pack (fallback) | FALLBACK_PROOF_ONLY | `youtube_delivery_pack/Last_Fare_Episode_1_FALLBACK_PROOF_OF_CONCEPT.mp4` |

---

## Missing Clips (12 / 12)

| Shot | Filename | Duration |
|------|----------|----------|
| 01 — Mara's Decision | shot_01.mp4 | 7s |
| 02 — Dorne Approaches | shot_02.mp4 | 7s |
| 03 — Dorne Enters | shot_03.mp4 | 6s |
| 04 — Dashboard Route | shot_04.mp4 | 8s |
| 05 — Rearview Suspicion | shot_05.mp4 | 7s |
| 06 — Mara Reacts | shot_06.mp4 | 6s |
| 07 — Pier 9 Arrival | shot_07.mp4 | 9s |
| 08 — Dorne Exits | shot_08.mp4 | 8s |
| 09 — Duffel Alone | shot_09.mp4 | 6s |
| 10 — Mara's Internal Battle | shot_10.mp4 | 7s |
| 11 — Zipper Touch | shot_11.mp4 | 6s |
| 12 — Cliffhanger Glimpse | shot_12.mp4 | 4s |

---

## Fallback Cut (NOT uploadable as final)

| Spec | Value |
|------|-------|
| File | `renders/fallback_free/fallback_cut.mp4` |
| Codec | h264 |
| Resolution | 1080x1920 |
| Duration | 82s |
| Type | Python/Pillow title cards — NOT real AI video |
| SHA-256 | 29b82c3ae18ac4207af2006f3cdbe569f8478aac30f3c015797b870b8020cb22 |

The fallback cut is a PROOF-OF-CONCEPT ONLY. Its YouTube pack file is named
`Last_Fare_Episode_1_FALLBACK_PROOF_OF_CONCEPT.mp4` (not FINAL) to prevent
accidental upload as the real deliverable.

---

## Status Definitions

| Status | Meaning |
|--------|---------|
| `READY` | `final_real/final.mp4` exists, passes ffprobe, built from 12 real imported clips |
| `FALLBACK_PROOF_ONLY` | Fallback title-card cut exists; NOT the real AI film; must be disclosed if uploaded |
| `NOT_READY_FOR_FINAL_UPLOAD` | Real clips missing; cannot produce final film |
| `PARTIAL_IMPORT` | 1-11 real clips exist; import partial; render blocked |
| `BLOCKED` | No path forward (scripts/tools missing) |

---

## Next Action (Required Before Final Upload)

1. Generate 12 real AI video clips:
   - Tools: Kling (klingai.com), Hailuo (hailuoai.com), Runway Gen-4 (runwayml.com), Pika (pika.art)
   - Prompts: `free_generation_pack/ultra_prompts/MASTER_COPY_PASTE_SHEET.md`
   - QA each clip: `free_generation_pack/ultra_prompts/SHOT_QA_CHECKLIST.md`
   - Full task list: `docs/REAL_CLIP_GENERATION_TODO.md`

2. Rename each to `shot_01.mp4` through `shot_12.mp4`

3. Place all 12 in:
   `/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports/`

4. Run the real-only finalization script:
   ```bash
   cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native
   npm run free-movie:finalize-real-only -- --confirm
   ```

5. Upload per: `docs/YOUTUBE_UPLOAD_OPERATOR_GUIDE.md`
