#!/usr/bin/env bash
# workflow-rapid-switch-smoke.sh — Phase AZ: Rapid-Switch Stress smoke.
# Verifies that the codebase has no patterns that would cause state bleed,
# Suspense stalls, or navigation crashes under rapid module switching.
# Usage: bash scripts/workflow-rapid-switch-smoke.sh --confirm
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

echo "=== Phase AZ: Rapid-Switch Stress + Second-Visit Cache Smoke ==="

# ── Phase AZ deliverables ─────────────────────────────────────────────────────
echo ""
echo "-- Phase AZ deliverables --"
chk "tests/e2e/phase-az.spec.ts exists"              test -f tests/e2e/phase-az.spec.ts
chk "workflow-rapid-switch-smoke.sh exists"           test -f scripts/workflow-rapid-switch-smoke.sh
chk "workflow-rapid-switch:smoke in package.json"    grep -q 'workflow-rapid-switch:smoke' package.json
chk "CHANGELOG.md has 0.51.0 entry"                  grep -q '0.51.0' CHANGELOG.md

# ── Module registry: Suspense + lazy integrity ────────────────────────────────
echo ""
echo "-- Module registry: Suspense + lazy integrity --"
chk "App.tsx: Suspense boundary present"             grep -q 'Suspense' src/App.tsx
chk "App.tsx: ModuleFallback testid"                 grep -q 'module-fallback' src/App.tsx
chk "index.ts: lazyComp helper"                      grep -q 'function lazyComp' src/components/index.ts
chk "index.ts: 29 lazyComp( calls"                  bash -c 'grep -c "lazyComp(" src/components/index.ts | grep -q "^29$"'
chk "index.ts: no Placeholder( calls"               bash -c '! grep -q "Placeholder(" src/components/index.ts'

# ── Navigation: no shared mutable globals ────────────────────────────────────
echo ""
echo "-- Navigation: no shared mutable globals --"
chk "no window.addEventListener in components"       bash -c '! grep -rq "window\.addEventListener" src/components/'
chk "no window.setTimeout in components"             bash -c '! grep -rq "window\.setTimeout" src/components/'
chk "no window.setInterval in components"            bash -c '! grep -rq "window\.setInterval" src/components/'

# ── Security: forbidden generation/automation patterns ────────────────────────
echo ""
echo "-- Security: forbidden patterns --"
chk "no generateVideo"                               bash -c '! grep -rq "generateVideo" src/components/'
chk "no runVeo"                                      bash -c '! grep -rq "runVeo" src/components/'
chk "no queueVeo"                                    bash -c '! grep -rq "queueVeo" src/components/'
chk "no image_gen call"                              bash -c '! grep -rqE "image_gen\s*\(|run_image_gen|invokeImageGen" src/components/'
chk "no autoCommit"                                  bash -c '! grep -rq "autoCommit" src/components/'
chk "no autoUpload"                                  bash -c '! grep -rq "autoUpload" src/components/'
chk "no autoPublish"                                 bash -c '! grep -rq "autoPublish" src/components/'
chk "no autoSync"                                    bash -c '! grep -rq "autoSync" src/components/'
chk "no git push in components"                      bash -c '! grep -rq "git push" src/components/'
chk "no AIzaSy hardcoded"                            bash -c '! grep -rq "AIzaSy" src/components/'
chk "no bypassGate"                                  bash -c '! grep -rq "bypassGate" src/components/'
chk "no forceCapability"                             bash -c '! grep -rq "forceCapability" src/components/'
chk "no skipGate"                                    bash -c '! grep -rq "skipGate" src/components/'

# ── Prior phase deliverables present ─────────────────────────────────────────
echo ""
echo "-- Prior phase deliverables --"
chk "phase-ay.spec.ts present"                       test -f tests/e2e/phase-ay.spec.ts
chk "phase-ax.spec.ts present"                       test -f tests/e2e/phase-ax.spec.ts
chk "phase-aw.spec.ts present"                       test -f tests/e2e/phase-aw.spec.ts
chk "docs/GOLDEN_MASTER.md present"                  test -f docs/GOLDEN_MASTER.md
chk "docs/RELEASE_CANDIDATE.md present"              test -f docs/RELEASE_CANDIDATE.md
chk "workflow-golden-master-smoke.sh present"        test -f scripts/workflow-golden-master-smoke.sh
chk "workflow-release-candidate-smoke.sh present"    test -f scripts/workflow-release-candidate-smoke.sh

# ── Artifact hygiene ──────────────────────────────────────────────────────────
echo ""
echo "-- Artifact hygiene --"
chk "no qa-report JSON tracked in git"               bash -c '! git ls-files reports/qa/ | grep -q "qa-report-.*\.json"'
chk "reports/qa/qa-report-*.json in .gitignore"     grep -q 'qa-report-\*\.json' .gitignore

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
printf "Phase AZ rapid-switch smoke: %d passed  %d failed\n" "$PASS" "$FAIL"
echo "==================================================="

if [[ "$FAIL" -gt 0 ]]; then
  echo "[ERROR] $FAIL check(s) failed — rapid-switch integrity not confirmed."
  exit 1
fi

echo "All Phase AZ smoke checks passed. Rapid-switch stress gate is clean."
