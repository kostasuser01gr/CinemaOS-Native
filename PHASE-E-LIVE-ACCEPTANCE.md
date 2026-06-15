# Phase E — Live Acceptance & Release Hardening

CinemaOS Native v0.5 release hardening: live smoke tests, debug bundles,
release verification, and packaging sanity checks.

---

## What was added in Phase E

| Artifact | Purpose |
|----------|---------|
| `npm run live:gemini -- --confirm` | Opt-in live Gemini smoke (2 API calls, < 0.001 credits) |
| `npm run live:drive -- --confirm` | Opt-in live Drive OAuth + upload smoke |
| `npm run verify:release` | Full release pipeline check (Rust + TS + E2E + inspect) |
| `npm run package:check` | Tauri packaging sanity (config, CSP, sidecars, paths) |
| `export_debug_bundle` Tauri command | Redacted local debug zip with logs/schema/counts |
| `live_gemini_check` Tauri command | Readiness probe (no live call) |
| `live_drive_check` Tauri command | Drive connection readiness probe (no live call) |
| 11 Playwright tests (54–64) | Phase E regression + debug bundle + live guard tests |

---

## Running live Gemini smoke safely

**Prerequisites:**
- Gemini API key saved in macOS Keychain (via the app Settings panel)
- Network access to `generativelanguage.googleapis.com`

```bash
# This will prompt you to read the notice and re-run with --confirm
npm run live:gemini

# Explicitly confirm to run (makes exactly 2 API calls):
npm run live:gemini -- --confirm
```

**What it does:**
1. Loads the key from macOS Keychain (`security find-generic-password`) — never prints it
2. Sends: `"Reply with exactly: CinemaOS Gemini live smoke OK"` (max 20 tokens)
3. Sends a structured JSON prompt (max 50 tokens, `responseMimeType: application/json`)
4. Verifies both responses match expected shapes
5. Runs `npm run inspect:secrets` to confirm no key appeared in artifacts

**What it never does:**
- Log or print the raw API key
- Run batch generation
- Call Veo or image routes
- Upload anything
- Run without `--confirm`

---

## Running live Drive smoke safely

**Prerequisites:**
- Connect Drive first: `npm run tauri:dev` → Delivery Center → Connect Drive
- `DRIVE_CLIENT_ID` set at build time (or skip — script gracefully exits)

```bash
npm run live:drive -- --confirm
```

**What it does:**
1. Loads refresh token from Keychain — never prints it
2. Exchanges refresh token for access token — never prints it
3. Creates a temporary `CinemaOS-DriveSmoke-DeleteMe` folder
4. Uploads a `< 200 B` plain-text file
5. Verifies the file exists
6. Deletes the test folder (cleanup)
7. Runs `npm run inspect:secrets`

**What it never does:**
- Print `access_token` or `refresh_token`
- Upload user media
- Run without `--confirm`
- Auto-upload on app launch

---

## Rotating / revoking the Gemini key

```bash
# In the running app:
# Settings → Rotate Key → paste new key → Save

# Or via CLI (deletes from Keychain):
# Run the app: npm run tauri:dev → Settings → Delete Key
```

After rotation, re-run `npm run live:gemini -- --confirm` to verify the new key.

---

## Disconnecting Drive

```bash
# In the app:
# Delivery Center → Google Drive → Disconnect Drive
```

This removes the refresh token from macOS Keychain and clears in-memory state.
It does NOT delete any files already uploaded to Drive.

---

## Verifying no token/key leakage

```bash
npm run inspect:secrets
```

Scans: `output/`, project logs, SQLite dump for `AIza*` patterns.
Also checks `CINEMAOS_SECRET_SENTINEL` if set.

For Drive tokens (`ya29.*`), the security audit command checks:
- `command_logs` table
- `delivery_packs` columns
- `drive_oauth_meta` table

Run in the app: Audit Center → Run Security Audit (checks 7–9 are Drive-specific).

---

## Release verification

```bash
npm run verify:release
```

Runs in sequence:
1. `cargo fmt` — format Rust
2. `cargo check` — compile check
3. `npm run typecheck` — TypeScript
4. `npm run build` — Vite production build
5. `npm run test:e2e:trace` — all 64 Playwright tests with traces
6. `npm run inspect:db` — DB invariants
7. `npm run inspect:ffmpeg` — FFmpeg sidecar
8. `npm run inspect:media` — real media seed
9. `npm run inspect:secrets` — secret leak scan
10. `npm run package:check` — packaging sanity

Exit code 0 = all passed. Non-zero = blocked.

---

## Packaging check

```bash
npm run package:check
```

Verifies (without building a signed release):
- `tauri.conf.json` is readable and has correct `identifier`, `productName`, `version`
- Deep-link scheme `cinemaos://` is configured
- CSP `connect-src` allows only Google APIs (no wildcard)
- `bin/ffmpeg-aarch64-apple-darwin` and `bin/ffprobe-aarch64-apple-darwin` exist and are executable
- `~/CinemaOS/`, `~/CinemaOS/projects/`, and `~/CinemaOS/debug/` are writable
- All five SQL migrations are present
- `scripts/live-gemini.sh` and `scripts/live-drive.sh` exist
- Opt-in guard works (both exit 1 without `--confirm`)

---

## Exporting a redacted debug bundle

In the app, call the `export_debug_bundle` command (e.g. from the Audit Center
or dev console). It writes to `~/CinemaOS/debug/debug_<timestamp>/` and returns:

```json
{
  "bundle_path": "~/CinemaOS/debug/debug_20260613_120000",
  "included": ["app_logs.json", "table_counts.json", "qa_report.json",
               "security_audit.json", "cost_audit.json", "workflow_nodes.json",
               "delivery_status.json", "env_versions.json", "REDACTION_NOTE.txt"],
  "table_counts": { "projects": 1, "shots": 12, ... },
  "env_versions": { "cinemaos_version": "0.5.0", "tauri": "2.x", ... }
}
```

**Always excluded:**
- Gemini API key (Keychain only — never on disk)
- Drive OAuth tokens (Keychain + in-memory only)
- Raw OAuth codes
- User private media

Any `ya29.*` or `AIza*` pattern found in logs is replaced with `[REDACTED]`.

---

## Security invariants (all phases)

| Invariant | Where enforced |
|-----------|---------------|
| Gemini key in Keychain only | `credentials.rs` + `creds.rs` |
| Drive refresh token in Keychain only | `credentials.rs` + `drive.rs` |
| Drive access token in memory only | `state.rs DriveOAuthState` |
| Frontend never receives raw tokens | `DriveStatus` type (email/scopes only) |
| SQLite stores no raw tokens | Checked by security audit checks 7–9 |
| Upload requires `confirm: true` | `drive_upload_delivery_pack` guard |
| No automatic upload | UI + Rust confirm gate |
| Logs redact tokens before write | `debug.rs redact()` |
| No Veo/image generation | Not implemented — no route calls |
| No external editors | Not implemented |
