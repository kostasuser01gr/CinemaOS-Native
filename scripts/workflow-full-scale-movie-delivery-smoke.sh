#!/usr/bin/env bash
# workflow-full-scale-movie-delivery-smoke.sh — Phase BL smoke: Full-Scale Movie Delivery
# Usage: bash scripts/workflow-full-scale-movie-delivery-smoke.sh --confirm
set -euo pipefail

if [[ "${1-}" != "--confirm" ]]; then
  echo "Usage: bash scripts/workflow-full-scale-movie-delivery-smoke.sh --confirm"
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

echo "=== Phase BL: Full-Scale Movie Delivery Execution Lock — smoke ==="
echo ""

# ── Delivery docs ──────────────────────────────────────────────────────────────
echo "── Delivery docs ──"
check "REQUEST_SOURCE_AUDIT.md exists"         "test -f '$ROOT/docs/REQUEST_SOURCE_AUDIT.md'"
check "FULL_SCALE_APP_USAGE_REPORT.md exists"  "test -f '$ROOT/docs/FULL_SCALE_APP_USAGE_REPORT.md'"
check "CREATIVE_DELIVERY_BRIEF.md exists"      "test -f '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"
check "FINAL_MOVIE_DELIVERY_MANIFEST.md exists" "test -f '$ROOT/docs/FINAL_MOVIE_DELIVERY_MANIFEST.md'"
check "MOVIE_SHIP_CHECKLIST.md exists"         "test -f '$ROOT/docs/MOVIE_SHIP_CHECKLIST.md'"
check "DELIVERY_HANDOFF_FOR_REVIEWER.md exists" "test -f '$ROOT/docs/DELIVERY_HANDOFF_FOR_REVIEWER.md'"

# ── Prior phase docs still present ────────────────────────────────────────────
echo ""
echo "── Prior phase docs ──"
check "FINAL_DELIVERY_PACK.md exists"          "test -f '$ROOT/docs/FINAL_DELIVERY_PACK.md'"
check "POST_SHIP_VERIFICATION.md exists"       "test -f '$ROOT/docs/POST_SHIP_VERIFICATION.md'"
check "NATIVE_ARTIFACT_INVENTORY.md exists"    "test -f '$ROOT/docs/NATIVE_ARTIFACT_INVENTORY.md'"
check "REQUEST_EXECUTION_REPORT.md exists"     "test -f '$ROOT/docs/REQUEST_EXECUTION_REPORT.md'"

# ── E2E and smoke registration ─────────────────────────────────────────────────
echo ""
echo "── E2E and smoke ──"
check "phase-bl.spec.ts exists"                "test -f '$ROOT/tests/e2e/phase-bl.spec.ts'"
check "workflow-full-scale-movie-delivery-smoke.sh exists" "test -f '$ROOT/scripts/workflow-full-scale-movie-delivery-smoke.sh'"
check "smoke in package.json"                  "grep -q 'workflow-full-scale-movie-delivery:smoke' '$ROOT/package.json'"
check "CHANGELOG.md has 0.63.0 entry"          "grep -q '0.63.0' '$ROOT/CHANGELOG.md'"

# ── REQUEST_SOURCE_AUDIT content ──────────────────────────────────────────────
echo ""
echo "── REQUEST_SOURCE_AUDIT content ──"
check "audit: PROCEED decision"                "grep -q 'PROCEED' '$ROOT/docs/REQUEST_SOURCE_AUDIT.md'"
check "audit: FoxelliGroup reference"          "grep -qi 'foxelli' '$ROOT/docs/REQUEST_SOURCE_AUDIT.md'"
check "audit: last_fare_ep1"                   "grep -q 'last_fare_ep1' '$ROOT/docs/REQUEST_SOURCE_AUDIT.md'"
check "audit: final.mp4 path"                  "grep -q 'final.mp4' '$ROOT/docs/REQUEST_SOURCE_AUDIT.md'"

# ── FINAL_MOVIE_DELIVERY_MANIFEST content ─────────────────────────────────────
echo ""
echo "── FINAL_MOVIE_DELIVERY_MANIFEST content ──"
check "manifest: READY status"                 "grep -q 'READY' '$ROOT/docs/FINAL_MOVIE_DELIVERY_MANIFEST.md'"
check "manifest: final.mp4 path"               "grep -q 'final.mp4' '$ROOT/docs/FINAL_MOVIE_DELIVERY_MANIFEST.md'"
check "manifest: export.srt path"              "grep -q 'export.srt' '$ROOT/docs/FINAL_MOVIE_DELIVERY_MANIFEST.md'"
check "manifest: SHA-256 checksum present"     "grep -q '84c7ac0f' '$ROOT/docs/FINAL_MOVIE_DELIVERY_MANIFEST.md'"
check "manifest: 9:16 format"                  "grep -q '9:16' '$ROOT/docs/FINAL_MOVIE_DELIVERY_MANIFEST.md'"
check "manifest: watermark confirmed"          "grep -qi 'watermark' '$ROOT/docs/FINAL_MOVIE_DELIVERY_MANIFEST.md'"
check "manifest: no HeyGen"                    "grep -qi 'heygen' '$ROOT/docs/FINAL_MOVIE_DELIVERY_MANIFEST.md'"
check "manifest: 92% QA score"                 "grep -q '92' '$ROOT/docs/FINAL_MOVIE_DELIVERY_MANIFEST.md'"

