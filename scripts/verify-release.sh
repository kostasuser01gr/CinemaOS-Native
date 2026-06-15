#!/usr/bin/env bash
# scripts/verify-release.sh — full release acceptance pipeline.
# Runs every phase acceptance check in sequence.
# Exit code 0 = all passed.  Non-zero = one or more checks failed.
set -euo pipefail

echo "=== CinemaOS Release Verification ==="
echo "    $(date -u '+%Y-%m-%dT%H:%M:%SZ')"
echo ""

PASS=0
FAIL=0
RESULTS=()

run_check() {
  local name="$1"; shift
  printf "  %-45s" "$name"
  if "$@" >/dev/null 2>&1; then
    echo "PASS"
    PASS=$((PASS+1))
    RESULTS+=("PASS  $name")
  else
    echo "FAIL"
    FAIL=$((FAIL+1))
    RESULTS+=("FAIL  $name")
  fi
}

# ── Rust ─────────────────────────────────────────────────────────────────────
echo "--- Rust ---"
run_check "cargo fmt"   cargo fmt --manifest-path src-tauri/Cargo.toml
run_check "cargo check" cargo check --manifest-path src-tauri/Cargo.toml

# ── TypeScript ───────────────────────────────────────────────────────────────
echo ""
echo "--- TypeScript ---"
run_check "typecheck"   npm run typecheck
run_check "build"       npm run build

# ── E2E ──────────────────────────────────────────────────────────────────────
echo ""
echo "--- E2E Tests ---"
run_check "test:e2e:trace" npm run test:e2e:trace

# ── Inspections ──────────────────────────────────────────────────────────────
echo ""
echo "--- Inspections ---"
run_check "inspect:db"      npm run inspect:db
run_check "inspect:ffmpeg"  npm run inspect:ffmpeg
run_check "inspect:media"   npm run inspect:media
run_check "inspect:secrets" npm run inspect:secrets

# ── Packaging ────────────────────────────────────────────────────────────────
echo ""
echo "--- Packaging ---"
run_check "package:check" npm run package:check

# ── Summary ──────────────────────────────────────────────────────────────────
echo ""
echo "=== Results: ${PASS} passed, ${FAIL} failed ==="
echo ""
for r in "${RESULTS[@]}"; do echo "  $r"; done
echo ""

if [[ $FAIL -gt 0 ]]; then
  echo "RELEASE BLOCKED — fix failures above before shipping."
  exit 1
fi

echo "RELEASE READY — all checks passed."
