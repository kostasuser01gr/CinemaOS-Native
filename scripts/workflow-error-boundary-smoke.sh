#!/usr/bin/env bash
# workflow-error-boundary-smoke.sh — Phase BA: Error Boundary Coverage smoke.
# Verifies that ModuleErrorBoundary is correctly wired, testids are in place,
# and all security invariants are still satisfied.
# Usage: bash scripts/workflow-error-boundary-smoke.sh --confirm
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

echo "=== Phase BA: Error Boundary Coverage Smoke ==="

# ── Phase BA deliverables ─────────────────────────────────────────────────────
echo ""
echo "-- Phase BA deliverables --"
chk "src/components/ModuleErrorBoundary.tsx exists"   test -f src/components/ModuleErrorBoundary.tsx
chk "tests/e2e/phase-ba.spec.ts exists"              test -f tests/e2e/phase-ba.spec.ts
chk "workflow-error-boundary-smoke.sh exists"         test -f scripts/workflow-error-boundary-smoke.sh
chk "workflow-error-boundary:smoke in package.json"  grep -q 'workflow-error-boundary:smoke' package.json
chk "CHANGELOG.md has 0.52.0 entry"                  grep -q '0.52.0' CHANGELOG.md

# ── ModuleErrorBoundary implementation ───────────────────────────────────────
echo ""
echo "-- ModuleErrorBoundary implementation --"
chk "ModuleErrorBoundary: getDerivedStateFromError"  grep -q 'getDerivedStateFromError' src/components/ModuleErrorBoundary.tsx
chk "ModuleErrorBoundary: componentDidCatch"         grep -q 'componentDidCatch' src/components/ModuleErrorBoundary.tsx
chk "ModuleErrorBoundary: module-error-boundary testid" grep -q 'module-error-boundary' src/components/ModuleErrorBoundary.tsx
chk "ModuleErrorBoundary: module-error-fallback testid" grep -q 'module-error-fallback' src/components/ModuleErrorBoundary.tsx
chk "ModuleErrorBoundary: module-error-retry testid" grep -q 'module-error-retry' src/components/ModuleErrorBoundary.tsx
chk "ModuleErrorBoundary: display contents (layout neutral)" grep -q 'display.*contents' src/components/ModuleErrorBoundary.tsx

# ── App.tsx wiring ────────────────────────────────────────────────────────────
echo ""
echo "-- App.tsx wiring --"
chk "App.tsx: imports ModuleErrorBoundary"           grep -q 'ModuleErrorBoundary' src/App.tsx
chk "App.tsx: ModuleErrorBoundary wraps Suspense"    bash -c 'grep -A2 "ModuleErrorBoundary>" src/App.tsx | grep -q "Suspense"'
chk "App.tsx: Suspense boundary still present"       grep -q 'Suspense' src/App.tsx
chk "App.tsx: ModuleFallback still present"          grep -q 'ModuleFallback' src/App.tsx
chk "App.tsx: module-fallback testid still present"  grep -q 'module-fallback' src/App.tsx

# ── Module registry still intact ─────────────────────────────────────────────
echo ""
echo "-- Module registry --"
chk "index.ts: lazyComp helper"                      grep -q 'function lazyComp' src/components/index.ts
chk "index.ts: 29 lazyComp( calls"                  bash -c 'grep -c "lazyComp(" src/components/index.ts | grep -q "^29$"'
chk "index.ts: no Placeholder( calls"               bash -c '! grep -q "Placeholder(" src/components/index.ts'

# ── Security: forbidden patterns ──────────────────────────────────────────────
echo ""
echo "-- Security: forbidden patterns --"
chk "no generateVideo"                               bash -c '! grep -rq "generateVideo" src/components/'
chk "no runVeo"                                      bash -c '! grep -rq "runVeo" src/components/'
chk "no queueVeo"                                    bash -c '! grep -rq "queueVeo" src/components/'
chk "no image_gen call"                              bash -c '! grep -rqE "image_gen\s*\(|run_image_gen|invokeImageGen" src/components/'
chk "no autoCommit"                                  bash -c '! grep -rq "autoCommit" src/components/'
chk "no autoUpload"                                  bash -c '! grep -rq "autoUpload" src/components/'
chk "no autoPublish"                                 bash -c '! grep -rq "autoPublish" src/components/'
chk "no git push in components"                      bash -c '! grep -rq "git push" src/components/'
chk "no AIzaSy hardcoded"                            bash -c '! grep -rq "AIzaSy" src/components/'
chk "no bypassGate"                                  bash -c '! grep -rq "bypassGate" src/components/'
chk "no forceCapability"                             bash -c '! grep -rq "forceCapability" src/components/'
chk "no skipGate"                                    bash -c '! grep -rq "skipGate" src/components/'
chk "no openExternal"                                bash -c '! grep -rq "openExternal" src/components/'
chk "no spawnEditor"                                 bash -c '! grep -rq "spawnEditor" src/components/'

# ── Prior phase deliverables ──────────────────────────────────────────────────
echo ""
echo "-- Prior phase deliverables --"
chk "phase-az.spec.ts present"                       test -f tests/e2e/phase-az.spec.ts
chk "phase-ay.spec.ts present"                       test -f tests/e2e/phase-ay.spec.ts
chk "phase-ax.spec.ts present"                       test -f tests/e2e/phase-ax.spec.ts
chk "docs/GOLDEN_MASTER.md present"                  test -f docs/GOLDEN_MASTER.md
chk "workflow-golden-master-smoke.sh present"        test -f scripts/workflow-golden-master-smoke.sh
chk "workflow-rapid-switch-smoke.sh present"         test -f scripts/workflow-rapid-switch-smoke.sh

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
printf "Phase BA error-boundary smoke: %d passed  %d failed\n" "$PASS" "$FAIL"
echo "==================================================="

if [[ "$FAIL" -gt 0 ]]; then
  echo "[ERROR] $FAIL check(s) failed — error boundary integrity not confirmed."
  exit 1
fi

echo "All Phase BA smoke checks passed. Error boundary gate is clean."
