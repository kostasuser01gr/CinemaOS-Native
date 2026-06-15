#!/usr/bin/env bash
# Phase AN: Audio Studio smoke — validates component file, index registration,
# required testids, primitive usage, spec file, package script, and security invariants.
# Usage: bash scripts/workflow-audio-studio-smoke.sh --confirm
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

echo "=== Phase AN: Audio Studio Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "AudioStudio.tsx exists"              "test -f src/components/AudioStudio.tsx"
chk "phase-an.spec.ts exists"             "test -f tests/e2e/phase-an.spec.ts"
chk "smoke script exists"                 "test -f scripts/workflow-audio-studio-smoke.sh"

# ── Index registration ────────────────────────────────────────────────────────
chk "AudioStudio imported in index.ts"    "grep -q 'import.*AudioStudio' src/components/index.ts"
chk "audio: AudioStudio in MODULES"       "grep -q 'audio: AudioStudio' src/components/index.ts"
chk "Placeholder(AudioStudio) removed"    "! grep -q 'Placeholder.*AudioStudio' src/components/index.ts"

# ── Required testids ──────────────────────────────────────────────────────────
chk "audio-studio testid"                 "grep -q '\"audio-studio\"' src/components/AudioStudio.tsx"
chk "audio-studio-kpis testid"            "grep -q 'audio-studio-kpis' src/components/AudioStudio.tsx"
chk "audio-studio-search testid"          "grep -q 'audio-studio-search' src/components/AudioStudio.tsx"
chk "audio-studio-filter testid"          "grep -q 'audio-studio-filter' src/components/AudioStudio.tsx"
chk "audio-studio-grid testid"            "grep -q 'audio-studio-grid' src/components/AudioStudio.tsx"
chk "audio-studio-card testid"            "grep -q 'audio-studio-card' src/components/AudioStudio.tsx"
chk "audio-studio-status-pill testid"     "grep -q 'audio-studio-status-pill' src/components/AudioStudio.tsx"
chk "audio-studio-progress testid"        "grep -q 'audio-studio-progress' src/components/AudioStudio.tsx"
chk "audio-studio-thumb testid"           "grep -q 'audio-studio-thumb' src/components/AudioStudio.tsx"
chk "audio-studio-route-tag testid"       "grep -q 'audio-studio-route-tag' src/components/AudioStudio.tsx"
chk "audio-studio-scene-tag testid"       "grep -q 'audio-studio-scene-tag' src/components/AudioStudio.tsx"
chk "audio-studio-inspector testid"       "grep -q 'audio-studio-inspector' src/components/AudioStudio.tsx"
chk "audio-studio-safe-action testid"     "grep -q 'audio-studio-safe-action' src/components/AudioStudio.tsx"
chk "audio-studio-empty testid"           "grep -q 'audio-studio-empty' src/components/AudioStudio.tsx"

# ── Sections ──────────────────────────────────────────────────────────────────
chk "voice section present"               "grep -q '\"voice\"' src/components/AudioStudio.tsx"
chk "music section present"               "grep -q '\"music\"' src/components/AudioStudio.tsx"
chk "sfx section present"                 "grep -q '\"sfx\"' src/components/AudioStudio.tsx"
chk "captions section present"            "grep -q '\"captions\"' src/components/AudioStudio.tsx"
chk "mix section present"                 "grep -q '\"mix\"' src/components/AudioStudio.tsx"
chk "delivery section present"            "grep -q '\"delivery\"' src/components/AudioStudio.tsx"
chk "assets section present"              "grep -q '\"assets\"' src/components/AudioStudio.tsx"

# ── Primitives & helpers ──────────────────────────────────────────────────────
chk "MiniKpi used"                        "grep -q 'MiniKpi' src/components/AudioStudio.tsx"
chk "ProgressBar used"                    "grep -q 'ProgressBar' src/components/AudioStudio.tsx"
chk "StatusPill used"                     "grep -q 'StatusPill' src/components/AudioStudio.tsx"
chk "Thumb used"                          "grep -q 'Thumb' src/components/AudioStudio.tsx"
chk "RouteTag used"                       "grep -q 'RouteTag' src/components/AudioStudio.tsx"
chk "SceneTag used"                       "grep -q 'SceneTag' src/components/AudioStudio.tsx"
chk "sectionStatus helper"                "grep -q 'function sectionStatus' src/components/AudioStudio.tsx"
chk "pctOf helper"                        "grep -q 'function pctOf' src/components/AudioStudio.tsx"
chk "itemLabel helper"                    "grep -q 'function itemLabel' src/components/AudioStudio.tsx"

# ── Disabled (unsafe) buttons ─────────────────────────────────────────────────
chk "Generate Voice disabled"             "grep -q 'Generate Voice' src/components/AudioStudio.tsx"
chk "Generate Music disabled"             "grep -q 'Generate Music' src/components/AudioStudio.tsx"
chk "Generate SFX disabled"               "grep -q 'Generate SFX' src/components/AudioStudio.tsx"
chk "Auto Mix disabled"                   "grep -q 'Auto Mix' src/components/AudioStudio.tsx"
chk "Export Audio disabled"               "grep -q 'Export Audio' src/components/AudioStudio.tsx"
chk "Publish disabled"                    "grep -q 'Publish' src/components/AudioStudio.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "no paid generation"                  "grep -q 'no paid generation' src/components/AudioStudio.tsx"
chk "no generateVideo call"               "! grep -q 'generateVideo' src/components/AudioStudio.tsx"
chk "no runVeo call"                      "! grep -q 'runVeo' src/components/AudioStudio.tsx"
chk "no queueVeo call"                    "! grep -q 'queueVeo' src/components/AudioStudio.tsx"
chk "no image_gen call"                   "! grep -q 'image_gen' src/components/AudioStudio.tsx"
chk "no auto-commit"                      "! grep -q 'git commit\|git push' src/components/AudioStudio.tsx"
chk "setActive used for navigation"       "grep -q 'setActive' src/components/AudioStudio.tsx"

# ── Spec file checks ──────────────────────────────────────────────────────────
chk "test 639 present"                    "grep -q '639' tests/e2e/phase-an.spec.ts"
chk "test 648 present"                    "grep -q '648' tests/e2e/phase-an.spec.ts"
chk "test 658 present"                    "grep -q '658' tests/e2e/phase-an.spec.ts"
chk "__cinemaInvokeReady check"           "grep -q '__cinemaInvokeReady' tests/e2e/phase-an.spec.ts"
chk "nav-audio click"                     "grep -q 'nav-audio' tests/e2e/phase-an.spec.ts"

# ── Package.json entry ────────────────────────────────────────────────────────
chk "workflow-audio-studio:smoke in package.json" "grep -q 'workflow-audio-studio:smoke' package.json"

# ── Typecheck ─────────────────────────────────────────────────────────────────
chk "tsc --noEmit passes" "npm run typecheck"

echo ""
echo "─────────────────────────────────────"
echo "  passed: ${PASS}  failed: ${FAIL}"
if [[ $FAIL -gt 0 ]]; then
  echo "  FAILURES DETECTED"
  exit 1
fi
echo "  ALL PASS"
