# CinemaOS Native — Native Build Manifest

## Identity

| Field | Value |
|-------|-------|
| HEAD | `28eb6ed` |
| Phase | BF — Native Build Artifact Verification + Install QA Lock |
| Tag | `phase-bf-native-build-install-qa-lock` |
| Branch | `main` |
| Date | 2026-06-17 |
| App name | CinemaOS Native |
| Bundle identifier | `com.cinemaos.native` |
| App version | `0.2.0` |
| Rust edition | 2021 (rust-version 1.77) |
| Target platform | macOS 13.0+ (aarch64-apple-darwin) |
| Distribution | **LOCAL ONLY — DO NOT PUSH TO GITHUB** |

---

## Total E2E Tests

| Suite | Target | Known Skips |
|-------|--------|-------------|
| Full E2E | 988 passed / 1010 total | 2 (native/palette Tauri-only) |
| package-check | ≥ 598 passed, 0 failed | — |
| qa:all | 12 passed, 0 failed, 2 skipped | 2 (same Tauri-only) |

---

## Package Manager Commands

```bash
cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native

# Install dependencies
npm install

# TypeScript type-check
npm run typecheck

# Full package integrity check
npm run package:check

# Vite development server (browser mode, no Tauri)
npm run dev
# → http://localhost:1420

# Tauri native dev mode (requires Rust toolchain + Tauri CLI)
npm run tauri:dev

# Tauri local build (aarch64-apple-darwin)
npm run tauri:build

# Full E2E suite (browser mode)
npx playwright test --reporter=line

# QA suite
npm run qa:all -- --confirm
```

---

## Expected Artifact Paths

After `npm run tauri:build`:

```
src-tauri/target/aarch64-apple-darwin/release/bundle/
├── dmg/
│   └── CinemaOS Native_0.2.0_aarch64.dmg
└── macos/
    └── CinemaOS Native.app
```

Bundle targets configured in `src-tauri/tauri.conf.json`: `["dmg", "app"]`

External binaries bundled: `bin/ffmpeg`, `bin/ffprobe`

---

## Tauri Configuration Summary

| Field | Value |
|-------|-------|
| productName | `CinemaOS Native` |
| identifier | `com.cinemaos.native` |
| version | `0.2.0` |
| devUrl | `http://localhost:1420` |
| frontendDist | `../dist` |
| Window size | 1440×900 (min 1100×720) |
| titleBarStyle | Overlay |
| theme | Dark |
| macOSPrivateApi | true |
| minSystemVersion | macOS 13.0 |
| deepLink scheme | `cinemaos://` |
| CSP | `self` + googleapis.com (Gemini + OAuth only) |

---

## Security Invariants

| Invariant | Enforcement |
|-----------|-------------|
| No `generateVideo` / `runVeo` / `queueVeo` in frontend | grep + smoke |
| No `image_gen` / `autoUpload` / `autoPublish` / `autoSync` | grep + smoke |
| No `autoCommit` / `git push` / `gh pr create` | grep + smoke |
| No hardcoded `AIzaSy` / `sk-` / `client_secret` / `access_token` / `refresh_token` | grep + smoke |
| No `openExternal` / `shell.open` / `spawnEditor` | grep + smoke |
| No `bypassGate` / `forceCapability` / `skipGate` | grep + smoke |
| All generation/upload/publish buttons are `disabled` | E2E + smoke |
| OAuth tokens never surfaced in UI | grep + smoke |
| No `.github/workflows/` directory | grep + smoke |
| No paid/external service automation | grep + smoke |
| CSP restricts external connects to googleapis.com only | tauri.conf.json |

---

## QA Report Cleanup

```bash
# Remove transient JSON reports (regenerate on next qa:all run)
rm -f reports/qa/qa-report-*.json

# Verify no reports are tracked in git
git ls-files reports/qa/ | grep "qa-report-.*\.json" || echo "Clean"
```

---

## Rollback Strategy

```bash
# List phase tags
git tag | grep phase- | sort

# Inspect a prior phase without switching branch
git show phase-be-final-local-package-operator-handoff:docs/OPERATOR_HANDOFF.md

# Create rollback branch from a prior phase
git checkout -b rollback/phase-be phase-be-final-local-package-operator-handoff
```

Never force-push main. Create a rollback branch instead.

---

## Deferred Items

- macOS notarization / Gatekeeper signing (requires Apple Developer account)
- App Store distribution (intentionally excluded)
- Auto-update channel (intentionally excluded)
- CI/CD pipeline (intentionally excluded — local-only)
- Windows / Linux builds (not configured — macOS aarch64 only)
