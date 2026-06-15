# Debugging Without User Screenshots

Use automated artifacts in this order:

1. `npm run test:e2e:trace`
2. `output/playwright/report/index.html`
3. A failed test's `trace.zip`, retained video, `inspection/dom.html`, and
   `inspection/accessibility.yml`
4. `output/playwright/results.json`
5. `npm run inspect:db`
6. `npm run inspect:ffmpeg`
7. Tauri terminal logs and `~/CinemaOS/projects/last_fare_ep1/logs/render_*.log`
8. SQLite `command_logs`

Playwright records console errors, uncaught page errors, failed requests, and
HTTP responses with status 400 or higher. These are attached to every test as
`runtime-errors`.

The browser test target uses the same Zustand store, typed command bindings, and
command contracts as the native app, backed by the deterministic browser mock.
Use `npm run verify:native` for Rust, SQLite, and local FFmpeg verification.

Maestro is optional. It is not installed in the verified environment, and its
desktop automation does not reliably target a Tauri macOS WebView. Playwright is
therefore the primary UI inspector; Apple accessibility automation can be used
for a final native-window smoke check.

Only request a user screenshot when traces, video, DOM, accessibility output,
native logs, database state, and render logs cannot explain a visual-only issue.

## Gemini diagnostics

Route state and safe failed structured responses are inspectable without the key:

```bash
sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT route,status,model_id,detail,last_error,checked_at FROM api_route_status
   WHERE route LIKE 'gemini_%' OR route='veo_video';"

sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT action,error,length(response),at FROM ai_debug_responses ORDER BY at DESC LIMIT 10;"

sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT ts,level,command,msg FROM command_logs
   WHERE command LIKE 'gemini.%' OR command IN
   ('script.adapt','prompts.generate','characters.create_bible',
    'locations.create_bible','qa.ai_review') ORDER BY id DESC;"
```

Run `/detect-routes` after saving/testing a key. `gemini_image` and `veo_video`
remain `manual_fallback` in Phase 4. For an invalid response, inspect the
bounded `ai_debug_responses.response`; project rows are not changed.

Check artifacts for accidental key material using a known non-secret sentinel:

```bash
rg -a "YOUR_SENTINEL" output ~/CinemaOS 2>/dev/null
```

An empty result is expected. Do not use a real key as the sentinel.
Do not enable Playwright tracing around real credential entry: Playwright records
input action parameters independently of CinemaOS.

Use the automated artifact scan after traced tests:

```bash
npm run inspect:secrets
```

## Gated generation diagnostics (Phase I)

### Check audit trail after a gated generation call

```bash
sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT created_at, route, action, model, status, validation_errors, error_redacted
   FROM gemini_gated_events ORDER BY rowid DESC LIMIT 10;"
```

Fields: `status` is `ok`, `validation_errors`, or `failed`. `error_redacted`
contains the redacted error message (no key material). `retry_suggested=1` means
the model returned non-JSON or validation failed.

### Schema validation errors in structured JSON

```bash
sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT validation_errors, retry_suggested FROM gemini_gated_events
   WHERE route='gemini_text' AND status='validation_errors' ORDER BY rowid DESC LIMIT 5;"
```

Validation errors are a JSON array of strings like `"title: expected type 'string', got 'number'"`.
If `retry_suggested=1`, the model returned non-JSON — retry with a more explicit prompt.

### Capability gate blocking gated generation

If `generate_text_gated` returns a `route_unavailable` error:

```bash
sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT model_name, capability_kind, available FROM gemini_capabilities
   WHERE capability_kind='text_generation';"
```

If empty: run capability discovery first (Capability Center → Discover Gemini Capabilities
or `npm run live:capabilities -- --confirm`).

### Key leakage check after gated generation

```bash
npm run inspect:secrets
# Should output: "No Gemini-shaped key or configured sentinel found"
```

After a live run: `npm run live:gemini:gated -- --confirm` calls `inspect:secrets`
automatically at the end.

## Gemini capability diagnostics (Phase H)

### No models returned after discovery

```bash
# Check the credential status table:
sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT service, key_exists, status, last_tested FROM credential_status;"

# Check what was stored:
sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT model_name, capability_kind, available FROM gemini_capabilities LIMIT 20;"
```

If `gemini_capabilities` is empty after clicking Discover:

