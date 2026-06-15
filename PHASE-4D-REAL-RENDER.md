# Phase 4D: Target-Duration Real Render

Phase 4D extends the deterministic Last Fare media and timeline from 45 seconds
to 80 seconds while preserving all 12 shot IDs, asset IDs, and timeline item
IDs. Everything remains local: FFmpeg generates the clips and AAC audio, while
macOS AppKit generates the existing caption and watermark PNG overlays.

## Generate and inspect the seed

```bash
npm run seed:media
npm run inspect:media
```

The schedule is `7, 7, 6, 7, 7, 7, 7, 6, 7, 7, 6, 6` seconds. The inspector
requires:

- exactly 12 clips
- H.264/AAC and 1080x1920 for every clip
- 12 stable shot/asset links and 12 video timeline items
- physical media and SQLite timeline totals between 75 and 90 seconds
- all caption end times within the final duration

The final six-second clip is a deterministic black end card. The watermark item,
music bed metadata, and rain bed metadata extend through the full 80 seconds.

## Render and inspect

```bash
npm run render:real-smoke
npm run inspect:db
ffprobe -v error -show_streams -show_format \
  ~/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4
```

The final render must persist `render_mode=real_render`, contain H.264 video and
AAC audio at 1080x1920, and measure between 75 and 90 seconds. Native QA must
report 12/13 (92%); Drive delivery is the only permitted failed check.

`simulated_render`, `missing_media`, and `ffmpeg_unavailable` remain explicit
fallback modes and do not satisfy real-render acceptance.

## Complete acceptance

```bash
npm run verify:phase4d
```

This runs media generation and inspection, the real final render, ffprobe and
SQLite assertions, Rust formatting/check/tests, TypeScript/build, traced
Playwright, smoke tests, and secret-leak scanning.
