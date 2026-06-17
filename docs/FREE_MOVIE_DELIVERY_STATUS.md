# Free Movie Delivery Status — Last Fare Episode 1

**Status: FALLBACK_READY**
**Updated:** 2026-06-17
**Commit:** 8d755d6 (tag: free-movie-generation-workflow-hardened)

---

## Current Status Table

| Component | Status | Path |
|-----------|--------|------|
| Free generation pack | COMPLETE | `free_generation_pack/` |
| Ultra-quality prompts (12 shots) | COMPLETE | `free_generation_pack/ultra_prompts/` |
| Reference image prompts (4) | COMPLETE | `free_generation_pack/reference_images/` |
| Hardening docs (QA, Continuity, Fixes, Import) | COMPLETE | `free_generation_pack/ultra_prompts/` |
| Manual clip imports (0/12) | **PENDING** | `assets/manual_imports/` — generate clips manually |
| Verified clips (0/12) | **NOT RUN** | `assets/clips/` |
| Import report | **NOT RUN** | `qa/free_clip_import_report.md` |
| Free fallback cut | **FALLBACK_READY** | `renders/fallback_free/fallback_cut.mp4` |
| Final real render | **DOES NOT EXIST** | `renders/final_real/final.mp4` |
| YouTube delivery pack | **FALLBACK_READY** | `youtube_delivery_pack/Last_Fare_Episode_1_FINAL.mp4` |

---

## Fallback Cut Verification

| Spec | Value |
|------|-------|
| File | `renders/fallback_free/fallback_cut.mp4` |
| Codec | h264 |
| Resolution | 1080×1920 (9:16 vertical) |
| Duration | 82.0 seconds |
| File size | 224K |
| SHA-256 | 29b82c3ae18ac4207af2006f3cdbe569f8478aac30f3c015797b870b8020cb22 |
| ffprobe | PASS |
| Type | FREE FALLBACK (Python/Pillow title cards, NOT real AI video) |

---

## YouTube Pack (Fallback Source)

| File | Status |
|------|--------|
| `Last_Fare_Episode_1_FINAL.mp4` | Present (fallback source, 224K) |
| `upload_title.txt` | Present |
| `upload_description.txt` | Present (clearly labeled as proof-of-concept) |
| `upload_tags.txt` | Present |
| `pinned_comment.txt` | Present (accurate — no aistudio.google.com reference) |
| `thumbnail_prompt.txt` | Present |
| `submission_note_to_foxelli.txt` | Present (accurate — no watermark/captions claims) |
| `upload_checklist.md` | Present |

SHA of packed video matches fallback_cut.mp4: **CONFIRMED**

---

## Status Definitions

| Status | Meaning |
|--------|---------|
| `READY` | `final_real/final.mp4` exists, ffprobe passes, built from 12 real imported clips |
| `FALLBACK_READY` | `fallback_free/fallback_cut.mp4` exists and passes ffprobe; real clips not available |
| `PARTIAL_IMPORT` | 1–11 real clips exist, import partial, real render blocked |
| `PARTIAL` | Scripts/packs exist, no video |
| `BLOCKED` | No real clips, no fallback, no free path continues |

---

## Next Manual Actions

### To upgrade to READY (real final film):

1. Generate 12 AI video clips using free tools (Kling, Hailuo, Runway Gen-4, Pika)
   - Reference: `free_generation_pack/ultra_prompts/` for all prompts
   - QA each clip: `free_generation_pack/ultra_prompts/SHOT_QA_CHECKLIST.md`
2. Rename to `shot_01.mp4` through `shot_12.mp4`
3. Place all 12 in: `assets/manual_imports/`
4. Run:
   ```bash
   npm run free-movie:import-clips
   npm run free-movie:render-final
   npm run free-movie:youtube-pack
   ```

### To upload fallback as proof-of-concept now:

See `docs/YOUTUBE_UPLOAD_OPERATOR_GUIDE.md` for exact steps.
Upload: `youtube_delivery_pack/Last_Fare_Episode_1_FINAL.mp4`
Clearly disclose to Foxelli this is a fallback/proof-of-concept, not the real AI film.

---

## Script Commands Reference

```bash
npm run free-movie:export-pack        # Regenerate generation pack
npm run free-movie:import-clips       # Import real clips from manual_imports/
npm run free-movie:fallback-cut       # Rebuild fallback cut
npm run free-movie:render-final       # Render final real film (requires IMPORT_READY)
npm run free-movie:youtube-pack       # Build YouTube delivery pack
npm run workflow-free-movie:smoke     # Run smoke tests (106 checks)
```
