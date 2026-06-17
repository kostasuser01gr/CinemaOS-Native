#!/usr/bin/env bash
# workflow-command-chat-smoke.sh — Phase BC: CommandChat Deep Coverage smoke.
# Verifies CommandChat testids, input/button state, no auto-submit, and
# that all security invariants are satisfied.
# Usage: bash scripts/workflow-command-chat-smoke.sh --confirm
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

echo "=== Phase BC: CommandChat Deep Coverage Smoke ==="

# ── Phase BC deliverables ─────────────────────────────────────────────────────
echo ""
echo "-- Phase BC deliverables --"
chk "tests/e2e/phase-bc.spec.ts exists"               test -f tests/e2e/phase-bc.spec.ts
chk "workflow-command-chat-smoke.sh exists"            test -f scripts/workflow-command-chat-smoke.sh
chk "workflow-command-chat:smoke in package.json"     grep -q 'workflow-command-chat:smoke' package.json
chk "CHANGELOG.md has 0.54.0 entry"                   grep -q '0.54.0' CHANGELOG.md

# ── CommandChat implementation checks ─────────────────────────────────────────
echo ""
echo "-- CommandChat implementation --"
chk "CommandChat.tsx exists"                           test -f src/components/CommandChat.tsx
chk "CommandChat: command-input testid"               grep -q 'command-input' src/components/CommandChat.tsx
chk "CommandChat: run-command testid"                 grep -q 'run-command' src/components/CommandChat.tsx
chk "CommandChat: run-command disabled when empty"    grep -q 'disabled={!input.trim' src/components/CommandChat.tsx
chk "CommandChat: command-confirmation testid"        grep -q 'command-confirmation' src/components/CommandChat.tsx
chk "CommandChat: confirm-command testid"             grep -q 'confirm-command' src/components/CommandChat.tsx
chk "CommandChat: placeholder text present"           grep -q 'placeholder' src/components/CommandChat.tsx

# ── App.tsx: chat integration ─────────────────────────────────────────────────
echo ""
echo "-- App.tsx chat integration --"
chk "App.tsx: topbar-chat-btn testid"                 grep -q 'topbar-chat-btn' src/App.tsx
chk "App.tsx: chatOpen conditional ChatDock"          grep -q 'chatOpen' src/App.tsx
chk "App.tsx: toggleChat in Topbar"                   grep -q 'toggleChat' src/App.tsx

# ── Store: chatOpen default ───────────────────────────────────────────────────
echo ""
echo "-- Store --"
chk "store: chatOpen field defined"                   grep -q 'chatOpen' src/store/index.ts
chk "store: toggleChat defined"                       grep -q 'toggleChat' src/store/index.ts

# ── Security: no auto-submission patterns ─────────────────────────────────────
echo ""
echo "-- Security: no auto-submission patterns --"
chk "no autoSubmit in CommandChat"                    bash -c '! grep -q "autoSubmit\|auto_submit\|autoRun" src/components/CommandChat.tsx'
chk "no setInterval auto-run in CommandChat"          bash -c '! grep -q "setInterval" src/components/CommandChat.tsx'
chk "no auto-submit setTimeout in CommandChat"        bash -c '! grep -qE "setTimeout.*submit|setTimeout.*execute|setTimeout.*run\b" src/components/CommandChat.tsx'

# ── Security: forbidden patterns ──────────────────────────────────────────────
echo ""
echo "-- Security: forbidden patterns --"
chk "no generateVideo"                                bash -c '! grep -rq "generateVideo" src/components/'
chk "no runVeo"                                       bash -c '! grep -rq "runVeo" src/components/'
chk "no autoCommit"                                   bash -c '! grep -rq "autoCommit" src/components/'
chk "no autoUpload"                                   bash -c '! grep -rq "autoUpload" src/components/'
chk "no git push in components"                       bash -c '! grep -rq "git push" src/components/'
chk "no AIzaSy hardcoded"                             bash -c '! grep -rq "AIzaSy" src/components/'
chk "no bypassGate"                                   bash -c '! grep -rq "bypassGate" src/components/'
chk "no access_token literal"                         bash -c '! grep -rqE "\"access_token\"|'"'"'access_token'"'"'" src/components/'

# ── Prior phase deliverables ──────────────────────────────────────────────────
echo ""
echo "-- Prior phase deliverables --"
chk "phase-bb.spec.ts present"                        test -f tests/e2e/phase-bb.spec.ts
chk "phase-ba.spec.ts present"                        test -f tests/e2e/phase-ba.spec.ts
chk "ModuleErrorBoundary.tsx present"                 test -f src/components/ModuleErrorBoundary.tsx
chk "workflow-topbar-mode-smoke.sh present"           test -f scripts/workflow-topbar-mode-smoke.sh
chk "workflow-error-boundary-smoke.sh present"        test -f scripts/workflow-error-boundary-smoke.sh

# ── Artifact hygiene ──────────────────────────────────────────────────────────
echo ""
echo "-- Artifact hygiene --"
chk "no qa-report JSON tracked in git"                bash -c '! git ls-files reports/qa/ | grep -q "qa-report-.*\.json"'

# ── TypeScript ────────────────────────────────────────────────────────────────
echo ""
echo "-- TypeScript --"
chk "tsc --noEmit clean"                              npx tsc --noEmit

# ── Package check ─────────────────────────────────────────────────────────────
echo ""
echo "-- package:check --"
chk "npm run package:check passes"                    npm run package:check

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "==================================================="
printf "Phase BC command-chat smoke: %d passed  %d failed\n" "$PASS" "$FAIL"
echo "==================================================="

if [[ "$FAIL" -gt 0 ]]; then
  echo "[ERROR] $FAIL check(s) failed — CommandChat integrity not confirmed."
  exit 1
fi

echo "All Phase BC smoke checks passed. CommandChat gate is clean."
