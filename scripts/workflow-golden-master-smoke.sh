#!/usr/bin/env bash
# workflow-golden-master-smoke.sh — Phase AY: Golden Master Packaging Lock smoke.
# Verifies golden master readiness: docs, security invariants, forbidden patterns,
# module registry, all prior phase smoke scripts present, and build readiness.
# Usage: bash scripts/workflow-golden-master-smoke.sh --confirm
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

echo "=== Phase AY: Golden Master Packaging Lock Smoke ==="

# ── Golden Master documentation ───────────────────────────────────────────────
echo ""
echo "-- Golden Master documentation --"
chk "docs/GOLDEN_MASTER.md exists"                   test -f docs/GOLDEN_MASTER.md
chk "GOLDEN_MASTER.md: DO NOT PUSH note"             grep -qi "do not push" docs/GOLDEN_MASTER.md
chk "GOLDEN_MASTER.md: security invariants"          grep -q "Security Invariants" docs/GOLDEN_MASTER.md
chk "GOLDEN_MASTER.md: validation matrix"            grep -q "Validation Command Matrix" docs/GOLDEN_MASTER.md
chk "GOLDEN_MASTER.md: build readiness checklist"    grep -q "Build / Package Readiness" docs/GOLDEN_MASTER.md
chk "GOLDEN_MASTER.md: artifact hygiene rules"       grep -q "Artifact Hygiene" docs/GOLDEN_MASTER.md
chk "GOLDEN_MASTER.md: rollback strategy"            grep -q "Rollback Checkpoint" docs/GOLDEN_MASTER.md
chk "GOLDEN_MASTER.md: local distribution checklist" grep -q "Local Distribution Checklist" docs/GOLDEN_MASTER.md
chk "docs/RELEASE_CANDIDATE.md exists"               test -f docs/RELEASE_CANDIDATE.md
chk "RELEASE_CANDIDATE.md: DO NOT PUSH note"         grep -qi "do not push" docs/RELEASE_CANDIDATE.md

# ── Phase AY deliverables ─────────────────────────────────────────────────────
echo ""
echo "-- Phase AY deliverables --"
chk "tests/e2e/phase-ay.spec.ts exists"              test -f tests/e2e/phase-ay.spec.ts
chk "workflow-golden-master-smoke.sh exists"          test -f scripts/workflow-golden-master-smoke.sh
chk "workflow-golden-master:smoke in package.json"   grep -q 'workflow-golden-master:smoke' package.json
chk "CHANGELOG.md has 0.50.0 entry"                  grep -q '0.50.0' CHANGELOG.md

# ── Module registry integrity ─────────────────────────────────────────────────
echo ""
echo "-- Module registry --"
chk "index.ts: lazyComp helper present"              grep -q 'function lazyComp' src/components/index.ts
chk "index.ts: 29 lazyComp( calls"                  bash -c 'grep -c "lazyComp(" src/components/index.ts | grep -q "^29$"'
chk "index.ts: no Placeholder() for modules"         bash -c '! grep -qE "^\s*(command|library|script|scenes|shots|characters|locations|prompts|integration|queue|assets|review|timeline|captions|audio|visual|render|qa|process|submission|nodes|agents|health|audit|delivery|native|capability|gemini_prod|ai_drafts)\s*:.*Placeholder" src/components/index.ts'
chk "App.tsx: Suspense boundary"                     grep -q 'Suspense' src/App.tsx
chk "App.tsx: ModuleFallback component"              grep -q 'ModuleFallback' src/App.tsx

# ── Security: generation/upload/automation ────────────────────────────────────
echo ""
echo "-- Security: forbidden generation patterns --"
chk "no generateVideo"                               bash -c '! grep -rq "generateVideo" src/components/'
chk "no runVeo"                                      bash -c '! grep -rq "runVeo" src/components/'
chk "no queueVeo"                                    bash -c '! grep -rq "queueVeo" src/components/'
chk "no image_gen call"                              bash -c '! grep -rqE "image_gen\s*\(|run_image_gen|invokeImageGen" src/components/'
chk "no autoCommit"                                  bash -c '! grep -rq "autoCommit" src/components/'
chk "no autoUpload"                                  bash -c '! grep -rq "autoUpload" src/components/'
chk "no autoPublish"                                 bash -c '! grep -rq "autoPublish" src/components/'
chk "no autoSync"                                    bash -c '! grep -rq "autoSync" src/components/'

