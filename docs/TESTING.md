# Testing Workflow

## Fast checks

```bash
npm install
npm run typecheck
npm run build
cd src-tauri && cargo check
```

No lint command is configured because the repository does not currently include
an ESLint setup.

## Browser E2E

```bash
npm run test:e2e
npm run test:e2e:headed
npm run test:e2e:trace
npm run inspect:ui
```

Coverage includes boot/no blank screen, runtime error capture, DB/FFmpeg status,
slash-command confirmation, draft/final render state, QA score update, persisted
timeline items, persisted caption rows, Gemini key status/save/test/delete mocks,
route states, natural-language command suggestions, mocked prompt generation,
invalid JSON state protection, and manual fallback.

Artifacts:

- HTML report: `output/playwright/report/index.html`
- JSON report: `output/playwright/results.json`
- Per-test traces/videos/screenshots: `output/playwright/test-results/`
- Failure DOM/ARIA snapshots: each failed test's `inspection/` directory

## Native and data checks

```bash
npm run inspect:db
npm run inspect:ffmpeg
npm run verify:native
```

`inspect:ffmpeg` creates a real one-second 1080x1920 H.264/AAC file under
`output/ffmpeg/` and verifies its metadata with ffprobe. Native project renders
use an explicit fallback mode when the seeded source media files are absent.

## Phase 4D acceptance

```bash
npm run verify:phase4d
```

This seeds and validates 12 deterministic clips, performs an 80-second real
render with caption/watermark overlays, checks ffprobe output, runs native QA,
then runs build, Rust, traced E2E, smoke, DB, FFmpeg, and secret-leak checks.
The expected real-media QA result is 12/13 (92%); Drive delivery is the only
intentionally unresolved check.

## Full-loop smoke

```bash
npm run smoke
```

This checks TypeScript, app boot, seeded state, final render completion, and QA
transition without relying on a user-provided screenshot.

No test requires a real Gemini key. The browser mock recognizes:

- `/generate-prompts` for a successful strict-JSON result.
- `/generate-prompts --invalid-json` for validation/fallback behavior.
- `/generate-prompts --route-unavailable` for route fallback.
- `--dry-run` and `--manual` for no-network previews.

After a trace run, verify a non-secret sentinel is absent:

```bash
rg -a "YOUR_SENTINEL" output/playwright || true
```

The credential-entry E2E case explicitly disables tracing because Playwright
records `fill()` parameters and password input snapshots. It still asserts that
the runtime value is absent from rendered text and command logs. All route,
generation, validation, and fallback cases remain traced.

The live Gemini smoke is intentionally opt-in and is not run in CI. It requires
a Keychain credential plus an explicit confirmation in Command Center.

## Phase I: Production Gemini Gated Generation

**Gated generation smoke (opt-in, ~2 small text calls):**

```bash
npm run live:gemini:gated -- --confirm
# Loads key from Keychain (never printed)
# Calls generateContent (text) + generateContent (structured JSON)
# Verifies no key pattern in responses
# Runs inspect:secrets
```

Without `--confirm` → exits 1. Verified in test 101.

**Gated generation tests (mock mode):**

```bash
npm run test:e2e:trace   # 103/103 — tests 89–103 are Phase I
```

Test coverage:

- 89: `generate_text_gated` refuses without `confirm=false`
- 90: returns text result in mock mode
- 91: result contains no raw API key
- 92: `generate_structured_json_gated` refuses without confirm
- 93: returns structured result in mock mode
- 94: result contains no raw API key
- 95: Gemini Production panel renders via nav
- 96: text button shows result
- 97: structured JSON button shows result
- 98: no image/Veo generation called
- 99: `tokens_estimated` is a positive integer
- 100: mock returns object matching schema keys
- 101: `live-gemini-gated.sh` guard verified
- 102: store `generateTextGated` updates `gatedTextResult` slice
- 103: store `generateStructuredJsonGated` updates `gatedStructuredResult` slice

**Package check (includes Phase I):**

```bash
npm run package:check   # 35/35
```

Checks migrations 0006 + 0007, live-capabilities and live-gemini-gated
existence and opt-in guards.

## Phase H: Gemini capability gate

**Capability discovery (opt-in, one model-list call):**

```bash
npm run live:capabilities -- --confirm
# GET /v1beta/models only — no generation calls
# Prints safe model summary; runs inspect:secrets after
```

Without `--confirm` → exits 1. Verified in test 86.

**Capability gate unit tests (mock mode):**

