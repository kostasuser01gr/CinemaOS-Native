#!/usr/bin/env bash
# workflow-release-candidate-smoke.sh — Phase AX: Release Candidate Lock smoke.
# Verifies release readiness: docs, security invariants, forbidden patterns,
# module registry integrity, and prior phase guard checks.
# Usage: bash scripts/workflow-release-candidate-smoke.sh --confirm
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

echo "=== Phase AX: Release Candidate Lock Smoke ==="

# ── Release documentation ─────────────────────────────────────────────────────
echo ""
echo "-- Release documentation --"
chk "docs/RELEASE_CANDIDATE.md exists"              test -f docs/RELEASE_CANDIDATE.md
chk "RELEASE_CANDIDATE.md mentions DO NOT PUSH"     grep -qi "do not push" docs/RELEASE_CANDIDATE.md
chk "RELEASE_CANDIDATE.md has security invariants"  grep -q "Security Invariants" docs/RELEASE_CANDIDATE.md
chk "RELEASE_CANDIDATE.md has validation matrix"    grep -q "Validation Command Matrix" docs/RELEASE_CANDIDATE.md
chk "RELEASE_CANDIDATE.md has release checklist"    grep -q "Local Release Checklist" docs/RELEASE_CANDIDATE.md
chk "RELEASE_CANDIDATE.md has rollback strategy"    grep -q "Rollback Checkpoint" docs/RELEASE_CANDIDATE.md

# ── Phase AX deliverables ─────────────────────────────────────────────────────
echo ""
echo "-- Phase AX deliverables --"
chk "tests/e2e/phase-ax.spec.ts exists"             test -f tests/e2e/phase-ax.spec.ts
chk "workflow-release-candidate-smoke.sh exists"     test -f scripts/workflow-release-candidate-smoke.sh
chk "workflow-release-candidate:smoke in package.json" grep -q 'workflow-release-candidate:smoke' package.json
chk "CHANGELOG.md has 0.49.0 entry"                 grep -q '0.49.0' CHANGELOG.md

# ── Module registry integrity ─────────────────────────────────────────────────
echo ""
echo "-- Module registry --"
chk "index.ts: lazyComp used (no static imports)"   grep -q 'lazyComp' src/components/index.ts
chk "index.ts: no Placeholder() for active modules" bash -c '! grep -qE "^\s*(command|library|script|scenes|shots|characters|locations|prompts|integration|queue|assets|review|timeline|captions|audio|visual|render|qa|process|submission|nodes|agents|health|audit|delivery|native|capability|gemini_prod|ai_drafts)\s*:.*Placeholder" src/components/index.ts'
chk "index.ts: 29 lazyComp( calls"                  bash -c 'grep -c "lazyComp(" src/components/index.ts | grep -q "^29$"'
chk "App.tsx: Suspense boundary present"             grep -q 'Suspense' src/App.tsx
chk "App.tsx: ModuleFallback present"                grep -q 'ModuleFallback' src/App.tsx

# ── Security: forbidden generation/upload/automation patterns ─────────────────
echo ""
echo "-- Security: forbidden generation patterns --"
chk "no generateVideo"                               bash -c '! grep -rq "generateVideo" src/components/'
chk "no runVeo"                                      bash -c '! grep -rq "runVeo" src/components/'
chk "no queueVeo"                                    bash -c '! grep -rq "queueVeo" src/components/'
chk "no image_gen call (generation fn)"              bash -c '! grep -rqE "image_gen\s*\(|run_image_gen|invokeImageGen" src/components/'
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
chk "no hardcoded sk- key prefix"                    bash -c '! grep -rq '"'"'"sk-'"'"' src/components/'
chk "no client_secret"                               bash -c '! grep -rq "client_secret" src/components/'
chk "no access_token literal"                        bash -c '! grep -rqE '"'"'["\x27]access_token["\x27]'"'"' src/components/'
chk "no refresh_token literal"                       bash -c '! grep -rqE '"'"'["\x27]refresh_token["\x27]'"'"' src/components/'

echo ""
echo "-- Security: forbidden external launch/gate bypass --"
chk "no openExternal in components"                  bash -c '! grep -rq "openExternal" src/components/'
chk "no shell.open in components"                    bash -c '! grep -rq "shell\.open" src/components/'
chk "no spawnEditor in components"                   bash -c '! grep -rq "spawnEditor" src/components/'
chk "no bypassGate in components"                    bash -c '! grep -rq "bypassGate" src/components/'
chk "no forceCapability in components"               bash -c '! grep -rq "forceCapability" src/components/'
chk "no skipGate in components"                      bash -c '! grep -rq "skipGate" src/components/'

# ── Transient QA reports not committed ────────────────────────────────────────
echo ""
echo "-- Transient report hygiene --"
chk "no qa-report JSON tracked in git"               bash -c '! git ls-files reports/qa/ | grep -q "qa-report-.*\.json"'

# ── Prior phase guards ────────────────────────────────────────────────────────
echo ""
echo "-- Prior phase guards --"
chk "phase-av.spec.ts present"                       test -f tests/e2e/phase-av.spec.ts
chk "phase-aw.spec.ts present"                       test -f tests/e2e/phase-aw.spec.ts
chk "workflow-final-completion-smoke.sh present"     test -f scripts/workflow-final-completion-smoke.sh
chk "workflow-lazy-modules-smoke.sh present"         test -f scripts/workflow-lazy-modules-smoke.sh
chk "workflow-sonar-sweep-smoke.sh present"          test -f scripts/workflow-sonar-sweep-smoke.sh
chk "CommandCenter: cc-pipeline testid"              grep -q 'data-testid="cc-pipeline"' src/components/CommandCenter.tsx
chk "AgentPanel: confBarColor helper (Phase AU)"     grep -q 'function confBarColor' src/components/AgentPanel.tsx
chk "NativeWorkspaceShell: globalThis not window"    bash -c '! grep -q "window.addEventListener" src/components/NativeWorkspaceShell.tsx'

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
printf "Phase AX RC smoke: %d passed  %d failed\n" "$PASS" "$FAIL"
echo "==================================================="

if [[ "$FAIL" -gt 0 ]]; then
  echo "[ERROR] $FAIL check(s) failed — NOT ready for local RC tag."
  exit 1
fi

echo "All Phase AX smoke checks passed. Local RC is clean."
