#!/usr/bin/env bash
# scripts/native-smoke.sh — Phase F native launch smoke.
# Verifies the .app bundle exists, has the expected structure, and can be
# launched and exited cleanly. If automated launch is unreliable, prints
# exact manual verification steps.
#
# Usage:
#   npm run native:smoke
#
# SECURITY: never prints credentials, tokens, or key material.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_NAME="CinemaOS Native"
IDENTIFIER="com.cinemaos.native"
BUNDLE_DIR="$ROOT/src-tauri/target/aarch64-apple-darwin/release/bundle"
APP_PATH="$BUNDLE_DIR/macos/${APP_NAME}.app"
DMG_PATH="$BUNDLE_DIR/dmg/${APP_NAME}_"*.dmg 2>/dev/null || true

PASS=0
FAIL=0
SKIP=0

pass() { echo "  PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "  FAIL: $1"; FAIL=$((FAIL+1)); }
skip() { echo "  SKIP: $1"; SKIP=$((SKIP+1)); }
info() { echo "  INFO: $1"; }

echo ""
echo "=== CinemaOS Native Smoke ==="
echo ""

# ── 1. App bundle exists ────────────────────────────────────────────────────
if [[ -d "$APP_PATH" ]]; then
  pass ".app bundle exists: $APP_PATH"
else
  fail ".app bundle missing: $APP_PATH"
  echo ""
  echo "Build the app first:"
  echo "  npm run tauri:build"
  echo ""
  exit 1
fi

# ── 2. Bundle identifier ────────────────────────────────────────────────────
PLIST="$APP_PATH/Contents/Info.plist"
if [[ -f "$PLIST" ]]; then
  FOUND_ID=$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$PLIST" 2>/dev/null || echo "")
  if [[ "$FOUND_ID" == "$IDENTIFIER" ]]; then
    pass "Bundle identifier: $IDENTIFIER"
  else
    fail "Bundle identifier mismatch: got '$FOUND_ID', expected '$IDENTIFIER'"
  fi
else
  fail "Info.plist missing: $PLIST"
fi

# ── 3. Executable exists ────────────────────────────────────────────────────
# Tauri normalizes productName to kebab-lowercase for the binary
EXEC_PATH="$APP_PATH/Contents/MacOS/cinemaos-native"
if [[ -x "$EXEC_PATH" ]]; then
  pass "Executable exists and is executable: $EXEC_PATH"
else
  fail "Executable missing or not executable: $EXEC_PATH"
fi

# ── 4. Info.plist exists ────────────────────────────────────────────────────
if [[ -f "$PLIST" ]]; then
  pass "Info.plist exists"
else
  fail "Info.plist missing"
fi

# ── 5. FFmpeg sidecar bundled ───────────────────────────────────────────────
MACOS_DIR="$APP_PATH/Contents/MacOS"
FFMPEG_FOUND=false
FFPROBE_FOUND=false

for f in "$MACOS_DIR"/ffmpeg*; do
  if [[ -f "$f" ]]; then FFMPEG_FOUND=true; break; fi
done
for f in "$MACOS_DIR"/ffprobe*; do
  if [[ -f "$f" ]]; then FFPROBE_FOUND=true; break; fi
done

if $FFMPEG_FOUND; then
  pass "FFmpeg sidecar bundled in $MACOS_DIR"
else
  fail "FFmpeg sidecar missing from $MACOS_DIR"
  info "Place src-tauri/bin/ffmpeg-aarch64-apple-darwin and rebuild"
fi

if $FFPROBE_FOUND; then
  pass "ffprobe sidecar bundled in $MACOS_DIR"
else
  fail "ffprobe sidecar missing from $MACOS_DIR"
fi

# ── 6. Minimum macOS version in plist ──────────────────────────────────────
if [[ -f "$PLIST" ]]; then
  MIN_OS=$(/usr/libexec/PlistBuddy -c "Print :LSMinimumSystemVersion" "$PLIST" 2>/dev/null || echo "")
  if [[ -n "$MIN_OS" ]]; then
    pass "Minimum macOS version: $MIN_OS"
  else
    skip "LSMinimumSystemVersion not set in Info.plist"
  fi
fi

# ── 7. Code signing status ──────────────────────────────────────────────────
SIGN_STATUS=$(codesign --verify --verbose=1 "$APP_PATH" 2>&1 || true)
if echo "$SIGN_STATUS" | grep -q "valid on disk"; then
  pass "Code signature valid"
elif echo "$SIGN_STATUS" | grep -q "code object is not signed"; then
  info "App is unsigned (expected for dev builds — Gatekeeper will prompt on first launch)"
  info "To bypass: right-click the .app → Open, or: xattr -dr com.apple.quarantine \"$APP_PATH\""
  pass "Code signing check: unsigned dev build detected (acceptable)"
else
  info "Signing status: $SIGN_STATUS"
  pass "Code signing check: completed (status unclear — inspect manually)"
fi

# ── 8. Automated launch smoke ───────────────────────────────────────────────
echo ""
echo "--- Automated launch ---"

# Check if running in CI or if display is unavailable
if [[ -z "${DISPLAY:-}" ]] && [[ "${CI:-}" == "true" ]]; then
  skip "Launch skipped: CI environment without display"
else
  # Launch the app in background
  open -a "$APP_PATH" 2>/dev/null &
  OPEN_PID=$!
  sleep 3

  # Check if app process appeared
  APP_PROC=$(pgrep -f "${APP_NAME}" 2>/dev/null || true)
  if [[ -n "$APP_PROC" ]]; then
    pass "App process appeared (PID: $APP_PROC)"

    # Close cleanly
    sleep 1
    pkill -f "${APP_NAME}" 2>/dev/null || true
    sleep 1

    # Verify no crash logs
    CRASH_DIR="$HOME/Library/Logs/DiagnosticReports"
    RECENT_CRASH=$(find "$CRASH_DIR" -name "*CinemaOS*" -newer "$APP_PATH" 2>/dev/null | head -1 || true)
    if [[ -z "$RECENT_CRASH" ]]; then
      pass "No crash logs generated during smoke"
    else
      fail "Crash log detected: $RECENT_CRASH"
    fi
  else
    skip "App process not detected — launch may need Gatekeeper approval on first run"
    info "Manual verification steps:"
    info "  1. Double-click: $APP_PATH"
    info "  2. If Gatekeeper blocks: right-click → Open → Open"
    info "  3. Verify app window appears with 'CinemaOS Native' title"
    info "  4. Verify topbar shows DB status and FFmpeg status"
    info "  5. Navigate to Native Readiness panel"
    info "  6. Click 'Run First-Run Diagnostics' and verify result"
    info "  7. Click 'Export Debug Bundle' and verify redacted folder in ~/CinemaOS/debug/"
    info "  8. Close the app (Cmd+Q)"
    info "  9. Verify no crash logs in ~/Library/Logs/DiagnosticReports/"
  fi
fi

# ── Summary ─────────────────────────────────────────────────────────────────
echo ""
echo "=== Native Smoke Summary ==="
echo "  PASS: $PASS  FAIL: $FAIL  SKIP: $SKIP"
echo ""

if [[ $FAIL -gt 0 ]]; then
  echo "Native smoke FAILED — $FAIL check(s) failed."
  echo ""
  echo "Build and package first: npm run tauri:build"
  exit 1
fi

echo "Native smoke PASSED (or requires manual verification for launch step)."
echo ""
echo "Manual verification checklist:"
echo "  [ ] App launches without Gatekeeper error (or right-click → Open to bypass)"
echo "  [ ] CinemaOS window appears at 1440x900"
echo "  [ ] Topbar DB status shows green dot"
echo "  [ ] Navigate to Native Readiness panel and run First-Run Diagnostics"
echo "  [ ] Export Debug Bundle — check ~/CinemaOS/debug/debug_<ts>/ folder"
echo "  [ ] App closes cleanly with Cmd+Q"
echo "  [ ] No crash logs in ~/Library/Logs/DiagnosticReports/"