1. Confirm a Gemini key is saved (Command Center → key status shows green)
2. Check your API key has models: `npm run live:capabilities -- --confirm`
3. Check for HTTP errors in `command_logs`: `SELECT msg FROM command_logs WHERE command='discover_gemini_capabilities' ORDER BY rowid DESC LIMIT 5;`

### Capability gate blocking a route unexpectedly

```bash
# See what capabilities are stored:
sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT capability_kind, count(*) FROM gemini_capabilities GROUP BY capability_kind;"
```

Re-run discovery after key rotation: Capability Center → Discover Gemini Capabilities.

### Image/Veo route disabled even with models present

This is by design in Phase H. Image and Veo generation are not yet implemented.
The gate returns `allowed: false` regardless of `image_generation_available` or
`veo_video_available` until a future phase adds the generation handlers.

### Key leakage check after discovery

```bash
npm run inspect:secrets
# Should output: "No Gemini-shaped key or configured sentinel found"

# After live capability CLI:
npm run live:capabilities -- --confirm
# Script calls inspect:secrets at the end automatically
```

## Native build diagnostics (Phase G)

### Binary name mismatch

Tauri normalizes `productName` to kebab-lowercase for the executable. `CinemaOS Native` becomes `cinemaos-native`. Scripts that check for `$APP_NAME` as the binary name will fail. Always use:

```text
APP_PATH/Contents/MacOS/cinemaos-native
```

### DMG glob with spaces

The DMG filename contains a space (`CinemaOS Native_0.2.0_aarch64.dmg`). Bash glob expansion via an unquoted variable splits on spaces before globbing. Use an in-place quoted glob:

```bash
shopt -s nullglob
DMG_FILES=("$BUNDLE_DIR/dmg/${APP_NAME}_"*.dmg)
shopt -u nullglob
```

### Signing warning "code has no resources but signature indicates they must be present"

This is expected on a local dev build when no Apple Developer certificate is used. The app runs normally — macOS allows locally built apps without a quarantine attribute. To sign for distribution:

```bash
codesign --deep --force --options runtime \
  -s "Developer ID Application: Your Name (TEAMID)" \
  "src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app"
```

### App process check

```bash
pgrep -f "CinemaOS Native"   # should return a PID after launch
pkill -f "CinemaOS Native"   # clean kill
ls ~/Library/Logs/DiagnosticReports/ | grep -i cinemaos  # should be empty
```

## Native packaging diagnostics (Phase F)

### First-run diagnostics

Run from the **Native Readiness** panel or via the Tauri command surface:

```bash
# In browser dev console (dev server running):
# window.__invoke('first_run_diagnostics', {})
```

Returns: DB path, connection status, migrations applied, folder writability,
FFmpeg/ffprobe found, Keychain reachable, Gemini key present (bool only),
Drive connected (bool only), last delivery version, debug bundle dir.

**No secrets are returned** — only boolean flags for credentials.

### Package inspection

```bash
npm run inspect:package
```

Checks .app structure, sidecars, identifier, signing, quarantine. Safe to run
without a signed build — expected output is PASS with unsigned warnings.

### Native smoke

```bash
npm run native:smoke
```

Automates launch verification and prints manual steps for the Gatekeeper flow.

### Gatekeeper / unsigned build

```bash
# Check quarantine on .app
xattr -l "src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app"

# Remove quarantine (allows first launch without right-click → Open)
sudo xattr -rd com.apple.quarantine \
  "src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app"

# Verify signing status
codesign --verify --verbose=2 \
  "src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app"
```

### FFmpeg sidecar verification

```bash
# Check sidecars are present and executable in the built .app
ls -lh "src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app/Contents/MacOS/ffmpeg"*
ls -lh "src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app/Contents/MacOS/ffprobe"*

# If missing: the source binaries were not present at build time
ls -lh src-tauri/bin/ffmpeg-aarch64-apple-darwin
ls -lh src-tauri/bin/ffprobe-aarch64-apple-darwin
```

### Storage folder verification

```bash
ls ~/CinemaOS/              # projects/, debug/, delivery/, cinemaos.db
ls ~/CinemaOS/projects/     # last_fare_ep1/ (seeded on first launch)
ls ~/CinemaOS/debug/        # debug_<timestamp>/ dirs from Export Debug Bundle
ls ~/CinemaOS/delivery/     # only created when a delivery pack is built
```

### Crash log check

