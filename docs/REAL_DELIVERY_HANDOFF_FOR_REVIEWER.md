# Real Delivery Handoff for Reviewer — Phase BM

## Honest Status

The requested AI-generated movie "Last Fare" Episode 1 has **not been produced**.

The `final.mp4` documented in Phase BL is a seeded placeholder created by FFmpeg concatenating 12 solid-colour placeholder clips. It satisfies the format contract (9:16, H.264, correct duration, watermark capable) but contains no real footage and no real AI-generated video.

This document is the honest handoff: what a reviewer needs to know, and exactly what steps will produce the real movie when the blockers are cleared.

---

## What the Reviewer Will Find Now

```
~/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4
  → 80s, 2.2 MB, H.264 1080×1920
  → CONTENT: 12 seeded placeholder clips — solid colours, no real video
  → SHA-256: 84c7ac0fea7455ba31ded269c450af19c4d0d12f2f32b29ba34f9be2996dda3c
```

Opening this file in QuickTime will show a mostly-black 80-second clip. That is the seeded placeholder. It is not the deliverable.

---

## Why the Real Movie Was Not Made

**Blocker 1 — No API Key**

The app stores the Gemini API key in the macOS Keychain at:
- Service: `com.cinemaos.native`
- Account: `gemini-api-key`

This entry does not exist. Confirmed:
```bash
security find-generic-password -s "com.cinemaos.native" -a "gemini-api-key"
# Result: The specified item could not be found.
```

Without this key, the app cannot call any Google AI service. All generation gates are DISABLED.

**Blocker 2 — Veo Requires Vertex AI Access**

Even with a standard Gemini API key, Veo video generation is not available. Veo requires:
- A Google Cloud project with Vertex AI enabled
- Explicit Veo model allowlisting (restricted access / preview as of 2026-06-17)
- A separate application to Google for access

The app's `gen_queue_veo` command is implemented and correct — but it will return `RouteUnavailable` until a Vertex AI-capable key with Veo access is present.

---

## Steps to Produce the Real Movie

```
1. Add your Gemini API key to the macOS Keychain:
   security add-generic-password \
     -s "com.cinemaos.native" \
     -a "gemini-api-key" \
     -w "<YOUR_KEY>"

2. Verify text generation is live:
   npm run live:capabilities
   # Should show: text_gen ENABLED

3. Apply for Veo / Vertex AI access at Google Cloud.
   (This step may take days to weeks for approval.)
   https://cloud.google.com/vertex-ai/generative-ai/docs/video/overview

4. Once Veo access is confirmed, open the app:
   npm run tauri:dev

5. Open project "last_fare_ep1" in Project Library.

6. Navigate to Generation Queue.
   - All 12 shots should appear as "planned" for Veo route.
   - Click "Queue Veo" → review credit cost (216 credits min)
   - Confirm.

7. Wait for generation to complete (all 12 clips queued and downloaded).

8. Navigate to Render Module.
   - Click "Render Final" — the pipeline stitches real clips with watermark.

9. Navigate to Captions.
   - Export SRT → export.srt is updated with real timecodes.

10. Verify the real delivery:
    shasum -a 256 ~/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4
    ffprobe ~/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4
```

---

## What the App Does Correctly (No Code Changes Needed)

- Keychain credential storage and retrieval: ✓
- Capability discovery (`scripts/live-capabilities.sh`): ✓
- Capability gate (`src/lib/capabilities.ts`): ✓
- Generation queue UI and `gen_queue_veo` Rust command: ✓
- Render pipeline with watermark: ✓
- Caption export: ✓
- All safety gates (no auto-upload, no external editors, no HeyGen): ✓

The only things missing are **a valid API key** and **Veo access approval from Google**.

---

## Files Documenting This Blocked State

| File | Purpose |
|------|---------|
| `docs/REAL_CREATIVE_BRIEF.md` | Complete client brief with all constraints |
| `docs/REAL_MOVIE_BLOCKERS.md` | Precise blocker list with resolution steps |
| `docs/GEMINI_VEO_CAPABILITY_AUDIT.md` | Technical audit of capability gate state |
| `docs/REAL_MOVIE_DELIVERY_MANIFEST.md` | Delivery manifest: current (seeded) vs intended (real) |
| `docs/REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md` | This file — reviewer briefing |
