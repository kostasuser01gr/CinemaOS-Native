# Phase F — Native Packaging + Real Local Acceptance

## Goal

Make CinemaOS installable and locally verifiable as a real macOS native app on
Apple Silicon. No paid generation is triggered automatically. No external editors
are introduced.

---

## Quick reference

```bash
# Build the native app
npm run tauri:build

# Package inspection (no signed build required)
npm run inspect:package

# Native launch smoke
npm run native:smoke

# In-app: first-run diagnostics
# Navigate to Native Readiness panel → Run First-Run Diagnostics

# Debug bundle
npm run dev   # then in app: Audit/Native Readiness → Export Debug Bundle
# or from browser dev console: window.__invoke('first_run_diagnostics', {})
```

---

## 1. Native build

### Build command

```bash
npm run tauri:build
# equivalent: npx tauri build --target aarch64-apple-darwin
```

This runs:
1. `npm run build` — TypeScript + Vite bundle
2. `cargo build --release --target aarch64-apple-darwin` — Rust backend
3. Tauri bundler — packages `.app` and `.dmg`

### Output locations

```
src-tauri/target/aarch64-apple-darwin/release/bundle/
  macos/CinemaOS Native.app    ← the app bundle
  dmg/CinemaOS Native_*.dmg   ← the installer (if DMG bundler ran)
```

### First-launch requirements

On first launch the app automatically:
- Creates `~/CinemaOS/` and `~/CinemaOS/projects/`
- Opens/migrates SQLite at `~/CinemaOS/cinemaos.db` (5 migrations)
- Seeds the Last Fare demo project (idempotent)
- Probes FFmpeg/ffprobe sidecars
- Checks macOS Keychain accessibility

---

## 2. Gatekeeper

The app is built without an Apple Developer signing certificate by default.
macOS Gatekeeper will block the first launch.

### Allow an unsigned build

Option A (recommended for dev):
```bash
# Open the .app with right-click → Open → Open
```

Option B (scripted):
```bash
sudo xattr -rd com.apple.quarantine \
  "src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app"
```

Option C (system-wide dev setting — use carefully):
```bash
sudo spctl --master-disable   # disables Gatekeeper entirely
# Re-enable after testing:
sudo spctl --master-enable
```

### For distribution

Sign and notarize before distributing to other machines:
```bash
codesign --deep --force --options runtime \
  -s "Developer ID Application: Your Name (TEAM_ID)" \
  "src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app"

xcrun notarytool submit \
  "src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/CinemaOS Native_*.dmg" \
  --apple-id "you@example.com" --team-id "TEAM_ID" --password "@keychain:AC_PASSWORD" \
  --wait
```

---

## 3. Package inspection

```bash
npm run inspect:package
```

Checks (11 total):
- `.app` bundle exists, size
- `.dmg` exists (warns if not generated)
- Executable permissions
- Bundle identifier = `com.cinemaos.native`
- Product name present
- Version string present
- Minimum macOS version (13.0)
- FFmpeg sidecar bundled and executable
- ffprobe sidecar bundled and executable
- Code signing status (warns unsigned — expected for dev)
- Quarantine attribute
- Hardened runtime flag

**Expected for dev builds:** PASS with warnings about signing/quarantine.

---

## 4. Native launch smoke

```bash
npm run native:smoke
```

Automated checks:
- `.app` bundle exists
- Bundle identifier correct
- Executable exists and is executable
- Info.plist present
- FFmpeg/ffprobe sidecars bundled
- Minimum macOS version set
- Code signing (warns unsigned)
- App process launch + clean exit
- No crash logs in `~/Library/Logs/DiagnosticReports/`

If automated launch is unreliable (Gatekeeper, no display), the script
prints exact manual verification steps.

---

## 5. First-run diagnostics

### Tauri command

```
first_run_diagnostics → FirstRunDiagnostics
```

Returns (no secrets):

| Field | Type | Description |
|---|---|---|
| `build_mode` | `"dev"` \| `"release"` | Whether built with debug assertions |
| `db_path` | string | Absolute path to SQLite file |
| `db_connected` | bool | DB query succeeded |
| `migrations_applied` | u32 | Count of successful migrations |
| `storage_root` | string | `~/CinemaOS` absolute path |
| `projects_folder_writable` | bool | Can write to `~/CinemaOS/projects/` |
| `delivery_folder_writable` | bool | Can write to `~/CinemaOS/delivery/` |
| `debug_folder_writable` | bool | Can write to `~/CinemaOS/debug/` |
| `ffmpeg_found` | bool | FFmpeg found on PATH |
| `ffprobe_found` | bool | ffprobe found on PATH |
| `ffmpeg_path` | string? | PATH location if found |
| `ffprobe_path` | string? | PATH location if found |
| `keychain_reachable` | bool | macOS Keychain accessible (not locked) |
| `gemini_key_present` | bool | Key exists in Keychain (content never returned) |
| `drive_connected` | bool | Drive refresh token in Keychain |
| `last_delivery_version` | string? | Latest delivery pack version |
| `debug_bundle_dir` | string | Path to debug bundle output dir |

