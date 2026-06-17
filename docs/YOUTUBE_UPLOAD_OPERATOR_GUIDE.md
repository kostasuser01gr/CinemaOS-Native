# YouTube Upload Operator Guide — Last Fare Episode 1

**Current Status: FALLBACK_READY**
**Updated:** 2026-06-17

---

## What You Are Uploading

This guide covers uploading the **free fallback / proof-of-concept cut**.

This is NOT the final real AI-generated film. It is a scene-card cut built from
Python/Pillow title cards assembled with FFmpeg. Real AI video clips (Kling, Hailuo,
Runway Gen-4, Pika) are pending manual generation.

If Foxelli accepts a proof-of-concept upload, use this guide.
If Foxelli requires the real AI video film, generate the 12 clips first (see bottom of doc).

---

## Video File to Upload

**File:** `/Users/user/CinemaOS/projects/last_fare_ep1/youtube_delivery_pack/Last_Fare_Episode_1_FINAL.mp4`

| Spec | Value |
|------|-------|
| Duration | 82 seconds (~1:22) |
| Codec | H.264 |
| Resolution | 1080x1920 (9:16 vertical) |
| SHA-256 | 29b82c3ae18ac4207af2006f3cdbe569f8478aac30f3c015797b870b8020cb22 |
| Type | FREE FALLBACK / PROOF-OF-CONCEPT CUT |

---

## Exact Manual Upload Steps

### Step 1 — Open YouTube Studio
Open https://studio.youtube.com in your browser.
Sign in with your YouTube account.

### Step 2 — Start Upload
Click **Create** (top right) → **Upload videos**

### Step 3 — Select File
Click **SELECT FILES** and navigate to:
```
/Users/user/CinemaOS/projects/last_fare_ep1/youtube_delivery_pack/Last_Fare_Episode_1_FINAL.mp4
```

### Step 4 — Set Title
Copy from: `youtube_delivery_pack/upload_title.txt`

Title: `Last Fare — Episode 1 | AI Short Film`

### Step 5 — Set Description
Copy the full text from: `youtube_delivery_pack/upload_description.txt`

The description already contains the proof-of-concept disclosure and hashtags.

### Step 6 — Add Tags
Copy from: `youtube_delivery_pack/upload_tags.txt`

Tags: `AI short film, vertical short film, neo noir, thriller, AI filmmaking, CinemaOS, Last Fare, AI film 2026, short film challenge, vertical video, FoxelliGroup, rideshare thriller`

### Step 7 — Upload Thumbnail (Optional)
A thumbnail generation prompt is at: `youtube_delivery_pack/thumbnail_prompt.txt`

Use any free image generator (e.g., Ideogram, Adobe Firefly free tier, Stable Diffusion) to generate the thumbnail. Upload it via **Upload thumbnail** in the YouTube upload dialog.

### Step 8 — Set Visibility
Set visibility per FoxelliGroup's instructions.
- If submitting as a proof-of-concept, **Unlisted** is appropriate.
- If submitting publicly, choose **Public**.
- Do NOT set to Private if Foxelli needs to view it.

### Step 9 — Publish
Click **Save** or **Publish**.
Wait for YouTube to finish processing (may take 5–15 minutes for 1080p).

### Step 10 — Copy YouTube URL
After upload is complete, copy the video URL (e.g., `https://youtu.be/xxxxxxxxx`).

### Step 11 — Post Pinned Comment
Open the uploaded video.
Post a comment using the text from: `youtube_delivery_pack/pinned_comment.txt`
Pin the comment after posting.

### Step 12 — Submit to Foxelli
Submit the YouTube URL to FoxelliGroup's submission station.

---

## Status Warnings

**FALLBACK_READY — DO NOT claim this is the real AI film.**

The upload_description.txt already contains this disclosure:
> "This is a free fallback/proof-of-concept cut. It is NOT the final AI-generated film."

The submission_note_to_foxelli.txt also clearly states this. Do not remove or hide these disclosures.

---

## Source Files Summary

| File | Path |
|------|------|
| Video to upload | `youtube_delivery_pack/Last_Fare_Episode_1_FINAL.mp4` |
| Title | `youtube_delivery_pack/upload_title.txt` |
| Description | `youtube_delivery_pack/upload_description.txt` |
| Tags | `youtube_delivery_pack/upload_tags.txt` |
| Pinned comment | `youtube_delivery_pack/pinned_comment.txt` |
| Thumbnail prompt | `youtube_delivery_pack/thumbnail_prompt.txt` |
| Submission note | `youtube_delivery_pack/submission_note_to_foxelli.txt` |
| Full checklist | `youtube_delivery_pack/upload_checklist.md` |

All files are at: `/Users/user/CinemaOS/projects/last_fare_ep1/youtube_delivery_pack/`

---

## To Upgrade to Real Final Film (READY)

When you have generated all 12 real AI video clips:

1. Generate using free tools: Kling (klingai.com), Hailuo (hailuoai.com), Runway Gen-4 (runwayml.com), Pika (pika.art)
2. See prompts: `free_generation_pack/ultra_prompts/MASTER_COPY_PASTE_SHEET.md`
3. QA each clip: `free_generation_pack/ultra_prompts/SHOT_QA_CHECKLIST.md`
4. Rename as `shot_01.mp4` through `shot_12.mp4`
5. Place in: `/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports/`
6. Run:
   ```bash
   cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native
   npm run free-movie:import-clips -- --confirm
   npm run free-movie:render-final -- --confirm
   npm run free-movie:youtube-pack -- --confirm
   ```
7. Repeat upload steps above with the new FINAL pack (status will be READY).

---

## Rules

- DO NOT use YouTube API
- DO NOT auto-publish
- DO NOT use GitHub Actions or webhooks for upload
- DO NOT represent the fallback cut as the real AI video film to Foxelli without disclosure
- DO NOT upload without reviewing the description for the proof-of-concept disclosure