```bash
ls -lt ~/Library/Logs/DiagnosticReports/ | grep -i cinemaos | head -5
# Empty = no crashes. If a crash report exists, open it to see the crash address.
```

## Debug bundle export

When a issue cannot be diagnosed from traces alone, export a redacted debug bundle:

```bash
# In the running app, call from dev console:
# window.__invoke('export_debug_bundle', {})
```

Or invoke via the app UI (Audit Center → Export Debug Bundle when added).

The bundle lands at `~/CinemaOS/debug/debug_<timestamp>/` and contains:

- `app_logs.json` — last 200 command_logs entries (token patterns redacted)
- `table_counts.json` — row counts for 14 key tables
- `qa_report.json` — latest QA run checks
- `security_audit.json` — latest security audit findings
- `cost_audit.json` — latest 200 quota events
- `workflow_nodes.json` — all node kinds, labels, statuses
- `delivery_status.json` — latest delivery pack state
- `env_versions.json` — cinemaos version, os, arch, tauri, db_mode
- `REDACTION_NOTE.txt` — lists what was excluded and why

**Never included:** Gemini key, Drive tokens, OAuth codes, user media.

## Drive token leakage check

```bash
# Check security audit findings 7-9 (Drive token checks):
sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT check_name, passed FROM security_audits
   ORDER BY created_at DESC LIMIT 1;" 2>/dev/null || echo "No audit run yet"

# Quick scan for token patterns:
npm run inspect:secrets

# Full security audit via the app:
# Audit Center → Run Security Audit
```

Findings 7–9 check `command_logs`, `delivery_packs`, and `drive_oauth_meta`
for `ya29.*` (Drive access token) patterns.

## Real-render diagnostics

```bash
npm run inspect:media
npm run render:real-smoke
npm run inspect:db
ffprobe -v error -show_streams -show_format \
  ~/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4
```

`render_jobs.render_mode` explains whether a job used real files, simulation,
missing-media fallback, or FFmpeg-unavailable fallback. Real acceptance must
persist `real_render`; a completed simulated job is not counted as real media.

Verify the Phase 4D duration and codecs directly:

```bash
ffprobe -v error \
  -show_entries stream=codec_type,codec_name,width,height \
  -show_entries format=duration \
  -of json ~/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4

sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT SUM(dur) FROM timeline_items
   WHERE project_id='last_fare_ep1' AND track_id='tk_video';"
```

Both durations must be between 75 and 90 seconds. The final streams must be
H.264 video at 1080x1920 and AAC audio.

## Phase K: AI Draft Versioning + Review Debugging

**Versions not appearing after generate:**
`list_ai_draft_versions` lazily creates version 1 on first call. If the draft was
generated before Phase K was deployed, calling `loadDraftVersions(draftId)` from
the store will trigger lazy creation. Check:
```sql
SELECT * FROM ai_draft_versions WHERE draft_id = '<id>' ORDER BY version_number;
```

**Diff returns unexpected rows:**
The diff engine is deterministic (BTreeSet key sort, recursive). If tokens were
redacted, strings containing `AIza`, `ya29.`, `access_token`, `refresh_token`
appear as `[REDACTED]` in diff output. Check the content_hash columns:
```sql
SELECT version_number, content_hash, source FROM ai_draft_versions
WHERE draft_id = '<id>' ORDER BY version_number;
```

**Commit preview blocks unexpectedly:**
`preview_ai_draft_commit` is read-only. Two permanent blockers:
1. `qa_suggestions` artifact type — never committable (not yet implemented).
2. Status is not `approved` — approve first.
Check:
```sql
SELECT id, status, artifact_type FROM ai_draft_artifacts WHERE id = '<id>';
```

**Rollback appears to lose data:**
Rollback is append-only. It creates a new version with `source=rollback`. Old
versions are never deleted. Check that `version_number` increased after rollback.

**Review events missing after add note:**
`add_ai_draft_review_note` requires `confirm=true`. If it silently failed, check
the store action — errors are swallowed with `.catch(() => null)`. Call
`api.aiDraftReview.addNote(true, draftId, note)` directly in the console.

## Phase M: Commit Intelligence + Plan Merge + Human Review Queue Debugging

**Enqueue returns 'blocked' immediately:**
The queue row inherits blocker_count from the plan's `blockers_json`. If the draft had unresolved
conflicts at plan time, the plan carries blockers and the queue row is created as 'blocked'. Fix the
conflicts (generate resolution suggestions → accept → re-plan), then re-enqueue:

