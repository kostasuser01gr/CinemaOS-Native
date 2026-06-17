#!/usr/bin/env bash
# workflow-real-movie-generation-smoke.sh — Phase BM smoke: Real Movie Generation (BLOCKED)
# Usage: bash scripts/workflow-real-movie-generation-smoke.sh --confirm
set -euo pipefail

if [[ "${1-}" != "--confirm" ]]; then
  echo "Usage: bash scripts/workflow-real-movie-generation-smoke.sh --confirm"
  exit 1
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PASS=0
FAIL=0

pass() { echo "  PASS  $1"; PASS=$((PASS + 1)); }
fail() { echo "  FAIL  $1"; FAIL=$((FAIL + 1)); }
check() {
  local label="$1"; local cmd="$2"
  if bash -c "$cmd" 2>/dev/null; then pass "$label"; else fail "$label"; fi
}

echo "=== Phase BM: Real Movie Generation (BLOCKED) — smoke ==="
echo ""

# ── Phase BM docs ─────────────────────────────────────────────────────────────
echo "── Phase BM docs ──"
check "REAL_CREATIVE_BRIEF.md exists"              "test -f '$ROOT/docs/REAL_CREATIVE_BRIEF.md'"
check "REAL_MOVIE_BLOCKERS.md exists"              "test -f '$ROOT/docs/REAL_MOVIE_BLOCKERS.md'"
check "GEMINI_VEO_CAPABILITY_AUDIT.md exists"      "test -f '$ROOT/docs/GEMINI_VEO_CAPABILITY_AUDIT.md'"
check "REAL_MOVIE_DELIVERY_MANIFEST.md exists"     "test -f '$ROOT/docs/REAL_MOVIE_DELIVERY_MANIFEST.md'"
check "REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md exists" "test -f '$ROOT/docs/REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md'"

# ── BLOCKED status confirmed in docs ─────────────────────────────────────────
echo ""
echo "── BLOCKED status in docs ──"
check "blockers: BLOCKED status"                   "grep -q 'BLOCKED' '$ROOT/docs/REAL_MOVIE_BLOCKERS.md'"
check "blockers: No Gemini key described"          "grep -q 'gemini-api-key' '$ROOT/docs/REAL_MOVIE_BLOCKERS.md'"
check "blockers: Vertex AI mentioned"              "grep -qi 'vertex' '$ROOT/docs/REAL_MOVIE_BLOCKERS.md'"
check "blockers: com.cinemaos.native service"      "grep -q 'com.cinemaos.native' '$ROOT/docs/REAL_MOVIE_BLOCKERS.md'"
check "capability audit: BLOCKED status"           "grep -q 'BLOCKED' '$ROOT/docs/GEMINI_VEO_CAPABILITY_AUDIT.md'"
check "capability audit: key not found evidence"   "grep -q 'SecKeychainSearchCopyNext\|could not be found' '$ROOT/docs/GEMINI_VEO_CAPABILITY_AUDIT.md'"
check "capability audit: Vertex AI requirement"    "grep -qi 'vertex' '$ROOT/docs/GEMINI_VEO_CAPABILITY_AUDIT.md'"
check "manifest: BLOCKED status"                   "grep -q 'BLOCKED' '$ROOT/docs/REAL_MOVIE_DELIVERY_MANIFEST.md'"
check "manifest: placeholder acknowledged"         "grep -qi 'placeholder\|seeded\|seed' '$ROOT/docs/REAL_MOVIE_DELIVERY_MANIFEST.md'"
check "manifest: not AI-generated acknowledged"    "grep -qi 'NOT.*AI\|AI.*NONE\|no.*AI' '$ROOT/docs/REAL_MOVIE_DELIVERY_MANIFEST.md'"
check "handoff: BLOCKED honest status"             "grep -q 'BLOCKED\|not been produced\|not produced' '$ROOT/docs/REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md'"
check "handoff: Keychain resolution steps"         "grep -q 'security add-generic-password' '$ROOT/docs/REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md'"