```bash
npm run test:e2e:trace   # 88/88 — tests 77–88 are Phase H
```

Test coverage:

- 77: `discover_gemini_capabilities` refuses without `confirm=false`
- 78: mock discovery returns safe metadata (no secrets)
- 79: no API key appears in returned object
- 80: no image/Veo generation called during discovery
- 81: capability gate disables all routes when capabilities=null
- 82: image route disabled when not in capability metadata
- 83: Veo route disabled when not in capability metadata
- 84: Capability Center panel renders via nav
- 85: Discover button shows result in mock mode
- 86: `live:capabilities` script refuses without `--confirm`
- 87: `get_gemini_capabilities` returns null before discovery
- 88: capability result contains no token-shaped strings

## Phase G: Real native build + local launch acceptance

**Full build verification (Phase G acceptance):**

```bash
npm run tauri:build       # aarch64-apple-darwin release, ~13 min, 0 errors
npm run inspect:package   # 12 checks → PASS: 12 FAIL: 0 WARN: 1 (unsigned)
npm run native:smoke      # 10 checks → PASS: 10 FAIL: 0
npm run inspect:secrets   # no token patterns in artifacts
npm run inspect:db        # DB invariants verified
npm run inspect:media     # 12 clips, 80s, H.264+AAC verified
npm run inspect:ffmpeg    # synthetic render verified
npm run live:gemini       # → exits 1 (opt-in guard active)
npm run live:drive        # → exits 1 (opt-in guard active)
npm run test:e2e:trace    # 76/76 passing
npm run smoke             # clean
npm run package:check     # 29/29
```

Script fixes applied in Phase G:

- `scripts/inspect-package.sh`: binary name check uses `cinemaos-native` (Tauri kebab-lowercase); DMG glob properly quoted for filenames with spaces.
- `scripts/native-smoke.sh`: same binary name fix.

## Phase F: Native packaging + real local acceptance

**Package inspection (no signed build required):**

```bash
npm run inspect:package
```

Checks .app and .dmg (11 checks): identifier, product name, version, min macOS,
FFmpeg/ffprobe sidecars, signing status, quarantine, hardened runtime.
Expected: PASS with unsigned-build warnings for dev.

**Native launch smoke:**

```bash
npm run native:smoke
```

Verifies .app structure, sidecar presence, signing, and attempts automated launch.
Prints exact manual verification steps when automated launch needs Gatekeeper approval.

**First-run diagnostics (in-app or mock):**

```bash
# Via mock (in Playwright / browser preview):
# mockInvoke("first_run_diagnostics", {}) → FirstRunDiagnostics
# No secrets in response — booleans only for gemini_key_present / drive_connected.

# Via native app:
# Navigate to Native Readiness panel → Run First-Run Diagnostics
```

**Debug bundle export:**

```bash
# In-app: Native Readiness panel → Export Debug Bundle
# Lands at: ~/CinemaOS/debug/debug_<timestamp>/
# Tokens replaced with [REDACTED] before write.
```

## Phase E: Live acceptance + release hardening

**Release verification (all checks):**

```bash
npm run verify:release
```

Runs: `cargo fmt`, `cargo check`, `typecheck`, `build`, `test:e2e:trace` (64 tests),
`inspect:db`, `inspect:ffmpeg`, `inspect:media`, `inspect:secrets`, `package:check`.

**Packaging sanity (no signed build):**

```bash
npm run package:check
```

Validates Tauri config, CSP, deep-link scheme, FFmpeg sidecars, writable paths,
and opt-in script guards.

**Live Gemini smoke (opt-in, 2 API calls, < 0.001 credits):**

```bash
npm run live:gemini -- --confirm
```

Requires Gemini key in Keychain. Never prints the key. Runs `inspect:secrets` after.

**Live Drive smoke (opt-in, creates + deletes a temp folder):**

```bash
npm run live:drive -- --confirm
```

Requires prior OAuth connection in the app. Never prints tokens. Runs `inspect:secrets` after.

**Debug bundle export (in-app command):**

Invoke `export_debug_bundle` from the app or dev console. Writes a redacted folder
to `~/CinemaOS/debug/debug_<timestamp>/` with 9 sections. Token-shaped strings
are replaced with `[REDACTED]`. See `PHASE-E-LIVE-ACCEPTANCE.md` for the full runbook.

**Phase K: AI Draft Review + Versioning smoke (mock/local, no credits):**

```bash
npm run workflow-draft:review-smoke -- --confirm
```