```sql
SELECT id, status, blockers_json FROM ai_commit_plans WHERE id = '<plan_id>';
```

**update_ai_commit_queue_status returns confirm_required:**
Status transitions to `approved`, `rejected`, `blocked`, `applied`, `reverted` require `confirm=true`.
`pending` and `in_review` do not. Pass `{ confirm: true }` from the store action.

**compare_ai_commit_plans not storing links:**
`compare_ai_commit_plans` inserts a row into `ai_commit_plan_links` using `INSERT OR IGNORE`, so
duplicate compares for the same pair are silently skipped. The comparison result is still returned.
Check existing links:

```sql
SELECT * FROM ai_commit_plan_links
WHERE source_plan_id = '<id>' OR target_plan_id = '<id>';
```

**validate_ai_commit_merge_group stays 'draft' despite no visible blockers:**
The validator re-runs `compare_ai_commit_plans` for every pair of included plans to detect
inter-plan row conflicts. If two plans target the same row in the same table with the same
`target_id`, a blocker is injected at validation time even if each plan was individually clean.
Exclude one plan from the group or resolve the row conflict first.

**apply_ai_commit_merge_group rejected with blockers:**
The group must be in 'validated' status (no blockers) before applying. Run
`validate_ai_commit_merge_group` first. If validation re-discovers blockers, the group stays 'draft'.

**Queue report review_notes shows [REDACTED]:**
Expected behaviour. Strings containing `AIza`, `ya29.`, `access_token`, `refresh_token` in
`review_notes` are redacted in `export_ai_commit_queue_report`. Original values remain in the DB.

## Phase L: Safe Commit Orchestrator Debugging

**Apply rejected with "Draft must be approved":**
`apply_ai_commit_plan` re-checks draft status at apply time. If the draft was un-approved
between plan creation and apply, the apply will fail. Approve the draft and create a new plan:
```sql
SELECT id, status FROM ai_draft_artifacts WHERE id = '<draft_id>';
```

**Apply rejected with "Plan has N blocker(s)":**
The plan's `blockers_json` field lists all blockers. Check with:

```sql
SELECT id, status, blockers_json FROM ai_commit_plans WHERE draft_id = '<draft_id>';
```

Use `inspect_ai_commit_conflicts` to re-run conflict detection without creating a new plan.

**Revert not available:**
`revert_ai_commit_plan` requires an `available` undo record. Check:

```sql
SELECT id, status FROM ai_commit_undo_records WHERE commit_plan_id = '<plan_id>';
```

If status is `reverted`, the plan has already been reverted. Create a new commit plan.

**Audit pack shows [REDACTED]:**
Expected behaviour. Strings containing `AIza`, `ya29.`, `access_token`, `refresh_token`
are redacted in `export_ai_commit_audit_pack`. The original values remain in the database;
only the export JSON is redacted.

**Operations list empty after plan creation:**
Check that the draft's `content_json` contains the expected items array
(`scenes`, `prompts`, `characters`, or `locations`). An empty or missing array produces
a blocker and no insert operations:

```sql
SELECT content_json FROM ai_draft_artifacts WHERE id = '<draft_id>';
```

## Phase O: Release Control Center

**Readiness checks show npm_build_passed as FAIL/blocker:**
This is intentional in the browser mock backend — `npm_build_passed` is set to `fail/blocker`
so that `create_release_manifest` produces `blocker_count > 0`, enabling e2e test 229 to verify
that `create_release_gate_decision(approved)` is correctly blocked. In the Rust backend, this
check is advisory (warn/warning) because the app cannot verify npm build status internally.

**Gate approval rejected — Cannot approve release: blocker_count > 0:**
Expected when the release manifest has blocker-severity readiness failures. Resolve each
blocker shown in `explain_release_blockers`, re-run `run_release_readiness_checks`, create a
new manifest, then approve the gate.

**Recovery drill returns "failed" — No snapshots available:**
The `snapshot_restore` drill requires at least one applied commit plan that created an undo
snapshot. Apply a commit plan via the Commit tab first.

**create_release_gate_decision requires confirm=true:**
Expected. Call with `confirm: true` or use the Approve/Reject buttons in the Release tab
which always pass `confirm=true`.