# ── Real creative brief content ───────────────────────────────────────────────
echo ""
echo "── Real creative brief content ──"
check "brief: logline present"                     "grep -q 'rideshare\|duffel' '$ROOT/docs/REAL_CREATIVE_BRIEF.md'"
check "brief: 9:16 format"                         "grep -q '9:16' '$ROOT/docs/REAL_CREATIVE_BRIEF.md'"
check "brief: no HeyGen constraint"                "grep -qi 'heygen' '$ROOT/docs/REAL_CREATIVE_BRIEF.md'"
check "brief: watermark constraint"                "grep -qi 'watermark' '$ROOT/docs/REAL_CREATIVE_BRIEF.md'"
check "brief: Mara character"                      "grep -q 'Mara' '$ROOT/docs/REAL_CREATIVE_BRIEF.md'"
check "brief: Dorne character"                     "grep -q 'Dorne' '$ROOT/docs/REAL_CREATIVE_BRIEF.md'"
check "brief: Veo generation required"             "grep -qi 'veo' '$ROOT/docs/REAL_CREATIVE_BRIEF.md'"

# ── Prior phase docs still present ────────────────────────────────────────────
echo ""
echo "── Prior phase docs ──"
check "FINAL_MOVIE_DELIVERY_MANIFEST.md present"   "test -f '$ROOT/docs/FINAL_MOVIE_DELIVERY_MANIFEST.md'"
check "REQUEST_SOURCE_AUDIT.md present"            "test -f '$ROOT/docs/REQUEST_SOURCE_AUDIT.md'"
check "CREATIVE_DELIVERY_BRIEF.md present"         "test -f '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"
check "DELIVERY_HANDOFF_FOR_REVIEWER.md present"   "test -f '$ROOT/docs/DELIVERY_HANDOFF_FOR_REVIEWER.md'"

# ── E2E and smoke registration ─────────────────────────────────────────────────
echo ""
echo "── E2E and smoke ──"
check "phase-real-movie-generation.spec.ts exists" "test -f '$ROOT/tests/e2e/phase-real-movie-generation.spec.ts'"
check "workflow-real-movie-generation-smoke.sh exists" "test -f '$ROOT/scripts/workflow-real-movie-generation-smoke.sh'"
check "smoke in package.json"                      "grep -q 'workflow-real-movie-generation:smoke' '$ROOT/package.json'"
check "CHANGELOG.md has 0.64.0 entry"              "grep -q '0.64.0' '$ROOT/CHANGELOG.md'"

# ── No key exposure ───────────────────────────────────────────────────────────
echo ""
echo "── No key exposure in docs ──"
check "no AIzaSy in docs"                          "! grep -rq 'AIzaSy[A-Za-z0-9_-]' '$ROOT/docs/'"
check "no sk- key in docs"                         "! grep -rq 'sk-[A-Za-z0-9]\{20\}' '$ROOT/docs/'"
check "no raw token in scripts"                    "! grep -rq 'AIzaSy[A-Za-z0-9_-]' '$ROOT/scripts/'"

# ── Capability gate integrity ─────────────────────────────────────────────────
echo ""
echo "── Capability gate integrity ──"
check "capabilities.ts exists"                     "test -f '$ROOT/src/lib/capabilities.ts'"
check "capabilities.ts: veo_video_available gate"  "grep -q 'veo_video_available' '$ROOT/src/lib/capabilities.ts'"
check "live-capabilities.sh exists"                "test -f '$ROOT/scripts/live-capabilities.sh'"
check "live-capabilities.sh: com.cinemaos.native"  "grep -q 'com.cinemaos.native' '$ROOT/scripts/live-capabilities.sh'"
check "gen.rs: gen_queue_veo exists"               "grep -q 'gen_queue_veo' '$ROOT/src-tauri/src/commands/gen.rs'"

# ── Safety invariants ─────────────────────────────────────────────────────────
echo ""
echo "── Safety invariants ──"
check "no .github/workflows directory"             "! test -d '$ROOT/.github/workflows'"
check "no generateVideo in src"                    "! grep -rq 'generateVideo' '$ROOT/src'"
check "no autoCommit in src"                       "! grep -rq 'autoCommit' '$ROOT/src'"
check "no AIzaSy hardcoded in src"                 "! grep -rq 'AIzaSy[A-Za-z0-9_-]' '$ROOT/src'"
check "no forceCapability in src"                  "! grep -rq 'forceCapability' '$ROOT/src'"
check "no bypassGate in src"                       "! grep -rq 'bypassGate' '$ROOT/src'"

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
echo "=== Phase BM smoke: ${PASS} passed, ${FAIL} failed ==="
if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures before committing phase-bm."
  exit 1
fi
echo "Phase BM smoke: READY"
echo ""
echo "NOTE: Movie generation remains BLOCKED — see docs/REAL_MOVIE_BLOCKERS.md"
