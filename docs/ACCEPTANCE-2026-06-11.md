# Acceptance Report - June 11, 2026

## Latest Results

- Playwright: 6/6 passed.
- Full-loop smoke: passed.
- Console errors: none.
- Page errors: none.
- Network errors: none.
- Failed selectors: none in the latest run.
- TypeScript build: passed.
- Rust `cargo check`: passed with 25 existing dead-code warnings in planned
  provider modules.
- Native Tauri window: running; structured startup, DB, seed, and health logs
  observed without a Rust panic.
- SQLite: 1 project, 12 shots, 8 timeline items, 3 captions, 7 assets.
- Native render state: Final Submission `done`, 100%, simulated because seeded
  source media files are absent.
- Native QA: 7/10, 70%.
- FFmpeg: 8.0.1 at `/opt/homebrew/bin/ffmpeg`.
- Synthetic FFmpeg smoke: 1080x1920 H.264/AAC output verified.

## Artifacts

- HTML report: `output/playwright/report/index.html`
- JSON report: `output/playwright/results.json`
- Traces: `output/playwright/test-results/*/trace.zip`
- FFmpeg output: `output/ffmpeg/smoke-1080x1920.mp4`
- FFmpeg log: `output/ffmpeg/smoke.log`
- Native render logs: `~/CinemaOS/projects/last_fare_ep1/logs/render_*.log`

Passing runs do not retain video or screenshots. They are configured
`retain-on-failure` and `only-on-failure`, respectively.

## Remaining Product Blockers

- Seed media binaries are not included, so project renders use the honest
  simulation path even though FFmpeg is installed.
- Gemini live connector and Keychain storage remain planned.
- Drive OAuth/token exchange/upload remain planned.
- Maestro is unavailable and is not a reliable macOS Tauri WebView inspector;
  Playwright remains primary.

## Next Fix

Implement the Gemini API connector before Drive OAuth. It unlocks live planning,
prompt generation, natural-language command resolution, and real route checks
while preserving local FFmpeg rendering.
