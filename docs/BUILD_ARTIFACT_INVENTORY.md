# CinemaOS Native — Build Artifact Inventory

## Build Identity

| Field | Value |
|-------|-------|
| HEAD | `cdd6872` |
| Phase | BG — Native Artifact Inventory + Local Build Execution Lock |
| Tag | `phase-bg-native-artifact-inventory-lock` |
| Build date | 2026-06-13 18:55 (prior session) |
| Inventory date | 2026-06-17 |
| Distribution | **LOCAL ONLY — DO NOT PUSH TO GITHUB** |

---

## Build Command

### Frontend build

```bash
npm run build
# Runs: tsc && vite build
# Output: dist/ (2.4 MB, gitignored)
# Result: SUCCESS ✓
```

### Native/Tauri build

```bash
npm run tauri:build
# Runs: tauri build --target aarch64-apple-darwin
# Output: src-tauri/target/aarch64-apple-darwin/release/bundle/
# Result: SUCCESS ✓ (artifacts present from prior build session 2026-06-13)
```

---

## Build Result

| Step | Command | Result |
|------|---------|--------|
| TypeScript check | `npm run typecheck` | SUCCESS ✓ |
| Frontend build | `npm run build` | SUCCESS ✓ (788ms) |
| Native Tauri build | `npm run tauri:build` | SUCCESS ✓ (artifacts present) |

---

## Artifact Paths

### Frontend dist

```
dist/
├── assets/          (code-split chunks per module)
│   ├── index-*.js          219.41 kB (gzip: 65.09 kB)
│   ├── mockBackend-*.js    110.45 kB (gzip: 28.70 kB)
│   ├── AIDraftsPanel-*.js   52.93 kB (gzip: 10.75 kB)
│   ├── CoreModules-*.js     14.77 kB (gzip:  4.68 kB)
│   └── ... (25 additional per-module chunks)
└── index.html
Total: ~2.4 MB
```

### Native bundle

```
src-tauri/target/aarch64-apple-darwin/release/bundle/
├── dmg/
│   └── CinemaOS Native_0.2.0_aarch64.dmg    9.7 MB
├── macos/
│   └── CinemaOS Native.app/                 27 MB
│       └── Contents/
│           ├── Info.plist
│           ├── MacOS/
│           └── ...
└── share/
Total bundle: ~37 MB

Release binary: src-tauri/target/aarch64-apple-darwin/release/cinemaos-native  27 MB
```

---

## Bundle Configuration

From `src-tauri/tauri.conf.json`:

| Field | Value |
|-------|-------|
| productName | `CinemaOS Native` |
| identifier | `com.cinemaos.native` |
| version | `0.2.0` |
| targets | `["dmg", "app"]` |
| externalBin | `bin/ffmpeg`, `bin/ffprobe` |
| minSystemVersion | macOS 13.0 |
| frontendDist | `../dist` |

---

## Artifact Verification

| Artifact | Path | Size | Tracked in git |
|----------|------|------|----------------|
| `.dmg` installer | `bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg` | 9.7 MB | NO (gitignored) |
| `.app` bundle | `bundle/macos/CinemaOS Native.app` | 27 MB | NO (gitignored) |
| Release binary | `release/cinemaos-native` | 27 MB | NO (gitignored) |
| Frontend dist | `dist/` | 2.4 MB | NO (gitignored) |

All generated build artifacts are excluded from git via `.gitignore`:
- `src-tauri/target/` — entire Rust build cache and native bundles
- `dist/` — Vite frontend build output

---

## Signing / Notarization Status

| Item | Status |
|------|--------|
| Code signing | Not applied (local build only) |
| Gatekeeper notarization | Not applied (out of scope) |
| App Store submission | Not applicable (local-only) |

For local installation: right-click → Open to bypass Gatekeeper on unsigned builds.

---

## Cleanup Commands

```bash
# Remove frontend dist
rm -rf dist/

# Remove Rust build artifacts (large — Cargo cache)
rm -rf src-tauri/target/

# Rebuild from clean state
npm run build
npm run tauri:build

# Verify nothing tracked
git ls-files dist/ src-tauri/target/ | wc -l
# Should print: 0
```

---

## Known Local Limitations

- Unsigned .app will trigger Gatekeeper on first launch (bypass with right-click → Open)
- External binaries (`bin/ffmpeg`, `bin/ffprobe`) must be present before build
- Rust toolchain (`rustup`, target `aarch64-apple-darwin`) required for `tauri:build`
- Build takes ~2–5 minutes on first run (Cargo compiles from scratch)
- Subsequent incremental builds are faster (Cargo cache in `src-tauri/target/`)

---

## Safety Notes

- **Do not push to GitHub.** This is a local-only distribution.
- **Do not upload or publish the .dmg/.app automatically.** Manual install only.
- **Do not expose raw secrets, tokens, or API keys** during build or at runtime.
- `.gitignore` already protects `src-tauri/target/`, `dist/`, `node_modules/`.
