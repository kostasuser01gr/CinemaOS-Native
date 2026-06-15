#!/usr/bin/env bash
# release-local.sh — Phase X: local release packaging automation.
#
# Assembles a dated release directory containing:
#   - CinemaOS Native_<VERSION>_aarch64.dmg
#   - cinemaos-native-<VERSION>-source.tar.gz
#   - manifest.json  (version, date, git ref, file list with sizes)
#   - SHA256SUMS.txt (checksums for DMG + tarball)
#
# Does NOT notarize, sign, or submit to the App Store.
# See docs/APPLE-DISTRIBUTION.md for signing/notarization guidance.
#
# Usage:
#   bash scripts/release-local.sh --confirm
#   bash scripts/release-local.sh --confirm --skip-build   (DMG must already exist)

set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "[ERROR] Pass --confirm to run the release packaging script."
  echo "Usage: bash scripts/release-local.sh --confirm [--skip-build]"
  exit 1
fi
shift

SKIP_BUILD=false
for arg in "$@"; do
  case "$arg" in
    --skip-build) SKIP_BUILD=true ;;
  esac
done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VERSION=$(python3 -c "import json; d=json.load(open('$ROOT/src-tauri/tauri.conf.json')); print(d['version'])")
DATE=$(date '+%Y-%m-%d')
GIT_REF=$(git -C "$ROOT" rev-parse --short HEAD 2>/dev/null || echo "no-git")
RELEASE_DIR="$ROOT/release/$DATE"
DMG_SRC="$ROOT/src-tauri/target/release/bundle/dmg/CinemaOS Native_${VERSION}_aarch64.dmg"
DMG_NAME="CinemaOS_Native_${VERSION}_aarch64.dmg"
TARBALL_NAME="cinemaos-native-${VERSION}-source.tar.gz"

echo "=== CinemaOS Native — Local Release Packager ==="
echo "Version:     $VERSION"
echo "Date:        $DATE"
echo "Git ref:     $GIT_REF"
echo "Release dir: $RELEASE_DIR"
echo "Skip build:  $SKIP_BUILD"
echo ""

# ── Step 1: Build (unless --skip-build) ───────────────────────────────────────
if [[ "$SKIP_BUILD" = false ]]; then
  echo "--- Step 1: Tauri native build ---"
  npm run tauri build 2>&1 | tail -5
  echo ""
else
  echo "--- Step 1: skipped (--skip-build) ---"
fi

# ── Step 2: Verify DMG exists ─────────────────────────────────────────────────
echo "--- Step 2: Verify DMG ---"
if [[ ! -f "$DMG_SRC" ]]; then
  echo "[ERROR] DMG not found: $DMG_SRC"
  echo "Run without --skip-build or run: npm run tauri build"
  exit 1
fi
DMG_SIZE=$(du -sh "$DMG_SRC" | cut -f1)
echo "[OK] DMG found: $DMG_SIZE"
echo ""

# ── Step 3: Create release directory ──────────────────────────────────────────
echo "--- Step 3: Create release directory ---"
mkdir -p "$RELEASE_DIR"
echo "[OK] $RELEASE_DIR"
echo ""

# ── Step 4: Copy DMG ──────────────────────────────────────────────────────────
echo "--- Step 4: Copy DMG ---"
cp "$DMG_SRC" "$RELEASE_DIR/$DMG_NAME"
echo "[OK] $DMG_NAME"
echo ""

# ── Step 5: Source tarball (excluding build artifacts and secrets) ─────────────
echo "--- Step 5: Source tarball ---"
EXCLUDE_PATTERNS=(
  "--exclude=.git"
  "--exclude=node_modules"
  "--exclude=src-tauri/target"
  "--exclude=dist"
  "--exclude=output"
  "--exclude=release"
  "--exclude=.env"
  "--exclude=*.env"
  "--exclude=*.pem"
  "--exclude=*.p12"
  "--exclude=*.keychain"
)
tar -czf "$RELEASE_DIR/$TARBALL_NAME" \
  "${EXCLUDE_PATTERNS[@]}" \
  -C "$ROOT" .
TARBALL_SIZE=$(du -sh "$RELEASE_DIR/$TARBALL_NAME" | cut -f1)
echo "[OK] $TARBALL_NAME ($TARBALL_SIZE)"
echo ""

# ── Step 6: SHA256 checksums ──────────────────────────────────────────────────
echo "--- Step 6: SHA256SUMS ---"
cd "$RELEASE_DIR"
shasum -a 256 "$DMG_NAME" "$TARBALL_NAME" > SHA256SUMS.txt
cat SHA256SUMS.txt
echo ""

# ── Step 7: manifest.json ─────────────────────────────────────────────────────
echo "--- Step 7: manifest.json ---"
DMG_SHA=$(shasum -a 256 "$DMG_NAME" | cut -d' ' -f1)
TAR_SHA=$(shasum -a 256 "$TARBALL_NAME" | cut -d' ' -f1)
DMG_BYTES=$(stat -f%z "$DMG_NAME" 2>/dev/null || stat -c%s "$DMG_NAME")
TAR_BYTES=$(stat -f%z "$TARBALL_NAME" 2>/dev/null || stat -c%s "$TARBALL_NAME")

python3 > manifest.json <<PYEOF
import json
manifest = {
    "product": "CinemaOS Native",
    "version": "$VERSION",
    "release_date": "$DATE",
    "git_ref": "$GIT_REF",
    "build_host": "local",
    "signed": False,
    "notarized": False,
    "artifacts": [
        {
            "name": "$DMG_NAME",
            "type": "dmg",
            "arch": "aarch64",
            "platform": "macos",
            "size_bytes": $DMG_BYTES,
            "sha256": "$DMG_SHA"
        },
        {
            "name": "$TARBALL_NAME",
            "type": "source",
            "size_bytes": $TAR_BYTES,
            "sha256": "$TAR_SHA"
        }
    ],
    "notes": [
        "This is a local (unsigned, unnotarized) build.",
        "Gatekeeper will block unsigned apps on macOS. See docs/APPLE-DISTRIBUTION.md.",
        "Do not distribute to end users without signing and notarization."
    ]
}
print(json.dumps(manifest, indent=2))
PYEOF

echo "[OK] manifest.json written"
echo ""

# ── Summary ───────────────────────────────────────────────────────────────────
cd "$ROOT"
echo "==================================================="
echo "Release packaged: $RELEASE_DIR"
echo ""
ls -lh "$RELEASE_DIR"
echo ""
echo "Contents:"
echo "  $DMG_NAME  — distributable app bundle (unsigned)"
echo "  $TARBALL_NAME  — full source archive"
echo "  SHA256SUMS.txt  — integrity checksums"
echo "  manifest.json   — machine-readable release metadata"
echo ""
echo "NOTE: This build is NOT signed or notarized."
echo "      See docs/APPLE-DISTRIBUTION.md before distributing."
