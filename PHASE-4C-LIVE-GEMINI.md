# Phase 4C: Live Gemini and Real Media Acceptance

Phase 4C adds an optional, confirmation-gated live Gemini smoke path and a
deterministic real-media acceptance path. CI and normal browser tests remain
fully mocked and never require a Gemini API key.

## Optional live Gemini workflow

1. Open **Command Center → Gemini Credential**.
2. Save or rotate the key. It is written to macOS Keychain and cleared from the
   input immediately.
3. Click **Test** to discover models and persist route status.
4. Click **Live smoke**, review the confirmation dialog, and approve it.

The smoke action runs one exact text response and one strict structured-JSON
response. It writes quota and command events without request headers, URL query
keys, prompts containing secrets, or raw provider responses containing secrets.
Failures are redacted and preserve manual fallback.

There is deliberately no automatic live Gemini test. A real provider call
requires a locally stored Keychain credential and an explicit UI confirmation.

## Deterministic media and final render

```bash
npm run seed:media
npm run inspect:media
npm run render:real-smoke
```

The seed creates 12 local 1080x1920 H.264/AAC clips with FFmpeg test sources,
links them to all 12 seeded shots, and creates watermark/caption PNG overlays
with macOS AppKit. No media is downloaded and no external editor is used.

The real render concatenates the clips, preserves audio, applies the watermark
and three timed caption overlays, writes `renders/final/final.mp4`, stores
ffprobe metadata, and records `render_mode=real_render`.

Phase 4D supersedes the original 45-second acceptance seed with an 80-second
timeline. See `PHASE-4D-REAL-RENDER.md` for the current render and QA criteria.

## Complete acceptance

```bash
npm run verify:phase4c
```

This runs media seed/inspection, real render and QA, DB/FFmpeg inspection,
TypeScript/build/Rust checks, traced Playwright tests, smoke tests, and artifact
secret scanning.

To include a non-secret canary in the leakage check:

```bash
CINEMAOS_SECRET_SENTINEL="cinemaos-test-canary" npm run inspect:secrets
```
