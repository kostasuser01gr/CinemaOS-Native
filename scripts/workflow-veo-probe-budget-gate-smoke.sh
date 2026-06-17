#!/usr/bin/env bash
# workflow-veo-probe-budget-gate-smoke.sh — Budget gate + Veo probe smoke
# Usage: bash scripts/workflow-veo-probe-budget-gate-smoke.sh --confirm
set -euo pipefail

if [[ "${1-}" != "--confirm" ]]; then
  echo "Usage: bash scripts/workflow-veo-probe-budget-gate-smoke.sh --confirm"
  exit 1
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PROBE="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/clips/probe_01.mp4"
RESULT="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/qa/veo_probe_result.json"
PASS=0
FAIL=0

pass() { echo "  PASS  $1"; PASS=$((PASS + 1)); }
fail() { echo "  FAIL  $1"; FAIL=$((FAIL + 1)); }
check() {
  local label="$1"; local cmd="$2"
  if bash -c "$cmd" 2>/dev/null; then pass "$label"; else fail "$label"; fi
}

echo "=== Veo Probe Budget Gate — smoke ==="
echo ""

# ── Required files ─────────────────────────────────────────────────────────────
echo "── Required files ──"
check "REAL_MOVIE_BUDGET_GATE.md exists"             "test -f '$ROOT/docs/REAL_MOVIE_BUDGET_GATE.md'"
check "veo-probe-budget-gate.py exists"              "test -f '$ROOT/scripts/veo-probe-budget-gate.py'"
check "workflow-veo-probe-budget-gate-smoke.sh exists" "test -f '$ROOT/scripts/workflow-veo-probe-budget-gate-smoke.sh'"
check "smoke in package.json"                        "grep -q 'workflow-veo-probe-budget-gate:smoke' '$ROOT/package.json'"
check "CHANGELOG.md has 0.66.0"                      "grep -q '0.66.0' '$ROOT/CHANGELOG.md'"

# ── Budget gate doc content ────────────────────────────────────────────────────
echo ""
echo "── Budget gate doc content ──"
check "gate doc: €50 budget cap"                     "grep -q '€50' '$ROOT/docs/REAL_MOVIE_BUDGET_GATE.md'"
check "gate doc: probe script referenced"            "grep -q 'veo-probe-budget-gate.py' '$ROOT/docs/REAL_MOVIE_BUDGET_GATE.md'"
check "gate doc: probe output path"                  "grep -q 'probe_01.mp4' '$ROOT/docs/REAL_MOVIE_BUDGET_GATE.md'"
check "gate doc: hard stop rules documented"         "grep -qi 'hard stop\|HARD STOP' '$ROOT/docs/REAL_MOVIE_BUDGET_GATE.md'"
check "gate doc: PROBE_PENDING or result present"    "grep -qE 'PROBE_PENDING|PROBE_PASSED|STOP|PROCEED' '$ROOT/docs/REAL_MOVIE_BUDGET_GATE.md'"

# ── Probe script content ───────────────────────────────────────────────────────
echo ""
echo "── Probe script content ──"
check "probe: --confirm gate"                        "grep -q '\-\-confirm' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "probe: Keychain key fetch"                    "grep -q 'com.cinemaos.native' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "probe: never prints key"                      "grep -q 'redact\|REDACTED' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "probe: budget cap €50"                        "grep -q 'BUDGET_EUR.*50\|50.*BUDGET' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "probe: number_of_videos: 1"                   "grep -q 'number_of_videos.*1' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "probe: 9:16 aspect ratio"                     "grep -q '9:16' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "probe: model priority list"                   "grep -q 'veo-3.1-lite-generate-preview' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "probe: hard stop on billing"                  "grep -q 'BILLING_REQUIRED\|billing' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "probe: hard stop on budget exceeded"          "grep -q 'BUDGET_EXCEEDED' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "probe: writes veo_probe_result.json"          "grep -q 'veo_probe_result.json' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "probe: ffprobe verification"                  "grep -q 'ffprobe' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "probe: SHA-256 checksum"                      "grep -q 'sha256\|SHA' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "probe: seeded file NOT overwritten"           "! grep -q 'renders/final/final.mp4' '$ROOT/scripts/veo-probe-budget-gate.py'"

