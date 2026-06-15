#!/usr/bin/env bash
# Detect Apple signing environment — reports what is present/missing without failing.
# Does NOT perform signing, notarization, or any credential operations.
# Safe to run in CI to surface configuration gaps before a release build.

set -uo pipefail

PASS=0
WARN=0
MISSING=0

ok()    { echo "[OK]      $1"; PASS=$((PASS + 1)); }
warn()  { echo "[WARN]    $1"; WARN=$((WARN + 1)); }
miss()  { echo "[MISSING] $1"; MISSING=$((MISSING + 1)); }

echo "=== CinemaOS Native — notarization environment check ==="
echo ""

# ─── Toolchain ────────────────────────────────────────────────────────────────
echo "--- Toolchain ---"

if command -v codesign >/dev/null 2>&1; then
  ok "codesign found: $(which codesign)"
else
  miss "codesign not found — install Xcode command-line tools: xcode-select --install"
fi

if command -v xcrun >/dev/null 2>&1; then
  ok "xcrun found: $(which xcrun)"
else
  miss "xcrun not found — install Xcode command-line tools: xcode-select --install"
fi

if xcrun --find notarytool >/dev/null 2>&1; then
  ok "xcrun notarytool available"
else
  miss "xcrun notarytool not available — requires Xcode 13+ or Command Line Tools 13+"
fi

if xcrun --find stapler >/dev/null 2>&1; then
  ok "xcrun stapler available"
else
  miss "xcrun stapler not available — required for stapling after notarization"
fi

echo ""

# ─── Developer identity in Keychain ───────────────────────────────────────────
echo "--- Keychain identities ---"

SIGNING_IDS=$(security find-identity -v -p codesigning 2>/dev/null | (grep "Developer ID Application" || true))
if [ -n "$SIGNING_IDS" ]; then
  COUNT=$(echo "$SIGNING_IDS" | wc -l | tr -d ' ')
  ok "$COUNT Developer ID Application identity/identities found in Keychain"
else
  miss "No 'Developer ID Application' certificate found in Keychain"
  miss "  → Obtain one from: https://developer.apple.com/account/resources/certificates/list"
fi

echo ""

# ─── Environment variables ────────────────────────────────────────────────────
echo "--- Environment variables ---"

check_env() {
  local var="$1"
  local desc="$2"
  if [ -n "${!var:-}" ]; then
    ok "$var is set ($desc)"
  else
    miss "$var is not set ($desc)"
  fi
}

check_env APPLE_ID        "Apple ID email for notarytool"
check_env APPLE_TEAM_ID   "10-character Apple Developer Team ID"

# Either APPLE_PASSWORD (app-specific password) or API key pair is valid
if [ -n "${APPLE_PASSWORD:-}" ]; then
  ok "APPLE_PASSWORD is set (app-specific password)"
elif [ -n "${APPLE_API_KEY_ID:-}" ] && [ -n "${APPLE_API_ISSUER:-}" ]; then
  ok "APPLE_API_KEY_ID + APPLE_API_ISSUER are set (App Store Connect API key)"
else
  miss "No notarization credential set — need APPLE_PASSWORD *or* APPLE_API_KEY_ID + APPLE_API_ISSUER"
fi

echo ""

# ─── tauri.conf.json signing config ───────────────────────────────────────────
echo "--- tauri.conf.json ---"

TAURI_CONF="src-tauri/tauri.conf.json"
if [ -f "$TAURI_CONF" ]; then
  if (grep -q "signingIdentity" "$TAURI_CONF" || true) && grep -q "signingIdentity" "$TAURI_CONF"; then
    IDENTITY=$(grep '"signingIdentity"' "$TAURI_CONF" | head -1 | sed 's/.*: *"\(.*\)".*/\1/')
    if echo "$IDENTITY" | grep -q "Developer ID Application"; then
      ok "signingIdentity configured: $IDENTITY"
    else
      warn "signingIdentity is set but does not look like a Developer ID Application certificate: $IDENTITY"
    fi
  else
    miss "signingIdentity not set in $TAURI_CONF"
    miss "  → See docs/APPLE-DISTRIBUTION.md Step 1"
  fi
else
  warn "$TAURI_CONF not found — run this script from the project root"
fi

echo ""

# ─── Summary ──────────────────────────────────────────────────────────────────
echo "=== Summary ==="
echo "  OK:      $PASS"
echo "  WARN:    $WARN"
echo "  MISSING: $MISSING"
echo ""

if [ "$MISSING" -eq 0 ] && [ "$WARN" -eq 0 ]; then
  echo "Environment looks ready for signing and notarization."
elif [ "$MISSING" -eq 0 ]; then
  echo "Environment may work — review warnings above."
else
  echo "Fix missing items before attempting notarization."
  echo "See docs/APPLE-DISTRIBUTION.md for the full workflow."
fi

# Exit 0 always — this is a reporting script, not a gate.
exit 0
