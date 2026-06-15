# CinemaOS Native — Local Setup (MacBook Air M4 / Apple Silicon)

Exact steps to run `cinemaos-native/` on macOS. Target: `aarch64-apple-darwin`.
Tested mental model: macOS 13+, zsh shell.

---

## 0. One-time: confirm you're on Apple Silicon

```bash
uname -m            # must print: arm64
sw_vers             # ProductVersion should be 13.x or newer
```

---

## 1. Required installations

### 1a. Xcode Command Line Tools (C toolchain + git; Tauri needs this)
```bash
xcode-select --install
# If already installed it prints: "command line tools are already installed"
```

### 1b. Homebrew (package manager)
```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
# After it finishes, follow the printed "Next steps" to add brew to your PATH:
echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
eval "$(/opt/homebrew/bin/brew shellenv)"
brew --version      # confirm
```

### 1c. Node.js (LTS, ≥ 18; 20 recommended)
```bash
brew install node@20
node --version      # v20.x
npm --version       # 10.x
```

### 1d. Rust (via rustup) + the Apple-Silicon target
```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
# choose 1) default install. Then load cargo into the current shell:
source "$HOME/.cargo/env"
rustup target add aarch64-apple-darwin
rustc --version     # 1.77+ expected
cargo --version
```

### 1e. Tauri prerequisites
Tauri 2 on macOS needs the system WebKit (already present) + the CLI. Two ways to
get the CLI — the project already lists `@tauri-apps/cli` as a devDependency, so
`npm install` (step 2) installs it locally. You can ALSO install it globally if
you want the bare `tauri` command:
```bash
cargo install tauri-cli --version "^2.0"   # optional; npm script works without it
```

### 1f. FFmpeg + ffprobe (two options — pick ONE)

**Option A — system install via Homebrew (fastest for dev).**
The app's healthcheck probes `PATH`, so a brew install "just works" and renders
run for real (no simulate mode).
```bash
brew install ffmpeg
which ffmpeg ffprobe      # e.g. /opt/homebrew/bin/ffmpeg
ffmpeg -version | head -1
```

**Option B — bundled sidecars (what ships in the .app).**
Tauri sidecars must be named with the target triple and live in `src-tauri/bin/`.
```bash
mkdir -p cinemaos-native/src-tauri/bin
# copy your ffmpeg/ffprobe binaries, then rename with the target triple:
cp "$(which ffmpeg)"  cinemaos-native/src-tauri/bin/ffmpeg-aarch64-apple-darwin
cp "$(which ffprobe)" cinemaos-native/src-tauri/bin/ffprobe-aarch64-apple-darwin
chmod +x cinemaos-native/src-tauri/bin/ffmpeg-aarch64-apple-darwin \
         cinemaos-native/src-tauri/bin/ffprobe-aarch64-apple-darwin
```
> `tauri.conf.json` already declares `"externalBin": ["bin/ffmpeg","bin/ffprobe"]`.
> This repository includes target-triple launcher sidecars for local development;
> they resolve Homebrew/system binaries at runtime. Replace them with distributable
> FFmpeg binaries before shipping a self-contained signed app. If no usable binary
> or source media is present, renders use the **simulate** path (stages + logs +
> synthetic ffprobe), so the loop remains testable.

---

## 2. Exact terminal commands (run in order)

```bash
# from the folder that CONTAINS cinemaos-native/
cd cinemaos-native

# 1) install JS deps (React, Zustand, Tauri CLI + plugins' JS bindings)
npm install

# 2) compile-check the Rust backend (faster than a full build; catches errors early)
cd src-tauri
cargo check
cd ..

# 3) run the app in dev (starts Vite on :1420, then launches the native window)
npm run tauri dev
```

First `cargo check` will download + compile all crates — **expect 3–8 minutes**
the first time on an M4. Subsequent runs are incremental and fast.

### 2a. Add the Gemini key locally

Open **Command Center → Gemini Credential**, enter the key, and click **Save**.
CinemaOS writes it directly to macOS Keychain under service
`com.cinemaos.native` and account `gemini-api-key`. Click **Test** to list
available `generateContent` models and persist route status.

- Rotate: enter a replacement and click **Rotate**, then **Test**.
- Revoke locally: click **Delete**.
- Revoke at Google: revoke/delete the key in the Google API console as well.
- Never add a key to `.env`, source files, frontend-public variables, or CLI
  arguments. CinemaOS does not use any of those paths.

Browser/CI tests use the in-memory mock and require no real API key:

```bash
npm run test:e2e:trace
```

Live Gemini is never called automatically. After saving and testing a local
Keychain credential, click **Live smoke** and approve the confirmation dialog
to run the exact text and structured-JSON probes described in
`PHASE-4C-LIVE-GEMINI.md`.

### 2b. Seed deterministic media and verify a real render

```bash
npm run seed:media
npm run inspect:media
npm run render:real-smoke
```