echo ""
echo "-- Security: forbidden push/remote patterns --"
chk "no git push in components"                      bash -c '! grep -rq "git push" src/components/'
chk "no gh pr create in components"                  bash -c '! grep -rq "gh pr create" src/components/'

echo ""
echo "-- Security: forbidden secret/key patterns --"
chk "no hardcoded AIzaSy"                            bash -c '! grep -rq "AIzaSy" src/components/'
chk "no sk- key prefix"                              bash -c '! grep -rq '"'"'"sk-'"'"' src/components/'
chk "no client_secret"                               bash -c '! grep -rq "client_secret" src/components/'
chk "no access_token literal"                        bash -c '! grep -rqE '"'"'["\x27]access_token["\x27]'"'"' src/components/'
chk "no refresh_token literal"                       bash -c '! grep -rqE '"'"'["\x27]refresh_token["\x27]'"'"' src/components/'

echo ""
echo "-- Security: forbidden external launch/gate bypass --"
chk "no openExternal"                                bash -c '! grep -rq "openExternal" src/components/'
chk "no shell.open"                                  bash -c '! grep -rq "shell\.open" src/components/'
chk "no spawnEditor"                                 bash -c '! grep -rq "spawnEditor" src/components/'
chk "no bypassGate"                                  bash -c '! grep -rq "bypassGate" src/components/'
chk "no forceCapability"                             bash -c '! grep -rq "forceCapability" src/components/'
chk "no skipGate"                                    bash -c '! grep -rq "skipGate" src/components/'

# ── Release docs: local-only / no-paid notes ──────────────────────────────────
echo ""
echo "-- Release doc completeness --"
chk "GOLDEN_MASTER.md: no-paid-automation note"     bash -c 'grep -qi "no paid\|no.*paid\|paid.*automation" docs/GOLDEN_MASTER.md'
chk "RELEASE_CANDIDATE.md: no-paid-automation note" bash -c 'grep -qi "no paid\|no.*paid\|paid.*automation" docs/RELEASE_CANDIDATE.md'
chk "CHANGELOG.md mentions Phase AX"                grep -q 'Phase AX' CHANGELOG.md
chk "CHANGELOG.md mentions Phase AW"                grep -q 'Phase AW' CHANGELOG.md

# ── All required smoke scripts present ────────────────────────────────────────
echo ""
echo "-- Prior smoke scripts present --"
chk "workflow-final-completion-smoke.sh"             test -f scripts/workflow-final-completion-smoke.sh
chk "workflow-release-candidate-smoke.sh"            test -f scripts/workflow-release-candidate-smoke.sh
chk "workflow-lazy-modules-smoke.sh"                 test -f scripts/workflow-lazy-modules-smoke.sh
chk "workflow-sonar-sweep-smoke.sh"                  test -f scripts/workflow-sonar-sweep-smoke.sh

# ── Transient artifact hygiene ────────────────────────────────────────────────
echo ""
echo "-- Artifact hygiene --"
chk "no qa-report JSON tracked in git"               bash -c '! git ls-files reports/qa/ | grep -q "qa-report-.*\.json"'
chk "no qa-report-latest.md tracked in git"         bash -c '! git ls-files reports/qa/ | grep -q "qa-report-latest"'
chk "dist/ not tracked in git"                       bash -c '! git ls-files dist/ | grep -q "."'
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
printf "Phase AY GM smoke: %d passed  %d failed\n" "$PASS" "$FAIL"
echo "==================================================="

if [[ "$FAIL" -gt 0 ]]; then
  echo "[ERROR] $FAIL check(s) failed — NOT golden master ready."
  exit 1
fi

echo "All Phase AY smoke checks passed. Golden Master is clean."
