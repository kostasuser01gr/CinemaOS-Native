#!/usr/bin/env bash
# Phase AB: Design Primitives smoke — validates shared primitive components,
# sidebar mode pill, testids, store slice, and security invariants.
# Usage: bash scripts/workflow-design-primitives-smoke.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm" >&2
  exit 1
fi

PASS=0
FAIL=0

ok()   { echo "  PASS  $1"; PASS=$((PASS+1)); }
fail() { echo "  FAIL  $1"; FAIL=$((FAIL+1)); }
chk()  { local name="$1"; shift; if eval "$@" >/dev/null 2>&1; then ok "$name"; else fail "$name"; fi; }

echo "=== Phase AB: Design Primitives Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "Primitives.tsx exists"                  "test -f src/components/ui/Primitives.tsx"
chk "phase-ab.spec.ts exists"                "test -f tests/e2e/phase-ab.spec.ts"
chk "smoke script exists"                    "test -f scripts/workflow-design-primitives-smoke.sh"

# ── Exports ───────────────────────────────────────────────────────────────────
chk "StatusPill exported"                    "grep -q 'export function StatusPill'   src/components/ui/Primitives.tsx"
chk "RouteTag exported"                      "grep -q 'export function RouteTag'     src/components/ui/Primitives.tsx"
chk "Stars exported"                         "grep -q 'export function Stars'        src/components/ui/Primitives.tsx"
chk "Thumb exported"                         "grep -q 'export function Thumb'        src/components/ui/Primitives.tsx"
chk "SceneTag exported"                      "grep -q 'export function SceneTag'     src/components/ui/Primitives.tsx"
chk "ProgressBar exported"                   "grep -q 'export function ProgressBar'  src/components/ui/Primitives.tsx"
chk "MiniKpi exported"                       "grep -q 'export function MiniKpi'      src/components/ui/Primitives.tsx"
chk "DesignPrimitivesShowcase exported"      "grep -q 'export function DesignPrimitivesShowcase' src/components/ui/Primitives.tsx"

# ── Testids ───────────────────────────────────────────────────────────────────
chk "primitive-status-pill testid present"   "grep -q 'primitive-status-pill'  src/components/ui/Primitives.tsx"
chk "primitive-route-tag testid present"     "grep -q 'primitive-route-tag'    src/components/ui/Primitives.tsx"
chk "primitive-stars testid present"         "grep -q 'primitive-stars'        src/components/ui/Primitives.tsx"
chk "primitive-thumb testid present"         "grep -q 'primitive-thumb'        src/components/ui/Primitives.tsx"
chk "primitive-scene-tag testid present"     "grep -q 'primitive-scene-tag'    src/components/ui/Primitives.tsx"
chk "primitive-progress-bar testid present"  "grep -q 'primitive-progress-bar' src/components/ui/Primitives.tsx"

# ── Mode pill ─────────────────────────────────────────────────────────────────
chk "cinema-mode-pill testid in App.tsx"     "grep -q 'cinema-mode-pill'       src/App.tsx"
chk "cinema-mode-manual testid"              "grep -q 'cinema-mode-manual'     src/App.tsx"
chk "cinema-mode-google-api testid"          "grep -q 'cinema-mode-google-api' src/App.tsx"
chk "cinema-mode-auto-pilot testid"          "grep -q 'cinema-mode-auto-pilot' src/App.tsx"
chk "mode pill uses setMode action"          "grep -q 'setMode'                src/App.tsx"
chk "sidefoot container rendered"            "grep -q 'sidefoot'               src/App.tsx"

# ── Store ─────────────────────────────────────────────────────────────────────
chk "mode type defined in store"             "grep -q 'Mode =' src/store/index.ts"
chk "setMode action in store"                "grep -q 'setMode' src/store/index.ts"
chk "manual_google in Mode type"             "grep -q 'manual_google' src/store/index.ts"
chk "google_api in Mode type"               "grep -q 'google_api' src/store/index.ts"
chk "autopilot in Mode type"                 "grep -q 'autopilot' src/store/index.ts"

# ── Showcase used in CommandCenter ────────────────────────────────────────────
chk "DesignPrimitivesShowcase used in CommandCenter" \
    "grep -q 'DesignPrimitivesShowcase' src/components/CommandCenter.tsx"
chk "design-primitives-showcase testid present" \
    "grep -q 'design-primitives-showcase' src/components/ui/Primitives.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "Primitives has no runQueue call"        "! grep -q 'runQueue\|queueVeo\|queueImages' src/components/ui/Primitives.tsx"
chk "mode pill has no auto-generation call"  "! grep -q 'queueVeo\|runQueue\|generateVideo\|startRender' src/App.tsx"
chk "no hardcoded API keys in Primitives"    "! grep -q 'AIzaSy\|sk-\|Bearer ' src/components/ui/Primitives.tsx"
chk "setMode does not call API in store"     "(grep -A2 'setMode:' src/store/index.ts | grep -q 'set({')"

# ── TypeScript ────────────────────────────────────────────────────────────────
chk "tsc --noEmit clean"                     "npx tsc --noEmit --project tsconfig.json"

echo ""
echo "=== Phase AB smoke: $PASS passed / $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above."
  exit 1
fi
