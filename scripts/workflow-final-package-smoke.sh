#!/usr/bin/env bash
# workflow-final-package-smoke.sh — Phase BE: Final Local Package + Operator Handoff smoke.
# Verifies final docs, artifact hygiene, and security invariants for local distribution.
# Usage: bash scripts/workflow-final-package-smoke.sh --confirm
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

echo "=== Phase BE: Final Local Package + Operator Handoff Smoke ==="

# ── Phase BE deliverables ─────────────────────────────────────────────────────
echo ""
echo "-- Phase BE deliverables --"
chk "docs/OPERATOR_HANDOFF.md exists"                   test -f docs/OPERATOR_HANDOFF.md
chk "docs/FINAL_PACKAGE_MANIFEST.md exists"             test -f docs/FINAL_PACKAGE_MANIFEST.md
chk "docs/RELEASE_CANDIDATE.md exists"                  test -f docs/RELEASE_CANDIDATE.md
chk "tests/e2e/phase-be.spec.ts exists"                 test -f tests/e2e/phase-be.spec.ts
chk "workflow-final-package:smoke in package.json"      grep -q 'workflow-final-package:smoke' package.json
chk "CHANGELOG.md has 0.56.0 entry"                     grep -q '0.56.0' CHANGELOG.md

# ── Artifact hygiene ──────────────────────────────────────────────────────────
echo ""
echo "-- Artifact hygiene --"
chk "no tracked qa-report-*.json"                       bash -c '! git ls-files reports/qa/ | grep -q "qa-report-.*\.json"'
chk "no .github/workflows directory"                    bash -c '! test -d .github/workflows'
chk "no .github directory at all"                       bash -c '! test -d .github'

# ── Security: forbidden frontend patterns ─────────────────────────────────────
echo ""
echo "-- Security: forbidden frontend patterns --"
chk "no generateVideo in components"                    bash -c '! grep -rq "generateVideo" src/components/'
chk "no runVeo in components"                           bash -c '! grep -rq "runVeo" src/components/'
chk "no queueVeo in components"                         bash -c '! grep -rq "queueVeo" src/components/'
chk "no image_gen (invocation) in components"           bash -c '! grep -rqE "\bimage_gen\b" src/components/'
chk "no autoCommit in components"                       bash -c '! grep -rq "autoCommit" src/components/'
chk "no git push literal in components"                 bash -c '! grep -rq "git push" src/components/'
chk "no gh pr create in components"                     bash -c '! grep -rq "gh pr create" src/components/'
chk "no access_token literal in components"             bash -c '! grep -rq "access_token" src/components/'
chk "no refresh_token literal in components"            bash -c '! grep -rq "refresh_token" src/components/'
chk "no client_secret literal in components"            bash -c '! grep -rq "client_secret" src/components/'
chk "no AIzaSy hardcoded in components"                 bash -c '! grep -rq "AIzaSy" src/components/'
chk "no sk- hardcoded in components"                    bash -c '! grep -rqE '"'"'\bsk-[A-Za-z0-9]'"'"' src/components/'
chk "no openExternal in components"                     bash -c '! grep -rq "openExternal" src/components/'
chk "no shell.open in components"                       bash -c '! grep -rq "shell\.open" src/components/'
chk "no spawnEditor in components"                      bash -c '! grep -rq "spawnEditor" src/components/'
chk "no bypassGate in components"                       bash -c '! grep -rq "bypassGate" src/components/'
chk "no forceCapability in components"                  bash -c '! grep -rq "forceCapability" src/components/'
chk "no skipGate in components"                         bash -c '! grep -rq "skipGate" src/components/'
chk "no autoUpload in components"                       bash -c '! grep -rq "autoUpload" src/components/'
chk "no autoPublish in components"                      bash -c '! grep -rq "autoPublish" src/components/'
chk "no autoSync in components"                         bash -c '! grep -rq "autoSync" src/components/'

# ── Prior phase deliverables ──────────────────────────────────────────────────
echo ""
echo "-- Prior phase deliverables --"
chk "phase-bd.spec.ts present"                          test -f tests/e2e/phase-bd.spec.ts
chk "phase-bc.spec.ts present"                          test -f tests/e2e/phase-bc.spec.ts
chk "phase-bb.spec.ts present"                          test -f tests/e2e/phase-bb.spec.ts
chk "phase-ba.spec.ts present"                          test -f tests/e2e/phase-ba.spec.ts
chk "workflow-module-data-smoke.sh present"             test -f scripts/workflow-module-data-smoke.sh
chk "workflow-command-chat-smoke.sh present"            test -f scripts/workflow-command-chat-smoke.sh
chk "workflow-release-candidate-smoke.sh present"       test -f scripts/workflow-release-candidate-smoke.sh

# ── lazyComp registry integrity ───────────────────────────────────────────────
echo ""
echo "-- Module registry integrity --"
LAZY_COUNT="$(grep -c '= lazyComp(' src/components/index.ts)"
chk "index.ts: exactly 29 lazyComp assignments (got: $LAZY_COUNT)"  test "$LAZY_COUNT" = "29"

# ── TypeScript ────────────────────────────────────────────────────────────────
echo ""
echo "-- TypeScript --"
chk "tsc --noEmit clean"                                npx tsc --noEmit

# ── Package check ─────────────────────────────────────────────────────────────
echo ""
echo "-- package:check --"
chk "npm run package:check passes"                      npm run package:check

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "==================================================="
printf "Phase BE final-package smoke: %d passed  %d failed\n" "$PASS" "$FAIL"
echo "==================================================="

if [[ "$FAIL" -gt 0 ]]; then
  echo "[ERROR] $FAIL check(s) failed — final package gate not clean."
  exit 1
fi

echo "All Phase BE smoke checks passed. Final package gate is clean."
