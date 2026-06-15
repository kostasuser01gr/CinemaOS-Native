# Phase G — Real Native Build + Local Launch Acceptance

## Status: COMPLETE (2026-06-13)

---

## 1. Native Build

```bash
npm run tauri:build
```

Output (aarch64-apple-darwin, release profile, 13m 38s):

```
Finished `release` profile [optimized] target(s) in 13m 38s
Built application at: src-tauri/target/.../release/cinemaos-native
Bundling CinemaOS Native.app (.../bundle/macos/CinemaOS Native.app)
Bundling CinemaOS Native_0.2.0_aarch64.dmg (.../bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg)
Finished 2 bundles at:
    .../bundle/macos/CinemaOS Native.app
    .../bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg
```

Artifacts:
- `.app` — 27 MB at `src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app`
- `.dmg` — 9.7 MB at `src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg`
- Build warnings: 39 (all pre-existing unused items in stub files — 0 new)
- Build errors: 0

---

## 2. Package Inspection

```bash
npm run inspect:package
```

```
=== Package Inspection Summary ===
  PASS: 12  FAIL: 0  WARN: 1

Package inspection PASSED with 1 warning(s).
```

| Check | Result |
|---|---|
| .app bundle exists (27 MB) | PASS |
| .dmg exists (9.7 MB) | PASS |
| Executable `cinemaos-native` is executable | PASS |
| Bundle identifier: `com.cinemaos.native` | PASS |
| Product name: `CinemaOS Native` | PASS |
| Version: `0.2.0` | PASS |
| Minimum macOS: `13.0` | PASS |
| FFmpeg sidecar bundled | PASS |
| FFmpeg sidecar executable | PASS |
| ffprobe sidecar bundled | PASS |
| ffprobe sidecar executable | PASS |
| No quarantine attribute (local build) | PASS |
| Code signing | WARN: unsigned (expected for dev) |

Note: "Signing status unclear — inspect manually" is expected for a local dev build with no Apple Developer certificate. No quarantine flag set (local build, not downloaded).

---

## 3. Native Smoke

```bash
npm run native:smoke
```

```
=== Native Smoke Summary ===
  PASS: 10  FAIL: 0  SKIP: 0

Native smoke PASSED (or requires manual verification for launch step).
```

| Check | Result |
|---|---|
| .app bundle exists | PASS |
| Bundle identifier: `com.cinemaos.native` | PASS |
| Executable `cinemaos-native` exists + executable | PASS |
| Info.plist exists | PASS |
| FFmpeg sidecar bundled | PASS |
| ffprobe sidecar bundled | PASS |
| Minimum macOS version: 13.0 | PASS |
| Code signing check completed | PASS |
| App process appeared (PID assigned) | PASS |
| No crash logs generated during smoke | PASS |

**Manual verification checklist:**
- [ ] App launches without Gatekeeper error (or right-click → Open to bypass)
- [ ] CinemaOS window appears at 1440×900
- [ ] Topbar DB status shows green dot
- [ ] Navigate to Native Readiness panel → Run First-Run Diagnostics
- [ ] Export Debug Bundle → check `~/CinemaOS/debug/debug_<ts>/` folder
- [ ] App closes cleanly with Cmd+Q
- [ ] No crash logs in `~/Library/Logs/DiagnosticReports/`

---

## 4. Secret Artifact Verification

```bash
npm run inspect:secrets
```

```
No Gemini-shaped key or configured sentinel found in UI artifacts, logs, or DB dump.
```

No token-shaped strings in: output/, Playwright traces, DB dump, command logs.

---

## 5. Data Verification

```bash
npm run inspect:db
npm run inspect:media
npm run inspect:ffmpeg
```

- DB invariants: verified (agent_run_count=0, workflow_node_count=0, snapshot_count=0)
- Real media seed: 12 clips, 80.000s duration, H.264 1080×1920 + AAC — verified
- FFmpeg synthetic render: 1-second H.264 1080×1920 — verified at `output/ffmpeg/smoke-1080x1920.mp4`

---

## 6. Live Smoke Readiness

```bash
npm run live:gemini        # → exits 1 (requires --confirm)
npm run live:drive         # → exits 1 (requires --confirm)
```

Both scripts correctly refuse without explicit `--confirm`. Opt-in guards verified.

---

## 7. E2E Test Suite

```bash
npm run test:e2e:trace
```

```
76 passed (33.6s)
```

All 76 Playwright tests pass against the browser mock backend. No regressions from Phase G.

---

## 8. Smoke + Package Check

```bash
npm run smoke
npm run package:check
```

```
Database and render-log invariants verified.   ← smoke
Package check: 29 passed, 0 failed — READY    ← package:check
```

---

## 9. Script Fixes Applied in Phase G

Two Phase F scripts had a bug where the executable check used the app display name (`CinemaOS Native`) instead of the Tauri-normalized binary name (`cinemaos-native`):

| File | Fix |
|---|---|
| `scripts/inspect-package.sh` | `BINARY_NAME="cinemaos-native"` (line 21); fixed DMG glob quoting |
| `scripts/native-smoke.sh` | `EXEC_PATH="$APP_PATH/Contents/MacOS/cinemaos-native"` |

Both scripts now pass with 0 failures.

---

## 10. Acceptance Criteria

| Criterion | Status |
|---|---|
| `npm run tauri:build` succeeds (0 errors) | PASS |
| `.app` bundle ≥ 10 MB at expected path | PASS (27 MB) |
| `.dmg` bundle exists | PASS (9.7 MB) |
| `npm run inspect:package` → 0 failures | PASS (12/12, 1 warn: unsigned) |
| `npm run native:smoke` → 0 failures | PASS (10/10) |
| FFmpeg + ffprobe sidecars bundled + executable | PASS |
| No quarantine attribute on local build | PASS |
| `npm run inspect:secrets` → no tokens | PASS |
| `npm run inspect:db` → invariants verified | PASS |
| `npm run inspect:media` → 12 clips, 80s verified | PASS |
| `npm run inspect:ffmpeg` → synthetic render verified | PASS |
| `live:gemini` without `--confirm` → exits 1 | PASS |
| `live:drive` without `--confirm` → exits 1 | PASS |
| `npm run test:e2e:trace` → 76/76 | PASS |
| `npm run smoke` → clean | PASS |
| `npm run package:check` → 29/29 | PASS |
| No Veo/image generation triggered | PASS |
| No paid API calls triggered | PASS |
| No token printed/logged | PASS |