Runs entirely in mock mode. Checks all Phase K source files, typecheck, cargo check,
and Phase K Playwright tests. No Gemini calls. No credits consumed. No draft committed.

**Phase K: E2E tests only:**

```bash
npx playwright test tests/e2e/phase-k.spec.ts
```

21 tests (122–142). All mock backend. Covers: lazy v1 creation, confirm guards,
version numbering, append-only rollback, fork/duplicate, review notes, events,
diff engine (identical + changed), commit preview (approved/qa_suggestions/draft),
store actions, and tab strip UI rendering.

**Phase L: Safe Commit Orchestrator smoke (mock/local, no credits):**

```bash
npm run workflow-commit:smoke -- --confirm
```

Runs entirely in mock mode. Checks all Phase L source files, typecheck, cargo check,
and Phase L Playwright tests. No Gemini calls. No credits consumed. No auto-commit.
No project content overwritten without transaction + snapshot + audit trail.

**Phase L: E2E tests only:**

```bash
npx playwright test tests/e2e/phase-l.spec.ts
```

21 tests (143–163). All mock backend. Covers: conflict detection (not-approved/approved/
qa_suggestions), plan creation, plan retrieval, apply guards (confirm/blockers), apply
happy path (snapshot + undo record), snapshot retrieval, undo record retrieval, validate,
revert guards (confirm/unapplied), revert happy path, append-only invariant, audit export,
UI tab rendering, not_found error cases.

**Phase M: Commit Intelligence + Queue smoke (mock/local, no credits):**

```bash
npm run workflow-commit-queue:smoke -- --confirm
```

Runs entirely in mock mode. Checks all Phase M source files, typecheck, cargo check. No
Gemini calls. No credits consumed. No auto-commit. Phase L transactional guarantees preserved.

**Phase M: E2E tests only:**

```bash
npx playwright test tests/e2e/phase-m.spec.ts
```

25 tests (164–188). All mock backend. Covers: enqueue (pending/blocked/not_found), list queue,
update status (confirm guards, transition, notes, invalid status), compare plans (shape/not_found),
plan links, resolution suggestions (clean plan/not_found/confirm guard/accept), merge group
lifecycle (empty plan_ids/create/applied plan rejection), validate (validated|draft/not_found),
apply merge group (confirm guard/happy path/double-apply guard), reject merge group
(confirm guard/reason), queue report (redacted/total/arrays).

**Phase N: Commit Observability smoke (mock/local, no credits):**

```bash
npm run workflow-commit-observability:smoke -- --confirm
```

88 checks. Covers Phase N source files, 5 DB tables, indexes, TypeScript types + bindings,
store actions, mock cases (14 switch cases), Phase N UI tab (Observability), and 25 e2e tests.

**Phase N: E2E tests only:**

```bash
npx playwright test tests/e2e/phase-n.spec.ts
```

25 tests (189–213). All mock backend. Covers: metrics snapshot (create/list), review analytics
(refresh/get), health checks (run/list), failure recording (invalid/happy path), failure replay
(create/run/resolve), list replays, blocker explanation, observability report (redacted/total).

**Phase O: Release Control smoke (mock/local, no credits):**

```bash
npm run workflow-release-control:smoke -- --confirm
```

90+ checks. Covers Phase O source files, 6 DB tables, indexes, 12 Rust commands, TypeScript
types + bindings, store actions, mock cases (12 switch cases), Release UI tab (14 testids),
and 25 e2e tests.

**Phase O: E2E tests only:**

```bash
npx playwright test tests/e2e/phase-o.spec.ts
```

25 tests (214–238). All mock backend. Covers: Release tab render, readiness checks (run/populate),
manifest (create/render), runbook (create/list), recovery drill (run/pass/list), gate decision
(rejection with blockers, rejection happy path), blocker explanation (explain/populate),
export report (completes/button shows checkmark), confirm guard test, testid presence, all
panels coexist without errors.

## Phase P: Release Candidate Gate

**Smoke script (--confirm required):**

```bash
npm run workflow-release-candidate:smoke -- --confirm
```

80+ checks. Covers migration 0014, 4 DB tables, 7 Rust commands, TypeScript types + bindings,
store actions (7), mock cases (7 switch cases), RC Gate UI (12 testids), flaky test fix
(`__cinemaInvokeReady` signal + `waitForFunction`), and 25 e2e tests.

**Phase P: E2E tests only:**

```bash
npx playwright test tests/e2e/phase-p.spec.ts
```

