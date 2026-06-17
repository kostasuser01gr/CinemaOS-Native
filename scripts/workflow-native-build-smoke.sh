#!/usr/bin/env bash
# workflow-native-build-smoke.sh — Phase BF: Native Build Artifact Verification smoke.
# Verifies Tauri config, build docs, artifact hygiene, and security invariants.
# Usage: bash scripts/workflow-native-build-smoke.sh --confirm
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

echo "=== Phase BF: Native Build Artifact Verification Smoke ==="

# ── Phase BF deliverables ─────────────────────────────────────────────────────
echo ""
echo "-- Phase BF deliverables --"
chk "docs/NATIVE_BUILD_MANIFEST.md exists"               test -f docs/NATIVE_BUILD_MANIFEST.md
chk "docs/LOCAL_INSTALL_CHECKLIST.md exists"             test -f docs/LOCAL_INSTALL_CHECKLIST.md
chk "docs/OPERATOR_HANDOFF.md exists"                    test -f docs/OPERATOR_HANDOFF.md
chk "docs/FINAL_PACKAGE_MANIFEST.md exists"              test -f docs/FINAL_PACKAGE_MANIFEST.md
chk "tests/e2e/phase-bf.spec.ts exists"                  test -f tests/e2e/phase-bf.spec.ts
chk "workflow-native-build:smoke in package.json"        grep -q 'workflow-native-build:smoke' package.json
chk "CHANGELOG.md has 0.57.0 entry"                      grep -q '0.57.0' CHANGELOG.md

# ── Tauri native config ───────────────────────────────────────────────────────
echo ""
echo "-- Tauri native config --"
chk "src-tauri/tauri.conf.json exists"                   test -f src-tauri/tauri.conf.json
chk "src-tauri/Cargo.toml exists"                        test -f src-tauri/Cargo.toml
chk "src-tauri/src exists"                               test -d src-tauri/src
chk "tauri.conf.json: productName CinemaOS Native"       grep -q '"productName": "CinemaOS Native"' src-tauri/tauri.conf.json
chk "tauri.conf.json: identifier com.cinemaos.native"    grep -q '"identifier": "com.cinemaos.native"' src-tauri/tauri.conf.json
chk "tauri.conf.json: version 0.2.0"                     grep -q '"version": "0.2.0"' src-tauri/tauri.conf.json
chk "tauri.conf.json: dmg bundle target"                 grep -q '"dmg"' src-tauri/tauri.conf.json
chk "tauri.conf.json: app bundle target"                 grep -q '"app"' src-tauri/tauri.conf.json
chk "tauri.conf.json: no remote push config"             bash -c '! grep -q "push\|remote\|github" src-tauri/tauri.conf.json'

# ── Artifact hygiene ──────────────────────────────────────────────────────────
echo ""
echo "-- Artifact hygiene --"
chk "no tracked qa-report-*.json"                        bash -c '! git ls-files reports/qa/ | grep -q "qa-report-.*\.json"'
chk "no .github/workflows directory"                     bash -c '! test -d .github/workflows'
chk "no .github directory"                               bash -c '! test -d .github'

# ── Security: forbidden frontend patterns ─────────────────────────────────────
echo ""
echo "-- Security: forbidden frontend patterns --"
chk "no generateVideo in components"                     bash -c '! grep -rq "generateVideo" src/components/'
chk "no runVeo in components"                            bash -c '! grep -rq "runVeo" src/components/'
chk "no queueVeo in components"                          bash -c '! grep -rq "queueVeo" src/components/'
chk "no image_gen invocation in components"              bash -c '! grep -rqE "\bimage_gen\b" src/components/'
chk "no autoCommit in components"                        bash -c '! grep -rq "autoCommit" src/components/'
chk "no git push literal in components"                  bash -c '! grep -rq "git push" src/components/'
chk "no gh pr create in components"                      bash -c '! grep -rq "gh pr create" src/components/'
chk "no access_token literal in components"              bash -c '! grep -rq "access_token" src/components/'
chk "no refresh_token literal in components"             bash -c '! grep -rq "refresh_token" src/components/'
chk "no client_secret literal in components"             bash -c '! grep -rq "client_secret" src/components/'
chk "no AIzaSy hardcoded in components"                  bash -c '! grep -rq "AIzaSy" src/components/'
chk "no sk- hardcoded in components"                     bash -c '! grep -rqE '"'"'\bsk-[A-Za-z0-9]'"'"' src/components/'
chk "no openExternal in components"                      bash -c '! grep -rq "openExternal" src/components/'
chk "no shell.open in components"                        bash -c '! grep -rq "shell\.open" src/components/'
chk "no spawnEditor in components"                       bash -c '! grep -rq "spawnEditor" src/components/'
chk "no bypassGate in components"                        bash -c '! grep -rq "bypassGate" src/components/'
chk "no forceCapability in components"                   bash -c '! grep -rq "forceCapability" src/components/'
chk "no skipGate in components"                          bash -c '! grep -rq "skipGate" src/components/'
chk "no autoUpload in components"                        bash -c '! grep -rq "autoUpload" src/components/'
chk "no autoPublish in components"                       bash -c '! grep -rq "autoPublish" src/components/'
chk "no autoSync in components"                          bash -c '! grep -rq "autoSync" src/components/'

# ── Prior phase deliverables ──────────────────────────────────────────────────
echo ""
echo "-- Prior phase deliverables --"
chk "phase-be.spec.ts present"                           test -f tests/e2e/phase-be.spec.ts
chk "phase-bd.spec.ts present"                           test -f tests/e2e/phase-bd.spec.ts
chk "workflow-final-package-smoke.sh present"            test -f scripts/workflow-final-package-smoke.sh
chk "workflow-module-data-smoke.sh present"              test -f scripts/workflow-module-data-smoke.sh
chk "workflow-release-candidate-smoke.sh present"        test -f scripts/workflow-release-candidate-smoke.sh
chk "docs/RELEASE_CANDIDATE.md exists"                   test -f docs/RELEASE_CANDIDATE.md

# ── Module registry integrity ─────────────────────────────────────────────────
echo ""
echo "-- Module registry integrity --"
LAZY_COUNT="$(grep -c '= lazyComp(' src/components/index.ts)"
chk "index.ts: exactly 29 lazyComp assignments (got: $LAZY_COUNT)"  test "$LAZY_COUNT" = "29"

# ── TypeScript ────────────────────────────────────────────────────────────────
echo ""
echo "-- TypeScript --"
chk "tsc --noEmit clean"                                 npx tsc --noEmit

# ── Package check ─────────────────────────────────────────────────────────────
echo ""
echo "-- package:check --"
chk "npm run package:check passes"                       npm run package:check

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "==================================================="
printf "Phase BF native-build smoke: %d passed  %d failed\n" "$PASS" "$FAIL"
echo "==================================================="

if [[ "$FAIL" -gt 0 ]]; then
  echo "[ERROR] $FAIL check(s) failed — native build gate not clean."
  exit 1
fi

echo "All Phase BF smoke checks passed. Native build gate is clean."
