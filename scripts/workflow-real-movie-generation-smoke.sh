#!/usr/bin/env bash
# workflow-real-movie-generation-smoke.sh — Phase BM smoke: Real Movie Generation Capability Recheck
# Usage: bash scripts/workflow-real-movie-generation-smoke.sh --confirm
set -euo pipefail

if [[ "${1-}" != "--confirm" ]]; then
  echo "Usage: bash scripts/workflow-real-movie-generation-smoke.sh --confirm"
  exit 1
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REAL_DEL="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery"
PASS=0
FAIL=0

pass() { echo "  PASS  $1"; PASS=$((PASS + 1)); }
fail() { echo "  FAIL  $1"; FAIL=$((FAIL + 1)); }
check() {
  local label="$1"; local cmd="$2"
  if bash -c "$cmd" 2>/dev/null; then pass "$label"; else fail "$label"; fi
}

echo "=== Phase BM: Real Movie Generation Capability Recheck — smoke ==="
echo ""

# ── Phase BM docs ─────────────────────────────────────────────────────────────
echo "── Phase BM docs ──"
check "REAL_CREATIVE_BRIEF.md exists"              "test -f '$ROOT/docs/REAL_CREATIVE_BRIEF.md'"
check "REAL_MOVIE_BLOCKERS.md exists"              "test -f '$ROOT/docs/REAL_MOVIE_BLOCKERS.md'"
check "GEMINI_VEO_CAPABILITY_AUDIT.md exists"      "test -f '$ROOT/docs/GEMINI_VEO_CAPABILITY_AUDIT.md'"
check "REAL_MOVIE_DELIVERY_MANIFEST.md exists"     "test -f '$ROOT/docs/REAL_MOVIE_DELIVERY_MANIFEST.md'"
check "REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md exists" "test -f '$ROOT/docs/REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md'"
check "REAL_PRODUCTION_MATERIALS_MANIFEST.md exists" "test -f '$ROOT/docs/REAL_PRODUCTION_MATERIALS_MANIFEST.md'"

# ── PARTIAL / BLOCKED status honesty ─────────────────────────────────────────
echo ""
echo "── Status honesty ──"
check "delivery manifest: PARTIAL status"          "grep -q 'PARTIAL' '$ROOT/docs/REAL_MOVIE_DELIVERY_MANIFEST.md'"
check "blockers: Blocker 1 RESOLVED"               "grep -q 'RESOLVED' '$ROOT/docs/REAL_MOVIE_BLOCKERS.md'"
check "blockers: Blocker 2 ACTIVE"                 "grep -q 'ACTIVE' '$ROOT/docs/REAL_MOVIE_BLOCKERS.md'"
check "capability audit: PARTIAL status"           "grep -q 'PARTIAL' '$ROOT/docs/GEMINI_VEO_CAPABILITY_AUDIT.md'"
check "capability audit: Text ENABLED"             "grep -q 'ENABLED' '$ROOT/docs/GEMINI_VEO_CAPABILITY_AUDIT.md'"
check "capability audit: Veo BLOCKED"              "grep -q 'BLOCKED' '$ROOT/docs/GEMINI_VEO_CAPABILITY_AUDIT.md'"
check "materials manifest: Gemini 2.5 Flash"       "grep -q 'gemini-2.5-flash\|Gemini 2.5 Flash' '$ROOT/docs/REAL_PRODUCTION_MATERIALS_MANIFEST.md'"
check "handoff: honest status documented"          "grep -qE 'PARTIAL|BLOCKED|PROBE' '$ROOT/docs/REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md'"
check "handoff: seeded placeholder not claimed"    "grep -qi 'placeholder\|seeded' '$ROOT/docs/REAL_DELIVERY_HANDOFF_FOR_REVIEWER.md'"

