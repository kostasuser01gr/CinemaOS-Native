# CinemaOS Native — Post-Ship Verification

## Overview

This document is the single reference for verifying the CinemaOS Native local ship.
Run every command in the order listed. All commands must exit 0 before the ship is locked.

---

## 1 — Typecheck

```bash
npm run typecheck
# Expected: exit 0, no errors
```

---

## 2 — Package-Check Gate

```bash
npm run package:check
# Expected: 654 passed, 0 failed (Phase BI total)
```

---

## 3 — Smoke Script Matrix

Run all smoke scripts in order:

```bash
npm run workflow-final-delivery:smoke -- --confirm
npm run workflow-movie-ship:smoke -- --confirm
npm run workflow-native-artifact:smoke -- --confirm
npm run workflow-final-package:smoke -- --confirm
npm run workflow-release-candidate:smoke -- --confirm
npm run workflow-module-data:smoke -- --confirm
```

Expected: each script prints `All checks PASS`, exits 0.

---

## 4 — E2E Phase BI Gate

```bash
npx playwright test tests/e2e/phase-bi.spec.ts --reporter=line
# Expected: 20 tests passed, 0 failed, 0 skipped
```

---

## 5 — Full E2E Suite

```bash
npx playwright test --reporter=line
# Expected: 1070 passed, 0 failed, 2 skipped
```

---

## 6 — QA All

```bash
npm run qa:all -- --confirm
# Expected: exit 0
```

---

## 7 — Artifact Verification

```bash
# Final movie
ls -lh /Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4
# Expected: file present, size > 0 (2.2 MB)

# Captions
ls -lh /Users/user/CinemaOS/projects/last_fare_ep1/captions/export.srt
# Expected: file present, size > 0 (158 B)

# App bundle (if built)
ls -lh "src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg"
# Expected: file present, size ~9.7 MB

ls -lh "src-tauri/target/aarch64-apple-darwin/release/bundle/macos/CinemaOS Native.app"
# Expected: directory present, size ~27 MB
```

---

## 8 — Checksum Generation (Optional)

Generate checksums for the movie artifact and DMG for audit trail:

```bash
shasum -a 256 /Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4
shasum -a 256 "src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg"
# Save output to a secure local notes file
```

---

## 9 — No Tracked Artifacts Check

```bash
git status --short
# Expected: clean working tree (no modified/untracked tracked files)

git ls-files --error-unmatch "src-tauri/target" 2>&1 || echo "PASS: target/ not tracked"
git ls-files --error-unmatch "dist" 2>&1 || echo "PASS: dist/ not tracked"
# Expected: both print PASS
```

---

## 10 — No GitHub Workflows Check

```bash
ls .github/workflows/ 2>/dev/null && echo "FAIL: .github/workflows exists" || echo "PASS: no CI directory"
# Expected: PASS
```

---

## 11 — Manual Install Verification

1. Mount the DMG: `open "src-tauri/target/aarch64-apple-darwin/release/bundle/dmg/CinemaOS Native_0.2.0_aarch64.dmg"`
2. Drag `CinemaOS Native.app` to `/Applications`
3. Right-click → Open (bypass Gatekeeper for unsigned build)
4. Verify: app launches, main nav visible, 29 modules load without error
5. Verify: no unsafe buttons enabled (render/upload/publish all disabled)
6. Eject DMG

---

## 12 — Rollback Strategy

If any verification step fails:

```bash
# Roll back to Phase BH (movie ship lock)
git checkout phase-bh-movie-ship-lock

# Or reset working tree to last known good commit
git status        # inspect what changed
git diff HEAD     # review changes
# git checkout <file>  # revert specific file if needed
```

The previous ship-ready state is tagged `phase-bh-movie-ship-lock` (commit `f17f382`).

---

## Ship / No-Ship Criteria

| Criterion | Check | Status |
|-----------|-------|--------|
| `npm run typecheck` exits 0 | Step 1 | Required |
| `npm run package:check` 654 passed | Step 2 | Required |
| All 6 smoke scripts exit 0 | Step 3 | Required |
| Phase BI: 20/20 E2E pass | Step 4 | Required |
| Full suite: 1070 pass, ≤2 skip | Step 5 | Required |
| `npm run qa:all` exits 0 | Step 6 | Required |
| `final.mp4` present + size > 0 | Step 7 | Required |
| `export.srt` present + size > 0 | Step 7 | Required |
| Working tree clean | Step 9 | Required |
| No `.github/workflows/` directory | Step 10 | Required |

**All criteria must be green. Any single FAIL = NO SHIP.**
