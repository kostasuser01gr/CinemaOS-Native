# Free Fallback Cut Report — Last Fare Episode 1

**Status:** FALLBACK_READY
**Date:** 2026-06-17 18:15
**Output:** /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/fallback_free/fallback_cut.mp4

## What This Is

This is a **free fallback cut** — NOT a real AI-generated video film. It was created using:
- FFmpeg-generated title cards (scene cards with shot number, scene name, and branding)
- OR still images from manual_imports/ with zoompan/push motion

This cut proves the pipeline end-to-end but is NOT the intended deliverable. It should be:
- Clearly labeled as a fallback/proof-of-concept when uploaded
- Replaced with a real generated clip version once free AI video generation is available

## Files

| File | Status |
|------|--------|
| fallback_cut.mp4 | FALLBACK_READY |

## Verification

| Spec | Value |
|------|-------|
| Codec | h264 |
| Resolution | 1080x1920 |
| Duration | 82.000000s |
| File size | 264K |
| SHA-256 | 29b82c3ae18ac4207af2006f3cdbe569f8478aac30f3c015797b870b8020cb22 |

## Next Step

If you want the REAL film:
1. Generate clips using free AI video tools (see free_generation_pack/)
2. Place shot_01.mp4 ... shot_12.mp4 in manual_imports/
3. Run: npm run free-movie:import-clips
4. Run: npm run free-movie:render-final