**run_release_recovery_drill requires confirm=true:**
Expected. All recovery drills require explicit confirmation to prevent accidental execution.
The Release tab's "Run DB Integrity Drill" button always passes `confirm: true`.

**Release tab not visible:**
The "Release" tab is the 10th tab in the detail panel. It only appears when a draft is
selected (same as Observability, Commit, Queue, Merge tabs). Select any draft artifact first.

**Migration 0013 not applied:**
Apply via sqlite3 (not sqlx, which cannot run PRAGMA outside a transaction):
```bash
sqlite3 ~/CinemaOS/cinemaos.db < src-tauri/migrations/0013_release_control_center.sql
```

**export_release_control_report shows all zeros:**
Run `run_release_readiness_checks` and `create_release_manifest` first. The export aggregates
from stored data; if no checks have run, all counts will be zero.

## Phase P: Release Candidate Gate

### RC run stuck in "running" status

`run_release_candidate_checks` must be called with `confirm=true`. If omitted, a
`ConfirmRequired` error is returned and the run status stays "running". The mock backend
and Rust command both enforce this.

### RC approval blocked unexpectedly

`create_release_candidate_approval` with `decision="approved"` checks: `blocker_count == 0`,
`tests_failed == 0`, `tests_flaky == 0`, and run status is "passed" or "passed_with_warnings".
Check these values on the RC run row. If `tests_flaky > 0`, ensure the Phase I flaky test fix
is applied (`waitForFunction` in phase-i.spec.ts + `__cinemaInvokeReady` in main.tsx).

### Phase I flaky test still flaking after fix

Verify: `grep -q "waitForFunction" tests/e2e/phase-i.spec.ts` → must match.
Verify: `grep -q "__cinemaInvokeReady" src/main.tsx` → must match.
If both are present, confirm `globalThis` is used (not `window`) to avoid the SonarQube
S7764 warning, and check that the `waitForFunction` appears in BOTH tests 102 and 103.

### RC check `flaky_test_fix_in_place` reports fail in Rust

The Rust check reads `tests/e2e/phase-i.spec.ts` and searches for "waitForFunction". If the
file exists but lacks the string, the check is `fail/blocker`. Run from the project root so
the relative path resolves. In browser mode this check always returns `pass/info` from the mock.

## Phase Q: Native Workspace Layer

### NativeWorkspaceShell not visible

Verify `src/App.tsx` imports `NativeWorkspaceShell` from `@components/NativeWorkspaceShell`
and wraps the return with `<NativeWorkspaceShell>...</NativeWorkspaceShell>`.
Check that `data-testid="native-workspace-shell"` appears on the root wrapper div in
`src/components/NativeWorkspaceShell.tsx`.

### Floating panels not draggable

The `useDrag` hook in `NativeWorkspaceShell.tsx` attaches `mousemove`/`mouseup` listeners
to `window`. In test environments, ensure the test interacts with the page (not an iframe).
Drag handlers call `moveFloatingPanel` which updates the Zustand `floatingPanels` slice.

### `workspacePaletteOpen` not toggling

The `setWorkspacePalette` action sets `{ workspacePaletteOpen: open }` in the store.
The `WorkspaceCommandPalette` component renders `null` when `workspacePaletteOpen === false`,
and the full overlay when `true`. The ⌘K shortcut in `useWorkspaceShortcuts` also toggles it.
Verify the keyboard handler uses `e.metaKey || e.ctrlKey`.

### `native-shortcut-overlay` not visible

The `NativeShortcutOverlay` renders only when `floatingPanels.length > 0`. To make it
visible: open a floating panel first (`btn-open-float-release` or `btn-open-float-rc`),
then check for the overlay.

### `export_native_workspace_report` returns wrong `project_id`

The store action calls `api.nativeWorkspace.exportReport(p.id)` where `p = get().project`.
If `loadProject` was called with `"cinemaos-native"` but the mock returned a project with
a different id (e.g., `"last_fare_ep1"`), the export call passes the wrong id.
Fix: the mock's `load_project` case now echoes `args.id` back in the returned project:
`return r(args?.id ? { ...db.project, id: args.id } : db.project)`.

### Recovery point restore requires confirm

`restore_native_workspace_recovery_point` (Rust) and the mock both require `confirm=true`.
The store's `restoreWorkspaceRecoveryPoint` action passes `confirm=true` internally.
Direct `mockInvoke` calls that omit `confirm` will receive `kind: "confirm_required"`.