This local-only path creates 12 synthetic vertical clips, links all seeded
shots, renders captions and watermark, verifies the final MP4 with ffprobe, and
runs the native Rust QA command. Run the complete Phase 4C suite with:

```bash
npm run verify:phase4c
```

---

## 3. Expected errors and fixes

### 3a. sqlx compile / lifetime / "temporary dropped while borrowed"
`sqlx` query macros and `bind()` chains are strict about borrows.
- **`temporary value dropped while borrowed`** on a `format!(...)` passed to
  `.bind()`: bind a `let` variable, not an inline temporary.
  ```rust
  let val = patch.value.to_string();      // bind this
  sqlx::query(&sql).bind(&val) ...
  ```
- **`the trait FromRow is not satisfied`**: a struct field type doesn't match the
  column (e.g. `i64` vs `Option<i64>` for a nullable column). Make nullable
  columns `Option<…>` in `db/models.rs`.
- **`mismatched types ... i64 vs i32`**: SQLite integers map to `i64` in sqlx —
  keep model fields `i64`.
- **offline/online mode**: this project uses the **runtime** query API
  (`query_as::<_, T>`), not the compile-time `query!` macro, so you do **not**
  need `DATABASE_URL` set or `cargo sqlx prepare`. If you see a `DATABASE_URL`
  error, something is using the macro form — switch it to `query_as`.

→ If stuck, open **`src-tauri/src/db/models.rs`** and **`src-tauri/src/db/queries.rs`**
and paste the full `cargo check` error block.