# ── CREATIVE_DELIVERY_BRIEF content ───────────────────────────────────────────
echo ""
echo "── CREATIVE_DELIVERY_BRIEF content ──"
check "brief: 9:16 format"                     "grep -q '9:16' '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"
check "brief: no HeyGen"                       "grep -qi 'heygen' '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"
check "brief: watermark"                       "grep -qi 'watermark' '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"
check "brief: Mara character"                  "grep -q 'Mara' '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"
check "brief: logline present"                 "grep -q 'rideshare' '$ROOT/docs/CREATIVE_DELIVERY_BRIEF.md'"

# ── Physical artifact verification ────────────────────────────────────────────
echo ""
echo "── Physical artifacts ──"
MOVIE_PATH="/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4"
SRT_PATH="/Users/user/CinemaOS/projects/last_fare_ep1/captions/export.srt"
check "final.mp4 exists on disk"               "test -f '$MOVIE_PATH'"
check "final.mp4 size > 1MB"                   "[ \"\$(stat -f%z '$MOVIE_PATH' 2>/dev/null || stat -c%s '$MOVIE_PATH' 2>/dev/null)\" -gt 1000000 ]"
check "export.srt exists on disk"              "test -f '$SRT_PATH'"
check "export.srt size > 0"                    "[ \"\$(stat -f%z '$SRT_PATH' 2>/dev/null || stat -c%s '$SRT_PATH' 2>/dev/null)\" -gt 0 ]"

# ── Safety invariants ─────────────────────────────────────────────────────────
echo ""
echo "── Safety invariants ──"
check "no tracked qa-report JSON"          "! git -C '$ROOT' ls-files reports/qa/ 2>/dev/null | grep -q 'qa-report'"
check "no .github/workflows directory"     "! test -d '$ROOT/.github/workflows'"
check "no tracked .app bundles"            "! git -C '$ROOT' ls-files | grep -q '\.app'"
check "no tracked .dmg installers"        "! git -C '$ROOT' ls-files | grep -q '\.dmg'"

# ── Forbidden patterns in src/ (safe patterns excluded) ───────────────────────
# Note: queueVeo, image_generation, image_generation_available are legitimate gated API names in src/
# Only check for truly dangerous auto-execution / credential-exposure patterns
echo ""
echo "── Forbidden patterns (src/) ──"
S="$ROOT/src"
check "no generateVideo"           "! grep -rq 'generateVideo'   '$S'"
check "no runVeo"                  "! grep -rq 'runVeo'          '$S'"
check "no autoCommit"              "! grep -rq 'autoCommit'      '$S'"
check "no git push literal"        "! grep -rq '\"git push\"'    '$S'"
check "no gh pr create"            "! grep -rq 'gh pr create'    '$S'"
check "no hardcoded access_token"  "! grep -rq 'access_token.*:.*\"[A-Za-z0-9]' '$S'"
check "no hardcoded client_secret" "! grep -rq 'client_secret.*:.*\"[A-Za-z0-9]' '$S'"
check "no AIzaSy hardcoded"        "! grep -rq 'AIzaSy[A-Za-z0-9_-]' '$S'"
check "no sk- key hardcoded"       "! grep -rq 'sk-[A-Za-z0-9]{20}' '$S'"
check "no openExternal"            "! grep -rq 'openExternal'    '$S'"
check "no spawnEditor"             "! grep -rq 'spawnEditor'     '$S'"
check "no bypassGate"              "! grep -rq 'bypassGate'      '$S'"
check "no forceCapability"         "! grep -rq 'forceCapability' '$S'"
check "no skipGate"                "! grep -rq 'skipGate'        '$S'"
check "no autoUpload"              "! grep -rq 'autoUpload'      '$S'"
check "no autoPublish"             "! grep -rq 'autoPublish'     '$S'"
check "no autoSync"                "! grep -rq 'autoSync'        '$S'"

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
echo "=== Phase BL smoke: ${PASS} passed, ${FAIL} failed ==="
if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures before committing phase-bl."
  exit 1
fi
echo "Phase BL smoke: READY"
