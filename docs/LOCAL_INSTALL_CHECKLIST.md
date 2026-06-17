# CinemaOS Native — Local Install Checklist

## Pre-Build Validation

Run all commands from the project root:

```bash
cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native
```

- [ ] `npm run typecheck` — exits 0, no output
- [ ] `npm run package:check` — "Package check: READY"
- [ ] `npm run workflow-release-candidate:smoke -- --confirm` — all PASS
- [ ] `npm run workflow-module-data:smoke -- --confirm` — all PASS
- [ ] `npm run workflow-final-package:smoke -- --confirm` — all PASS
- [ ] `npm run workflow-native-build:smoke -- --confirm` — all PASS
- [ ] `git ls-files reports/qa/ | grep "qa-report-.*\.json"` — returns nothing

---

## Build / Package Commands

### Development (browser mode — no Tauri required)

```bash
npm run dev
# Open http://localhost:1420 in Chrome
```

### Native dev mode (requires Rust toolchain + macOS)

```bash
# Install Rust if needed
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
rustup target add aarch64-apple-darwin

# Run in Tauri dev mode
npm run tauri:dev
```

### Local production build

```bash
npm run tauri:build
```

---

## Expected Outputs

After a successful `npm run tauri:build`:

```
src-tauri/target/aarch64-apple-darwin/release/bundle/
├── dmg/
│   └── CinemaOS Native_0.2.0_aarch64.dmg
└── macos/
    └── CinemaOS Native.app
```

---

## First-Run Smoke Checklist (macOS app)

After mounting the DMG and launching the app:

- [ ] App launches without crash
- [ ] Window opens at 1440×900 (or scales to display)
- [ ] Dark theme is applied
- [ ] Title bar shows "CinemaOS Native"
- [ ] Navigation sidebar is visible with all 29 modules
- [ ] Mode pill (Manual / Google API / Auto-Pilot) is visible
- [ ] Chat dock opens by default
- [ ] Command input shows placeholder "Try /render-final or /run-qa"

---

## Module Navigation Checklist

Verify each module opens without errors:

- [ ] Command Center (`nav-command`)
- [ ] Project Library (`nav-library`)
- [ ] Script Studio (`nav-script`)
- [ ] Scene Planner (`nav-scenes`)
- [ ] Shot List (`nav-shots`)
- [ ] Character Bible (`nav-characters`)
- [ ] Location Bible (`nav-locations`)
- [ ] Prompt Studio (`nav-prompts`)
- [ ] Google Integration (`nav-integration`)
- [ ] Generation Queue (`nav-queue`)
- [ ] Asset Manager (`nav-assets`)
- [ ] Clip Review (`nav-review`)
- [ ] Timeline (`nav-timeline`)
- [ ] Captions (`nav-captions`)
- [ ] Audio Studio (`nav-audio`)
- [ ] Visual Look (`nav-visual`)
- [ ] Render (`nav-render`)
- [ ] QA (`nav-qa`)
- [ ] Process Note (`nav-process`)
- [ ] Submission Pack (`nav-submission`)
- [ ] Node Graph (`nav-nodes`)
- [ ] Agent Panel (`nav-agents`)
- [ ] Self-Heal (`nav-health`)
- [ ] Audit (`nav-audit`)
- [ ] Delivery (`nav-delivery`)
- [ ] Native Readiness (`nav-native`)
- [ ] Capability Center (`nav-capability`)
- [ ] Gemini Production (`nav-gemini_prod`)
- [ ] AI Drafts (`nav-ai_drafts`)

---

## Offline / Local-Only Checklist

- [ ] App loads without network connection
- [ ] All modules open in offline state
- [ ] No unhandled network errors appear for offline modules
- [ ] Gemini/Google features show "not connected" state (not crash)
- [ ] Generation/upload/publish buttons remain disabled offline

---

## Safety Checklist

- [ ] No secrets visible in UI (no raw API keys, tokens, or passwords)
- [ ] Generation buttons are disabled (render-start-btn, upload-btn, publish-btn)
- [ ] Auto-Pilot mode does not auto-submit commands
- [ ] OAuth flow does not auto-launch (requires user click)
- [ ] No files written outside app sandbox without user interaction
- [ ] Console shows no errors during normal navigation

---

## QA Report Cleanup

QA run artifacts appear in `reports/qa/` but are **not tracked in git**:

```bash
# Clean after a qa:all run
rm -f reports/qa/qa-report-*.json

# Verify nothing tracked
git ls-files reports/qa/ | grep "qa-report-.*\.json" || echo "Clean"
```

---

## Rollback Instructions

```bash
# Roll back to previous phase
git checkout -b rollback/phase-be phase-be-final-local-package-operator-handoff

# Or inspect what changed in Phase BF
git diff phase-be-final-local-package-operator-handoff HEAD
```

---

## Deferred Items

- [ ] macOS notarization (requires Apple Developer account — out of scope)
- [ ] App Store submission (intentionally excluded)
- [ ] Auto-update channel (intentionally excluded)
- [ ] CI/CD pipeline (intentionally excluded — local only)
- [ ] Windows / Linux builds (not configured)
