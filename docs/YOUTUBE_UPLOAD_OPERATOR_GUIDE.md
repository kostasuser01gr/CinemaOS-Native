# YouTube Upload Operator Guide — Last Fare Episode 1

## Current Status: NOT_READY_FOR_FINAL_UPLOAD

**0 / 12 real AI-generated clips exist.**
The real final film cannot be uploaded until all 12 clips are generated, imported, and rendered.

---

## ⚠️ WHAT NOT TO UPLOAD ⚠️

`Last_Fare_Episode_1_FALLBACK_PROOF_OF_CONCEPT.mp4` is in the youtube_delivery_pack/.
**Do NOT upload this as the real final film.**
It is a scene-card placeholder built from Python/Pillow title images. It has zero real AI video content.
If you upload it, disclose it to Foxelli explicitly as a proof-of-concept.

---

## Path A — Upload the REAL Final Film (READY)

This path is BLOCKED until you generate all 12 real clips.

### Step 1 — Generate 12 AI video clips

| Shot | Filename | Duration | Tool |
|------|----------|----------|------|
| 01 — Mara's Decision | shot_01.mp4 | 7s | Runway Gen-4 / Kling |
| 02 — Dorne Approaches | shot_02.mp4 | 7s | Kling |
| 03 — Dorne Enters | shot_03.mp4 | 6s | Kling |
| 04 — Dashboard Route | shot_04.mp4 | 8s | Kling / Hailuo |
| 05 — Rearview Suspicion | shot_05.mp4 | 7s | Runway Gen-4 / Kling |
| 06 — Mara Reacts | shot_06.mp4 | 6s | Runway Gen-4 / Kling |
| 07 — Pier 9 Arrival | shot_07.mp4 | 9s | Kling / Luma |
| 08 — Dorne Exits | shot_08.mp4 | 8s | Kling |
| 09 — Duffel Alone | shot_09.mp4 | 6s | Kling / Pika |
| 10 — Mara's Internal Battle | shot_10.mp4 | 7s | Runway Gen-4 / Kling |
| 11 — Zipper Touch | shot_11.mp4 | 6s | Pika / Kling |
| 12 — Cliffhanger Glimpse | shot_12.mp4 | 4s | Pika / Kling |

Prompts: `free_generation_pack/ultra_prompts/MASTER_COPY_PASTE_SHEET.md`
QA: `free_generation_pack/ultra_prompts/SHOT_QA_CHECKLIST.md`
Full task list: `docs/REAL_CLIP_GENERATION_TODO.md`

### Step 2 — QA each clip before import

Use `SHOT_QA_CHECKLIST.md`. A single failing check = regenerate the shot.
Do not import failing clips.

### Step 3 — Place all 12 clips in manual_imports/

```
/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports/shot_01.mp4
...
/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports/shot_12.mp4
```

### Step 4 — Finalize

```bash
cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native
npm run free-movie:finalize-real-only -- --confirm
```

This script:
- Verifies all 12 clips exist
- Runs import verification (duration, SHA, codec checks)
- Gates on IMPORT_READY status
- Renders `final_real/final.mp4`
- Verifies output with ffprobe
- Creates the real YouTube delivery pack

### Step 5 — Upload the REAL pack

Once finalize-real-movie-only.sh succeeds:

1. Open https://studio.youtube.com
2. Click **Create → Upload videos**
3. Select: `youtube_delivery_pack/Last_Fare_Episode_1_FINAL.mp4`
4. Title: copy from `upload_title.txt`
5. Description: copy from `upload_description.txt`
6. Tags: copy from `upload_tags.txt`
7. Upload thumbnail (generate from `thumbnail_prompt.txt`)
8. Set visibility per Foxelli's instructions
9. Publish
10. Copy YouTube URL
11. Post pinned comment from `pinned_comment.txt`
12. Submit YouTube URL to FoxelliGroup

---

## Path B — Upload Fallback Proof-of-Concept (FALLBACK_PROOF_ONLY)

Only if Foxelli explicitly accepts a proof-of-concept placeholder.

File: `youtube_delivery_pack/Last_Fare_Episode_1_FALLBACK_PROOF_OF_CONCEPT.mp4`

This file contains zero real AI video. It is scene title cards only.
If you upload it:
- Use `upload_title.txt` (already labeled "Proof of Concept")
- Use `upload_description.txt` (already contains ⚠️ warning at the top)
- Set visibility to **Unlisted** — not Public
- Disclose to Foxelli: "This is a fallback proof-of-concept, not the real AI film."

---

## Rules

- DO NOT use YouTube API
- DO NOT auto-publish
- DO NOT submit the fallback as the real final film without disclosure
- DO NOT call a title-card cut "the AI film"