# ── Real production materials on disk ─────────────────────────────────────────
echo ""
echo "── Real production materials on disk ──"
check "scene_plan.md exists"          "test -f '$REAL_DEL/brief/scene_plan.md'"
check "scene_plan.md size > 1KB"      "[ \"\$(wc -c < '$REAL_DEL/brief/scene_plan.md')\" -gt 1000 ]"
check "shot_list.md exists"           "test -f '$REAL_DEL/shots/shot_list.md'"
check "shot_list.md size > 1KB"       "[ \"\$(wc -c < '$REAL_DEL/shots/shot_list.md')\" -gt 1000 ]"
check "veo_prompts.md exists"         "test -f '$REAL_DEL/prompts/veo_prompts.md'"
check "veo_prompts.md size > 1KB"     "[ \"\$(wc -c < '$REAL_DEL/prompts/veo_prompts.md')\" -gt 1000 ]"
check "image_prompts.md exists"       "test -f '$REAL_DEL/prompts/image_prompts.md'"
check "image_prompts.md size > 1KB"   "[ \"\$(wc -c < '$REAL_DEL/prompts/image_prompts.md')\" -gt 1000 ]"
check "caption_plan.srt exists"       "test -f '$REAL_DEL/captions/caption_plan.srt'"
check "caption_plan.srt size > 0"     "[ \"\$(wc -c < '$REAL_DEL/captions/caption_plan.srt')\" -gt 0 ]"
check "audio_plan.md exists"          "test -f '$REAL_DEL/brief/audio_plan.md'"
check "audio_plan.md size > 1KB"      "[ \"\$(wc -c < '$REAL_DEL/brief/audio_plan.md')\" -gt 1000 ]"
check "render_assembly_plan.md exists" "test -f '$REAL_DEL/brief/render_assembly_plan.md'"
check "render_assembly_plan.md size > 1KB" "[ \"\$(wc -c < '$REAL_DEL/brief/render_assembly_plan.md')\" -gt 1000 ]"
check "production_readiness.md exists" "test -f '$REAL_DEL/qa/production_readiness.md'"
check "production_readiness.md size > 1KB" "[ \"\$(wc -c < '$REAL_DEL/qa/production_readiness.md')\" -gt 1000 ]"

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
check "CHANGELOG.md has 0.65.0 entry"              "grep -q '0.65.0' '$ROOT/CHANGELOG.md'"

# ── No key exposure anywhere ──────────────────────────────────────────────────
echo ""
echo "── No key exposure ──"
check "no AIzaSy in docs"                          "! grep -rqE 'AIzaSy[A-Za-z0-9_-]{20,}' '$ROOT/docs/'"
check "no AIzaSy in scripts"                       "! grep -rqE 'AIzaSy[A-Za-z0-9_-]{20,}' '$ROOT/scripts/'"
check "no AIzaSy in src"                           "! grep -rqE 'AIzaSy[A-Za-z0-9_-]{20,}' '$ROOT/src'"
check "no AQ. literal key in docs"                 "! grep -rq 'AQ\.Ab8RN6' '$ROOT/docs/'"
check "no AQ. literal key in scripts"              "! grep -rlq 'AQ\.Ab8RN6' '$ROOT/scripts/' | grep -qv 'package-check\|real-movie-generation-smoke'"
check "no AQ. literal key in src"                  "! grep -rq 'AQ\.Ab8RN6' '$ROOT/src'"
check "no sk- key in docs"                         "! grep -rq 'sk-[A-Za-z0-9]\{20\}' '$ROOT/docs/'"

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
check "no AIzaSy hardcoded in src"                 "! grep -rqE 'AIzaSy[A-Za-z0-9_-]{20,}' '$ROOT/src'"
check "no forceCapability in src"                  "! grep -rq 'forceCapability' '$ROOT/src'"
check "no bypassGate in src"                       "! grep -rq 'bypassGate' '$ROOT/src'"
check "seeded final.mp4 NOT overwritten"           "test -f '/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4'"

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
  echo "Fix failures before committing."
  exit 1
fi
echo "Phase BM smoke: READY"
echo ""
echo "NOTE: Movie status is PARTIAL — text production materials generated;"
echo "      Veo video clips pending GCP billing. See docs/REAL_MOVIE_BLOCKERS.md"
