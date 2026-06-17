#!/usr/bin/env bash
# workflow-topbar-mode-smoke.sh — Phase BB: Topbar + Mode Toggle Integrity smoke.
# Verifies topbar testids, mode pill buttons, chat trigger, and shell UI invariants.
# Usage: bash scripts/workflow-topbar-mode-smoke.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "[ERROR] Pass --confirm to run this smoke script."
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PASS=0; FAIL=0

chk() {
  local label="$1"; shift
  if "$@" &>/dev/null; then
    echo "[PASS] $label"; PASS=$((PASS+1))
  else
    echo "[FAIL] $label"; FAIL=$((FAIL+1))
  fi
}

cd "$ROOT"

echo "=== Phase BB: Topbar + Mode Toggle Integrity Smoke ==="

# ── Phase BB deliverables ─────────────────────────────────────────────────────
echo ""
echo "-- Phase BB deliverables --"
chk "tests/e2e/phase-bb.spec.ts exists"              test -f tests/e2e/phase-bb.spec.ts
chk "workflow-topbar-mode-smoke.sh exists"            test -f scripts/workflow-topbar-mode-smoke.sh
chk "workflow-topbar-mode:smoke in package.json"     grep -q 'workflow-topbar-mode:smoke' package.json
chk "CHANGELOG.md has 0.53.0 entry"                  grep -q '0.53.0' CHANGELOG.md

# ── App.tsx shell testids ─────────────────────────────────────────────────────
echo ""
echo "-- App.tsx shell testids --"
chk "App.tsx: db-status testid"                      grep -q 'db-status' src/App.tsx
chk "App.tsx: ffmpeg-status testid"                  grep -q 'ffmpeg-status' src/App.tsx
chk "App.tsx: qa-status testid"                      grep -q 'qa-status' src/App.tsx
chk "App.tsx: cinema-mode-pill testid"               grep -q 'cinema-mode-pill' src/App.tsx
chk "App.tsx: cinema-mode-manual testid"             grep -q 'cinema-mode-manual' src/App.tsx
chk "App.tsx: cinema-mode-google-api testid"         grep -q 'cinema-mode-google-api' src/App.tsx
chk "App.tsx: cinema-mode-auto-pilot testid"         grep -q 'cinema-mode-auto-pilot' src/App.tsx
chk "App.tsx: topbar-chat-btn testid"                grep -q 'topbar-chat-btn' src/App.tsx

# ── CommandChat testids ───────────────────────────────────────────────────────
echo ""
echo "-- CommandChat testids --"
chk "CommandChat: command-input testid"              grep -q 'command-input' src/components/CommandChat.tsx
chk "CommandChat: run-command testid"                grep -q 'run-command' src/components/CommandChat.tsx

# ── Module error boundary still intact ───────────────────────────────────────
echo ""
echo "-- Error boundary still intact --"
chk "ModuleErrorBoundary.tsx exists"                 test -f src/components/ModuleErrorBoundary.tsx
chk "App.tsx: ModuleErrorBoundary in use"            grep -q 'ModuleErrorBoundary' src/App.tsx

# ── Security: forbidden patterns ──────────────────────────────────────────────
echo ""
echo "-- Security: forbidden patterns --"
chk "no generateVideo"                               bash -c '! grep -rq "generateVideo" src/components/'
chk "no runVeo"                                      bash -c '! grep -rq "runVeo" src/components/'
chk "no autoCommit"                                  bash -c '! grep -rq "autoCommit" src/components/'
chk "no autoUpload"                                  bash -c '! grep -rq "autoUpload" src/components/'
chk "no git push in components"                      bash -c '! grep -rq "git push" src/components/'
chk "no AIzaSy hardcoded"                            bash -c '! grep -rq "AIzaSy" src/components/'
chk "no bypassGate"                                  bash -c '! grep -rq "bypassGate" src/components/'
chk "no openExternal"                                bash -c '! grep -rq "openExternal" src/components/'

# ── Prior phase deliverables ──────────────────────────────────────────────────
echo ""
echo "-- Prior phase deliverables --"
chk "phase-ba.spec.ts present"                       test -f tests/e2e/phase-ba.spec.ts
chk "phase-az.spec.ts present"                       test -f tests/e2e/phase-az.spec.ts
chk "workflow-error-boundary-smoke.sh present"       test -f scripts/workflow-error-boundary-smoke.sh

# ── Artifact hygiene ──────────────────────────────────────────────────────────
echo ""
echo "-- Artifact hygiene --"
chk "no qa-report JSON tracked in git"               bash -c '! git ls-files reports/qa/ | grep -q "qa-report-.*\.json"'

# ── TypeScript ────────────────────────────────────────────────────────────────
echo ""
echo "-- TypeScript --"
chk "tsc --noEmit clean"                             npx tsc --noEmit

# ── Package check ─────────────────────────────────────────────────────────────
echo ""
echo "-- package:check --"
chk "npm run package:check passes"                   npm run package:check

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "==================================================="
printf "Phase BB topbar-mode smoke: %d passed  %d failed\n" "$PASS" "$FAIL"
echo "==================================================="

if [[ "$FAIL" -gt 0 ]]; then
  echo "[ERROR] $FAIL check(s) failed — topbar/mode integrity not confirmed."
  exit 1
fi

echo "All Phase BB smoke checks passed. Topbar + mode gate is clean."
