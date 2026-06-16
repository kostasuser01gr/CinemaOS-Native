#!/usr/bin/env bash
# workflow-sonar-sweep-smoke.sh — Phase AU: SonarLint compliance sweep verification.
# Checks that all window.→globalThis. and array-index-key violations are resolved.
# Usage: bash scripts/workflow-sonar-sweep-smoke.sh --confirm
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

echo "=== Phase AU: SonarLint Compliance Sweep Smoke ==="

# ── File existence ────────────────────────────────────────────────────────────
echo ""
echo "-- File existence --"
chk "CommandChat.tsx exists"           test -f src/components/CommandChat.tsx
chk "NativeWorkspaceShell.tsx exists"  test -f src/components/NativeWorkspaceShell.tsx
chk "actions.ts exists"                test -f src/store/actions.ts
chk "AgentPanel.tsx exists"            test -f src/components/AgentPanel.tsx
chk "AuditPanel.tsx exists"            test -f src/components/AuditPanel.tsx
chk "GeminiProductionPanel.tsx exists" test -f src/components/GeminiProductionPanel.tsx
chk "AIDraftsPanel.tsx exists"         test -f src/components/AIDraftsPanel.tsx
chk "SelfHealPanel.tsx exists"         test -f src/components/SelfHealPanel.tsx
chk "phase-au.spec.ts exists"          test -f tests/e2e/phase-au.spec.ts

# ── S7764: globalThis instead of window ──────────────────────────────────────
echo ""
echo "-- S7764: window.→globalThis. fixes --"
chk "CommandChat: globalThis.setTimeout"                  grep -q "globalThis\.setTimeout" src/components/CommandChat.tsx
chk "CommandChat: no window.setTimeout"                   bash -c '! grep -q "window\.setTimeout" src/components/CommandChat.tsx'
chk "actions.ts: globalThis.setTimeout (renderFinal)"     bash -c 'grep -c "globalThis\.setTimeout" src/store/actions.ts | grep -q "^2"'
chk "actions.ts: no window.setTimeout"                    bash -c '! grep -q "window\.setTimeout" src/store/actions.ts'
chk "NativeWorkspaceShell: globalThis.addEventListener"   grep -q "globalThis\.addEventListener" src/components/NativeWorkspaceShell.tsx
chk "NativeWorkspaceShell: globalThis.removeEventListener" grep -q "globalThis\.removeEventListener" src/components/NativeWorkspaceShell.tsx
chk "NativeWorkspaceShell: no window.addEventListener"    bash -c '! grep -q "window\.addEventListener" src/components/NativeWorkspaceShell.tsx'
chk "NativeWorkspaceShell: no window.removeEventListener" bash -c '! grep -q "window\.removeEventListener" src/components/NativeWorkspaceShell.tsx'

# ── S6479: no bare array index keys ──────────────────────────────────────────
echo ""
echo "-- S6479: content-based React keys --"
chk "AuditPanel: no bare key={i} in map"             bash -c '! grep -n "key={i}" src/components/AuditPanel.tsx | grep -q "map"'
chk "AgentPanel: no bare key={i} in map"             bash -c '! grep -n "key={i}" src/components/AgentPanel.tsx | grep -q "map"'
chk "GeminiProductionPanel: no bare key={i} in map"  bash -c '! grep -n "key={i}" src/components/GeminiProductionPanel.tsx | grep -q "map"'
chk "AIDraftsPanel: errors use key={e}"              grep -q 'key={e}' src/components/AIDraftsPanel.tsx
chk "AIDraftsPanel: blockers use area:message key"   grep -q 'key={`\${c\.area}' src/components/AIDraftsPanel.tsx
chk "AIDraftsPanel: preview blockers use key={b}"    grep -q 'key={b}' src/components/AIDraftsPanel.tsx
chk "AIDraftsPanel: diff rows use path key"          grep -q 'key={`\${i}-\${row\.path}' src/components/AIDraftsPanel.tsx
chk "AIDraftsPanel: op key uses target_table"        grep -q 'key={`\${i}-\${op\.target_table}' src/components/AIDraftsPanel.tsx
chk "AIDraftsPanel: merge blockers use b.message key" grep -q 'key={b\.message}' src/components/AIDraftsPanel.tsx
chk "AIDraftsPanel: next actions use key={a}"        grep -q 'key={a}' src/components/AIDraftsPanel.tsx
chk "SelfHealPanel: diagnose issues use kind-i key"  grep -q 'key={`\${iss\.kind}-\${i}' src/components/SelfHealPanel.tsx
chk "SelfHealPanel: heal repairs use kind-i key"     grep -q 'key={`\${rep\.kind}-\${i}' src/components/SelfHealPanel.tsx
chk "NativeWorkspaceShell: palette uses c.label key" grep -q 'key={c\.label}' src/components/NativeWorkspaceShell.tsx

