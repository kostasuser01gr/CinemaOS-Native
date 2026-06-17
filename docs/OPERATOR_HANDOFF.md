# CinemaOS Native — Operator Handoff

## Current State

| Field | Value |
|-------|-------|
| HEAD | `e9984ee` |
| Phase | BE — Final Local Package + Operator Handoff Lock |
| Tag | `phase-be-final-local-package-operator-handoff` |
| Branch | `main` |
| Date | 2026-06-17 |
| Total E2E tests | 990 |
| E2E result | 988 passed, 2 skipped, 0 failed |
| package-check | ≥ 574 passed, 0 failed |
| qa:all | 12 passed, 0 failed, 2 skipped |
| Distribution | **LOCAL ONLY — DO NOT PUSH TO GITHUB** |

---

## Critical Safety Rules

1. **Do not push to GitHub.** This is a local-only distribution.
2. **Do not add GitHub Actions or remote workflows.** No `.github/workflows/`.
3. **Do not add paid generation calls.** No Gemini/Veo/image/audio generation automation.
4. **Do not add upload/publish/sync automation.**
5. **Do not expose raw secrets, tokens, or API keys** in logs or UI.
6. **Do not bypass capability gates.** All unsafe actions remain gated.
7. **Do not auto-commit or auto-push.**
8. **Preserve all existing E2E testids.** Renaming breaks prior phase tests.

---

## Local Run Instructions

```bash
cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native

# Development server (Vite + React, no Tauri)
npm run dev
# Then open http://localhost:1420 in a browser

# Tauri dev mode (macOS native, requires Rust toolchain)
npm run tauri:dev

# Tauri local build (aarch64-apple-darwin)
npm run tauri:build
```

---

## Local Build / Package Instructions

```bash
# 1. Typecheck
npm run typecheck

# 2. Full package integrity check
npm run package:check

# 3. Run all smoke scripts
npm run workflow-rapid-switch:smoke -- --confirm
npm run workflow-error-boundary:smoke -- --confirm
npm run workflow-topbar-mode:smoke -- --confirm
npm run workflow-command-chat:smoke -- --confirm
npm run workflow-module-data:smoke -- --confirm
npm run workflow-final-package:smoke -- --confirm
npm run workflow-release-candidate:smoke -- --confirm

# 4. Full E2E suite
npx playwright test --reporter=line

# 5. QA suite
npm run qa:all -- --confirm

# 6. Production Tauri build
npm run tauri:build
```

---

## Validation Commands

Run in order from project root:

```bash
npm run typecheck
npm run package:check
npm run workflow-release-candidate:smoke -- --confirm
npm run workflow-module-data:smoke -- --confirm
npm run workflow-final-package:smoke -- --confirm
npx playwright test --reporter=line
npm run qa:all -- --confirm
```

Expected outcomes:
- `typecheck`: exits 0, no output
- `package:check`: "Package check: READY"
- All smokes: all checks PASS, 0 failed
- E2E: 988 passed, 2 skipped, 0 failed
- `qa:all`: "All QA checks passed"

---

## Smoke Script Matrix

| Script | npm alias | Checks | Phase |
|--------|-----------|--------|-------|
| `workflow-rapid-switch-smoke.sh` | `workflow-rapid-switch:smoke` | 36 | AZ |
| `workflow-error-boundary-smoke.sh` | `workflow-error-boundary:smoke` | 42 | BA |
| `workflow-topbar-mode-smoke.sh` | `workflow-topbar-mode:smoke` | 30 | BB |
| `workflow-command-chat-smoke.sh` | `workflow-command-chat:smoke` | 35 | BC |
| `workflow-module-data-smoke.sh` | `workflow-module-data:smoke` | 38 | BD |
| `workflow-final-package-smoke.sh` | `workflow-final-package:smoke` | ~40 | BE |
| `workflow-release-candidate-smoke.sh` | `workflow-release-candidate:smoke` | 47 | AX |

All smoke scripts require `--confirm` flag to run.

---

## Known Acceptable Skips

Two E2E tests are permanently skipped in browser-mode Playwright:

1. **Palette/native color picker test** — requires macOS native color panel (Tauri only)
2. **Native window management test** — requires Tauri IPC bridge (not available in Vite/browser mode)

These are not failures. They pass when running the full Tauri app on macOS.

---

## Cleaning Transient QA Reports

QA run artifacts are written to `reports/qa/` but **not tracked in git**:

```bash
# Remove transient JSON reports (safe — they regenerate on next qa:all run)
rm -f reports/qa/qa-report-*.json

# Verify nothing is tracked
git ls-files reports/qa/ | grep "qa-report-.*\.json" || echo "Clean"
```

The `.gitignore` excludes `reports/qa/qa-report-*.json`. The `reports/qa/.gitkeep` placeholder keeps the directory tracked.

---

## Rollback Strategy

Each phase is a tagged commit. To roll back to any prior state:

```bash
# List available tags
git tag | sort

# Roll back to a specific phase (read-only inspection)
git checkout phase-bd-module-data-assertions -- .

# Or create a rollback branch
git checkout -b rollback/phase-bd phase-bd-module-data-assertions
```

**Never force-push main.** Create a rollback branch instead.

---

## Security Invariants

Enforced by every smoke script and `package:check`:

| Invariant | Enforcement |
|-----------|-------------|
| No `generateVideo` / `runVeo` / `queueVeo` in frontend | grep check |
| No `image_gen` / `autoUpload` / `autoPublish` / `autoSync` | grep check |
| No `autoCommit` / `git push` / `gh pr create` | grep check |
| No hardcoded `AIzaSy` / `sk-` / `client_secret` / `access_token` / `refresh_token` | grep check |
| No `openExternal` / `shell.open` / `spawnEditor` | grep check |
| No `bypassGate` / `forceCapability` / `skipGate` | grep check |
| All generation/upload/publish buttons are `disabled` | E2E + smoke |
| OAuth tokens never surfaced in UI | grep check |
| No `.github/workflows/` directory | grep check |
| No paid/external service automation | grep check |

---

## Deferred Items

- Tauri notarization for App Store distribution (out of scope for local build)
- Auto-update mechanism (out of scope — local install only)
- Remote telemetry / crash reporting (intentionally excluded)
- CI/CD pipeline (intentionally excluded — local-only distribution)