**Security guarantee:** raw key content, tokens, and OAuth codes are never
included in this response.

### In-app UI

Navigate to **Native Readiness** panel (Production group in sidebar).
Click **Run First-Run Diagnostics** to populate the status board.

---

## 6. FFmpeg sidecars

### Verify sidecars are in place

```bash
ls -lh src-tauri/bin/
# ffmpeg-aarch64-apple-darwin   (should be the real binary, ~80-100 MB)
# ffprobe-aarch64-apple-darwin
```

### Verify sidecars are executable

```bash
ls -lh src-tauri/bin/ffmpeg-aarch64-apple-darwin
file src-tauri/bin/ffmpeg-aarch64-apple-darwin
# Mach-O 64-bit executable arm64
```

### Verify sidecars are bundled after build

```bash
ls src-tauri/target/aarch64-apple-darwin/release/bundle/macos/"CinemaOS Native.app"/Contents/MacOS/ffmpeg*
```

### Test sidecars work at runtime

```bash
npm run inspect:ffmpeg   # creates a real 1-second test video and verifies with ffprobe
```

---

## 7. Storage folder verification

```bash
# Check storage root is writable
ls ~/CinemaOS/
# Should contain: cinemaos.db, projects/, debug/, delivery/ (after first launch)

# Verify DB exists and has data
npm run inspect:db

# Verify delivery folder
ls ~/CinemaOS/projects/last_fare_ep1/delivery/ 2>/dev/null || echo "No delivery pack yet"

# Verify debug folder
ls ~/CinemaOS/debug/ 2>/dev/null || echo "No debug bundles yet"
```

---

## 8. Keychain verification (without printing secrets)

```bash
# Verify Gemini key is stored (shows metadata, not the key)
security find-generic-password -s "com.cinemaos.native" -a "gemini-api-key" 2>/dev/null \
  && echo "Gemini key present" || echo "Gemini key not saved"

# Verify Drive token is stored (shows metadata, not the token)
security find-generic-password -s "com.cinemaos.native" -a "drive-refresh-token" 2>/dev/null \
  && echo "Drive token present" || echo "Drive not connected"

# Run secret leak scan
npm run inspect:secrets
```

Never print secrets with `-w` flag in a terminal that may be recorded.

---

## 9. Debug bundle

The `export_debug_bundle` command exports a redacted 9-section folder:

```
~/CinemaOS/debug/debug_<timestamp>/
  app_logs.json          ← last 200 command_logs (tokens redacted)
  table_counts.json      ← row counts for 14 tables
  qa_report.json         ← latest QA run
  security_audit.json    ← latest security audit findings
  cost_audit.json        ← latest 200 quota events
  workflow_nodes.json    ← all node kinds + statuses
  delivery_status.json   ← latest delivery pack state
  env_versions.json      ← version info (no secrets)
  REDACTION_NOTE.txt     ← what was excluded and why
```

**Never included:** Gemini key, Drive tokens, OAuth codes, user media files.

### Export from in-app UI

1. Open app → Native Readiness panel → Export Debug Bundle
2. Or: Audit Center → Export Debug Bundle (when added)

### Export from browser dev console

```javascript
window.__invoke('export_debug_bundle', {})
```

---

## 10. Release verification

```bash
npm run verify:release
```

Runs all 10 checks: cargo fmt, cargo check, typecheck, build,
test:e2e:trace (75 tests), inspect:db, inspect:ffmpeg, inspect:media,
inspect:secrets, package:check.

---

## 11. Acceptance criteria (Phase F)

- [x] `cargo fmt` passes
- [x] `cargo check` passes (0 errors)
- [x] `npm run typecheck` passes
- [x] `npm run build` passes
- [x] `npm run test:e2e:trace` passes (75/75 tests)
- [x] `npm run smoke` passes
- [x] `npm run inspect:db` passes
- [x] `npm run inspect:ffmpeg` passes
- [x] `npm run inspect:media` passes
- [x] `npm run inspect:secrets` passes
- [x] `npm run package:check` passes (29/29)
- [x] `npm run inspect:package` exists — passes or produces clear unsigned-build notes
- [x] `npm run native:smoke` exists — passes or produces manual verification steps
- [x] `first_run_diagnostics` exists and exposes no secrets
- [x] Native Readiness panel renders and shows diagnostics
- [x] Debug bundle still redacts secrets
- [x] No Veo/image generation added
- [x] No external editor introduced
- [x] No existing render/Gemini/security/self-heal/audit/delivery behavior breaks

---

## 12. Security invariants (unchanged from Phase E)

- Gemini key: macOS Keychain only, never printed, never in logs/SQLite/frontend
- Drive refresh token: Keychain only
- Drive access token: in-memory only, never persisted
- SQLite: email/scopes/folder_id/share_link only (no tokens)
- Frontend: `DriveStatus` (no tokens), `FirstRunDiagnostics` (booleans only)
- Debug bundle: tokens replaced with `[REDACTED]`
- `live:gemini` and `live:drive`: require `--confirm` flag
- No Veo generation, no image generation (manual fallback offered)