# ── S3358: extracted nested ternaries ────────────────────────────────────────
echo ""
echo "-- S3358: extracted nested ternaries --"
chk "AgentPanel: confBarColor helper exists"    grep -q "function confBarColor" src/components/AgentPanel.tsx
chk "AgentPanel: background uses confBarColor"  grep -q "background: confBarColor(conf)" src/components/AgentPanel.tsx
chk "AIDraftsPanel: opBorderColor helper exists" grep -q "function opBorderColor" src/components/AIDraftsPanel.tsx
chk "AIDraftsPanel: borderLeft uses opBorderColor" grep -q "opBorderColor(op\.operation_type)" src/components/AIDraftsPanel.tsx

# ── S6759: Readonly props ─────────────────────────────────────────────────────
echo ""
echo "-- S6759: Readonly props --"
chk "AgentPanel: AgentCard props wrapped in Readonly" grep -q "Readonly<{" src/components/AgentPanel.tsx

# ── Preserved testids (no regression) ────────────────────────────────────────
echo ""
echo "-- Testid regression check --"
chk "diagnose-issue testid preserved"    grep -q 'data-testid={`diagnose-issue-' src/components/SelfHealPanel.tsx
chk "heal-repair testid preserved"       grep -q 'data-testid={`heal-repair-' src/components/SelfHealPanel.tsx
chk "proposed-action testid preserved"   grep -q 'data-testid={`proposed-action-' src/components/AgentPanel.tsx
chk "palette-cmd testid preserved"       grep -q 'data-testid={`palette-cmd-' src/components/NativeWorkspaceShell.tsx
chk "diff-row testid preserved"          grep -q 'data-testid={`diff-row-' src/components/AIDraftsPanel.tsx
chk "commit-op testid preserved"         grep -q 'data-testid={`commit-op-' src/components/AIDraftsPanel.tsx
chk "validation-errors testid preserved" grep -q 'data-testid="validation-errors"' src/components/GeminiProductionPanel.tsx

# ── Security invariants ───────────────────────────────────────────────────────
echo ""
echo "-- Security invariants --"
chk "no generateVideo in changed files"  bash -c '! grep -rq "generateVideo" src/components/CommandChat.tsx src/components/NativeWorkspaceShell.tsx src/store/actions.ts src/components/AgentPanel.tsx src/components/AuditPanel.tsx src/components/GeminiProductionPanel.tsx src/components/AIDraftsPanel.tsx src/components/SelfHealPanel.tsx'
chk "no autoCommit in changed files"     bash -c '! grep -rq "autoCommit" src/components/CommandChat.tsx src/store/actions.ts src/components/AgentPanel.tsx src/components/AIDraftsPanel.tsx'
chk "no git push in changed files"       bash -c '! grep -rq "git push" src/components/CommandChat.tsx src/store/actions.ts src/components/AgentPanel.tsx src/components/AIDraftsPanel.tsx'
chk "no access_token hardcoded"          bash -c '! grep -rq "access_token" src/components/CommandChat.tsx src/store/actions.ts'
chk "no AIzaSy hardcoded"               bash -c '! grep -rq "AIzaSy" src/components/CommandChat.tsx src/store/actions.ts'

# ── Typecheck ─────────────────────────────────────────────────────────────────
echo ""
echo "-- TypeScript --"
chk "tsc --noEmit" npx tsc --noEmit

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "==================================================="
printf "Phase AU smoke: %d passed  %d failed\n" "$PASS" "$FAIL"
echo "==================================================="

if [[ "$FAIL" -gt 0 ]]; then
  echo "[ERROR] $FAIL check(s) failed."
  exit 1
fi

echo "All Phase AU smoke checks passed."