### 3b. Tauri plugin / API drift
Plugin crates move fast; a minor version bump can rename an API.
- **`no method named emit` / `Emitter` not in scope**: ensure
  `use tauri::Emitter;` is present (it's in `render/jobs.rs`). In Tauri 2,
  `emit` lives on the `Emitter` trait.
- **`generate_handler!` macro error / command not found**: every `#[tauri::command]`
  must be listed in `main.rs`'s `generate_handler![ … ]`. If you add/rename a
  command, update that list.
- **plugin builder signature changed**: if `tauri_plugin_sql::Builder::default()`
  or similar fails, run `cargo update -p tauri-plugin-sql` and check the plugin's
  README for the current `Builder` call.
- **version skew**: pin with `cargo update` and keep `@tauri-apps/api` (JS) and
  `tauri` (Rust) on the same major (2.x).

→ If stuck, open **`src-tauri/src/main.rs`** (plugin registration + handler list)
and the failing module, and paste the error.

### 3c. Missing FFmpeg sidecar
- Symptom in dev: the status strip shows **"FFmpeg (sim)"** and renders complete
  via the simulate path. That's expected if you skipped step 1f — not an error.
- To get real renders: do **Option A** (`brew install ffmpeg`) and restart
  `npm run tauri dev`. The healthcheck re-probes PATH on launch.
- `tauri build` error **"externalBin … not found"**: you're building a bundle
  without the triple-named binaries — do **Option B** (step 1f).

→ Relevant files: **`src-tauri/src/render/health.rs`** (detection) and
**`src-tauri/tauri.conf.json`** (`externalBin`).

### 3d. Permission / CSP issues
- **Network blocked / fetch fails** to Google later: the CSP in
  `tauri.conf.json` allows only `generativelanguage.googleapis.com`,
  `www.googleapis.com`, `oauth2.googleapis.com`, `accounts.google.com`. If you
  add an endpoint, add it to `app.security.csp` `connect-src`.
- **Shell/sidecar denied**: verify the Tauri capability/permission configuration
  for the installed shell-plugin version. Tauri 2.11 rejects the older
  `plugins.shell.scope` config shape.
- **fs/dialog permission**: dev is permissive; if a file read is denied, confirm
  the `fs`/`dialog` plugins are registered in `main.rs`.

→ Relevant file: **`src-tauri/tauri.conf.json`**.

### 3e. macOS security warnings
- **Dev (`tauri dev`)** runs unsigned locally and usually opens without a Gatekeeper
  prompt. If macOS blocks it: **System Settings → Privacy & Security → "Open Anyway"**.
- **Built `.app`/`.dmg` unsigned** → "CinemaOS Native can't be opened because Apple
  cannot check it for malicious software." Right-click the app → **Open** →
  **Open**, or:
  ```bash
  xattr -dr com.apple.quarantine "/Applications/CinemaOS Native.app"
  ```
- **Notarization** (for distribution) needs a Developer ID cert; not required to
  run locally. Add signing identity and entitlements only when release assets are
  available.

---

## 4. How to confirm success

After `npm run tauri dev`, check each in order:

| # | What to verify | Where / how |
|---|---|---|
| 1 | **App window opens** | A native window titled "CinemaOS Native" appears with the sidebar. |
| 2 | **SQLite initializes** | Terminal logs `db init` with no panic; file exists: `ls -la ~/CinemaOS/cinemaos.db`. |
| 3 | **Last Fare seed loads** | Command Center shows project "Last Fare · Episode 1"; sidebar counts are non-zero. Terminal logs `seeded Last Fare demo` on first run. |
| 4 | **FFmpeg healthcheck** | Top status strip: **"FFmpeg"** (green) if brew-installed, or **"FFmpeg (sim)"** (amber) if not — both are valid. |
| 5 | **/render-draft creates a job** | In Command Chat type `/render-draft` → confirm the gate → a render job appears (pending→running→done) with a progress bar + stage list. |
| 6 | **Render logs persist** | `ls ~/CinemaOS/projects/last_fare_ep1/logs/` shows a `render_*.log`. |
| 7 | **ffprobe report stored** | When the job finishes, the Render card shows the JSON metadata report (real ffprobe if installed; synthetic if simulate). |
| 8 | **QA updates** | Type `/run-qa` → QA score changes (≈50% → higher) once the final render exists. Checks "Final video rendered" + "Resolution 1080×1920" flip to pass. |

Quick DB sanity check from a second terminal (optional):
```bash
brew install sqlite          # if needed
sqlite3 ~/CinemaOS/cinemaos.db "SELECT title FROM projects; SELECT COUNT(*) FROM shots;"
# expect: Last Fare   and   12
```

To reset and re-seed from scratch:
```bash
rm -rf ~/CinemaOS         # deletes the DB + project folders; next launch re-seeds
```

---

## 5. Build and install the native app (Phase F + G)

### Build the .app + .dmg

```bash
npm run tauri:build
# Outputs (verified Phase G, aarch64-apple-darwin):
#   src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app  (27 MB)
#   src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/CinemaOS Native_*.dmg  (9.7 MB)
```

First build takes 5–15 minutes (Rust release compile). Subsequent builds are faster.

### Handle Gatekeeper (unsigned dev build)

The built `.app` is not code-signed. macOS will block the first launch:

```bash
# Option A: right-click the .app → Open → Open (safest for dev)

# Option B: remove quarantine attribute
sudo xattr -rd com.apple.quarantine \
  "src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app"
```

### Verify the package

```bash
npm run inspect:package   # 12 checks: binary name, identifier, sidecars, signing, quarantine, etc.
```

Expected output: `PASS: 12  FAIL: 0  WARN: 1` — unsigned warning is normal for local dev.

Note: Tauri names the binary `cinemaos-native` (not `CinemaOS Native`).

### Native launch smoke

```bash
npm run native:smoke      # verifies .app structure + attempts automated launch
```

Expected output: `PASS: 10  FAIL: 0  SKIP: 0`

If automated launch is unreliable, the script prints exact manual steps.

### First-run diagnostics (in-app)

1. Launch app
2. Navigate to **Native Readiness** panel (Production group in sidebar)
3. Click **Run First-Run Diagnostics**
4. Verify DB connected, 5 migrations, all folders writable, Keychain reachable

### Export debug bundle (in-app)

Click **Export Debug Bundle** in the Native Readiness panel. The bundle lands at
`~/CinemaOS/debug/debug_<timestamp>/` with 9 redacted sections.

---

## 6. Gemini capability discovery (Phase H)

### Discover available routes (in-app)

1. Save a Gemini key in **Command Center**
2. Navigate to **Capability Center** (Production group)
3. Click **Discover Gemini Capabilities**
4. Review: text/JSON models, embedding models, image/Veo availability

### Discover via CLI (opt-in, one model-list call)

```bash
npm run live:capabilities -- --confirm
# Makes one GET /v1beta/models call — no generation
# Prints model summary and runs inspect:secrets
```

### Capability gate

Use `canUseGeminiRoute(route, capabilities)` from `src/lib/capabilities.ts`
before any generation call. Image and Veo routes are disabled by default
even when models are present — future phases enable them explicitly.

---

## 6. If errors happen — exactly what to send back

Copy/paste the **full** error block plus the relevant file(s) so I can pinpoint the fix:

| Error type | Files to open + paste | Also paste |
|---|---|---|
| `cargo check` Rust error | the file named in the error, **+ `src-tauri/src/main.rs`** | full `cargo check` output |
| sqlx / DB error | **`src-tauri/src/db/models.rs`**, **`src-tauri/src/db/queries.rs`** | the failing query's error lines |
| Tauri plugin/handler error | **`src-tauri/src/main.rs`**, **`src-tauri/Cargo.toml`** | output of `cargo tree -p tauri` |
| FFmpeg not detected / sidecar | **`src-tauri/src/render/health.rs`**, **`src-tauri/tauri.conf.json`** | output of `which ffmpeg ffprobe` |
| CSP / network / shell denied | **`src-tauri/tauri.conf.json`** | the exact denied URL/command from the console |
| Frontend won't load / blank window | **`src/main.tsx`**, **`vite.config.ts`** | the browser devtools console (Cmd+Opt+I in the window) |
| npm install fails | **`package.json`** | full npm error + `node --version` |

When in doubt, also paste:
```bash
node --version; npm --version; rustc --version; cargo --version; uname -m; sw_vers
```
That header lets me rule out toolchain/version mismatches immediately.