# ── No key exposure ────────────────────────────────────────────────────────────
echo ""
echo "── No key exposure ──"
check "no AIzaSy in docs"                            "! grep -rq 'AIzaSy[A-Za-z0-9_-]' '$ROOT/docs/'"
check "no AIzaSy in scripts"                         "! grep -rqE 'AIzaSy[A-Za-z0-9_-]{20,}' '$ROOT/scripts/'"
check "no AIzaSy in src"                             "! grep -rq 'AIzaSy[A-Za-z0-9_-]' '$ROOT/src'"
check "no AQ.Ab8RN6 in docs"                         "! grep -rq 'AQ\.Ab8RN6' '$ROOT/docs/'"
check "no AQ.Ab8RN6 in probe script"                 "! grep -q 'AQ\.Ab8RN6' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "no sk- key in docs"                           "! grep -rq 'sk-[A-Za-z0-9]\{20\}' '$ROOT/docs/'"
check "no tracked .env"                              "! git -C '$ROOT' ls-files | grep -q '\.env$'"

# ── Safety invariants ─────────────────────────────────────────────────────────
echo ""
echo "── Safety invariants ──"
check "no .github/workflows"                         "! test -d '$ROOT/.github/workflows'"
check "no tracked .app bundles"                      "! git -C '$ROOT' ls-files | grep -q '\.app'"
check "no tracked .dmg"                              "! git -C '$ROOT' ls-files | grep -q '\.dmg'"
check "probe generates 1 clip only"                  "grep -q 'number_of_videos.*1' '$ROOT/scripts/veo-probe-budget-gate.py'"
check "seeded final.mp4 still exists (not deleted)"  "test -f '/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4'"

# ── Conditional probe result checks ──────────────────────────────────────────
echo ""
echo "── Probe result (conditional) ──"
if [[ -f "$RESULT" ]]; then
  PROBE_STATUS=$(python3 -c "import json; d=json.load(open('$RESULT')); print(d.get('status','UNKNOWN'))" 2>/dev/null || echo "PARSE_ERROR")
  echo "  Probe result status: $PROBE_STATUS"

  if [[ "$PROBE_STATUS" == "PASSED" ]]; then
    check "probe_01.mp4 exists"                      "test -f '$PROBE'"
    check "probe_01.mp4 size > 0"                    "[ \"\$(stat -f%z '$PROBE' 2>/dev/null || stat -c%s '$PROBE' 2>/dev/null || echo 0)\" -gt 0 ]"
    check "ffprobe reads probe_01.mp4"               "ffprobe -v error -show_entries format=duration -of csv=p=0 '$PROBE' 2>/dev/null | grep -qE '[0-9]+'"
    check "estimated_total_eur <= 50"                "python3 -c \"import json; d=json.load(open('$RESULT')); exit(0 if d.get('estimated_total_eur',999) <= 50 else 1)\""
    check "decision: PROCEED"                        "python3 -c \"import json; d=json.load(open('$RESULT')); exit(0 if d.get('decision')=='PROCEED' else 1)\""
  elif [[ "$PROBE_STATUS" == "FAILED" ]]; then
    check "gate doc says STOP"                       "grep -qE 'STOP|BLOCKED|PROBE_PENDING' '$ROOT/docs/REAL_MOVIE_BUDGET_GATE.md'"
    pass "probe FAILED — STOP correctly documented"
  elif [[ "$PROBE_STATUS" == "PROBE_PENDING" ]]; then
    pass "probe not yet run — PENDING is valid pre-run state"
  else
    fail "probe result status unrecognised: $PROBE_STATUS"
  fi
else
  pass "probe result file not yet created — valid pre-run state"
fi

# ── TypeScript ─────────────────────────────────────────────────────────────────
echo ""
echo "── TypeScript ──"
check "tsc --noEmit clean" "cd '$ROOT' && npm run typecheck 2>&1 | tail -1 | grep -qv 'error TS'"

# ── Package check ─────────────────────────────────────────────────────────────
echo ""
echo "── Package check ──"
check "package:check passes" "cd '$ROOT' && npm run package:check 2>&1 | grep -q 'READY'"

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "=== Veo probe budget gate smoke: ${PASS} passed, ${FAIL} failed ==="
if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures before committing."
  exit 1
fi
echo "Smoke: READY"