25 tests (239–263). All mock backend. Covers: RC run creation, check execution (30 checks),
approval gating (blocked with blockers, succeeds when clean), report export, blocker explanation,
`tests_flaky=0` assertion (confirms Phase I fix), store action slice updates, UI panel testids.

**Phase I flaky test fix verification:**

```bash
npx playwright test tests/e2e/phase-i.spec.ts --grep "generateStructuredJsonGated" --repeat-each=10
```

Must pass 10/10 runs. Fix: `main.tsx` sets `globalThis.__cinemaInvokeReady = true` after
`configureInvoke()`. Tests 102 and 103 call `page.waitForFunction(() => !!globalThis.__cinemaInvokeReady)`
before accessing the store — eliminates the bootstrap-async / page.evaluate race.

## Phase Q: Native Workspace Layer

**Phase Q: E2E tests only:**

```bash
npx playwright test tests/e2e/phase-q.spec.ts
```

35 tests (264–298). All mock backend. Covers:

- **264–273**: Command-level — all 10 `native_workspace` commands via `mockInvoke`
- **274–283**: Store-level — 10 actions with `waitForFunction` + `loadProject("cinemaos-native")`
- **284–288**: Floating panel local state (close, minimize, pin, move, bringToFront)
- **289–298**: UI/testid — all 18 required `data-testid` attributes

**Race condition fix (all store-based tests):**

Every Phase Q store test must include:
```typescript
await page.waitForFunction(() => !!(globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady);
```
and:
```typescript
await store.loadProject("cinemaos-native");
```

**`load_project` mock and project id:**

The mock `load_project` handler returns `{ ...db.project, id: args.id }` — it echoes back
the requested id so tests that pass `"cinemaos-native"` get a project with that id. This is
needed because `exportWorkspaceReport` uses `get().project.id` as the project key.

**Smoke script:**

```bash
npm run workflow-native-workspace:smoke
# or
bash scripts/workflow-native-workspace-smoke.sh --confirm
```

82 structural checks. Must all pass before shipping.

## Phase R: Tauri Native Bridge (tests 299–328)

```bash
npx playwright test tests/e2e/phase-r.spec.ts
```

30 tests. All mock backend (Tauri runtime detection via `__TAURI_INTERNALS__`; falls back gracefully in browser). Covers:

- **299–308**: All 8 `tauri_native_bridge` commands via `mockInvoke`
- **309–318**: Store-level — 10 actions including `saveNativeWindowState` (positional params), `detectNativeBridgeCapabilities`, `exportNativeBridgeReport`
- **319–327**: UI/testid — all 9 required `data-testid` attributes visible on load
- **328**: Click `btn-detect-native-capabilities` → capability list populates

**Smoke script:**

```bash
npm run workflow-tauri-native-bridge:smoke
# or
bash scripts/workflow-tauri-native-bridge-smoke.sh --confirm
```

104 structural checks. Must all pass before shipping.

## Phase T: Warning Cleanup (no new tests)

Phase T performs Rust warning elimination only — no new E2E tests. Quality gate:

```bash
cargo check --manifest-path src-tauri/Cargo.toml 2>&1 | grep -c "^warning"
# must output 0
```

All 328 pre-existing E2E tests must continue passing after Phase T.

## Phase U: Unified QA Runner

Phase U adds a unified QA script that runs all checks in deterministic order and emits a machine-readable JSON report plus a human-readable Markdown summary.

```bash
# Fast mode (skips Playwright + Tauri build)
npm run qa:all -- --confirm

# Full mode (includes Playwright E2E)
npm run qa:all -- --confirm --full

# Full + Tauri native build
npm run qa:all -- --confirm --build-native
```

**14 ordered checks:**
1. Package sanity (`package-check.sh`)
2. Secret scan (`check-no-secret-leak.sh`)
3. File size scan (no source artifact >10 MB)
4. Forbidden absolute path scan (excludes placeholder strings)
5. TypeScript typecheck (`tsc --noEmit`)
6. Vite build (`npm run build`)
7. Cargo check (0 errors, 0 warnings)
8. Phase O smoke
9. Phase P smoke
10. Phase Q smoke
11. Phase R smoke
12. Playwright E2E (full/build-native modes only)
13. Tauri native build (build-native mode only)
14. DMG artifact existence check

**Reports:**
- JSON: `reports/qa/qa-report-YYYYMMDD-HHMMSS.json`
- Markdown: `reports/qa/qa-report-latest.md`

**Guard:** The script requires `--confirm` and exits 1 without it (prevents accidental CI invocation).
