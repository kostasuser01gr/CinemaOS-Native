#!/usr/bin/env bash
# workflow-final-delivery-smoke.sh — Phase BI final delivery verification
# Usage: bash scripts/workflow-final-delivery-smoke.sh --confirm

set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PASS=0; FAIL=0

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  exit 1
fi

chk() {
  local label="$1"; shift
  if "$@" &>/dev/null; then
    echo "PASS  $label"; PASS=$((PASS + 1))
  else
    echo "FAIL  $label"; FAIL=$((FAIL + 1))
  fi
}

chk_grep() {
  local label="$1" pattern="$2" file="$3"
  if grep -qF "$pattern" "$file" 2>/dev/null; then
    echo "PASS  $label"; PASS=$((PASS + 1))
  else
    echo "FAIL  $label"; FAIL=$((FAIL + 1))
  fi
}

chk_not_grep() {
  local label="$1" pattern="$2" file="$3"
  if ! grep -qF "$pattern" "$file" 2>/dev/null; then
    echo "PASS  $label"; PASS=$((PASS + 1))
  else
    echo "FAIL  $label"; FAIL=$((FAIL + 1))
  fi
}

echo "=== workflow-final-delivery-smoke ==="

# ── Docs ─────────────────────────────────────────────────────────────────────
chk "FINAL_DELIVERY_PACK.md exists"     test -f "$ROOT/docs/FINAL_DELIVERY_PACK.md"
chk "POST_SHIP_VERIFICATION.md exists"  test -f "$ROOT/docs/POST_SHIP_VERIFICATION.md"

# ── Movie artifacts ──────────────────────────────────────────────────────────
MOVIE="/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4"
SRT="/Users/user/CinemaOS/projects/last_fare_ep1/captions/export.srt"

chk "final.mp4 exists"            test -f "$MOVIE"
chk "final.mp4 size > 0"          test -s "$MOVIE"
chk "export.srt exists"           test -f "$SRT"
chk "export.srt size > 0"         test -s "$SRT"

# ── Docs content checks ──────────────────────────────────────────────────────
chk_grep "delivery pack has project name"       "last_fare_ep1"                    "$ROOT/docs/FINAL_DELIVERY_PACK.md"
chk_grep "delivery pack has QA score"           "92%"                              "$ROOT/docs/FINAL_DELIVERY_PACK.md"
chk_grep "delivery pack has phase BI tag"       "phase-bi-final-delivery"          "$ROOT/docs/FINAL_DELIVERY_PACK.md"
chk_grep "delivery pack has local-only note"    "LOCAL ONLY"                       "$ROOT/docs/FINAL_DELIVERY_PACK.md"
chk_grep "post-ship has smoke matrix"           "workflow-final-delivery:smoke"    "$ROOT/docs/POST_SHIP_VERIFICATION.md"
chk_grep "post-ship has ship criteria"          "All criteria must be green"       "$ROOT/docs/POST_SHIP_VERIFICATION.md"
chk_grep "post-ship has rollback"               "Rollback Strategy"                "$ROOT/docs/POST_SHIP_VERIFICATION.md"

# ── package.json smoke registration ──────────────────────────────────────────
chk_grep "workflow-final-delivery:smoke in package.json"   "workflow-final-delivery:smoke"   "$ROOT/package.json"

# ── Prior phase checks ───────────────────────────────────────────────────────
chk "workflow-movie-ship-smoke.sh exists"          test -f "$ROOT/scripts/workflow-movie-ship-smoke.sh"
chk "workflow-native-artifact-smoke.sh exists"     test -f "$ROOT/scripts/workflow-native-artifact-smoke.sh"
chk "workflow-native-build-smoke.sh exists"        test -f "$ROOT/scripts/workflow-native-build-smoke.sh"
chk "workflow-final-package-smoke.sh exists"       test -f "$ROOT/scripts/workflow-final-package-smoke.sh"
chk "workflow-release-candidate-smoke.sh exists"   test -f "$ROOT/scripts/workflow-release-candidate-smoke.sh"
chk "workflow-module-data-smoke.sh exists"         test -f "$ROOT/scripts/workflow-module-data-smoke.sh"
chk "OPERATOR_HANDOFF.md exists"                   test -f "$ROOT/docs/OPERATOR_HANDOFF.md"
chk "NATIVE_BUILD_MANIFEST.md exists"              test -f "$ROOT/docs/NATIVE_BUILD_MANIFEST.md"
chk "BUILD_ARTIFACT_INVENTORY.md exists"           test -f "$ROOT/docs/BUILD_ARTIFACT_INVENTORY.md"
chk "NATIVE_ARTIFACT_INVENTORY.md exists"          test -f "$ROOT/docs/NATIVE_ARTIFACT_INVENTORY.md"
chk "MOVIE_SHIP_CHECKLIST.md exists"               test -f "$ROOT/docs/MOVIE_SHIP_CHECKLIST.md"
chk "CHANGELOG.md exists"                          test -f "$ROOT/CHANGELOG.md"
chk_grep "CHANGELOG has 0.60.0"   "0.60.0"   "$ROOT/CHANGELOG.md"

# ── lazyComp count ───────────────────────────────────────────────────────────
LAZY_COUNT=$(grep -c '= lazyComp(' "$ROOT/src/components/index.ts" 2>/dev/null || echo 0)
if [[ "$LAZY_COUNT" -eq 29 ]]; then
  echo "PASS  lazyComp count = 29"; PASS=$((PASS + 1))
else
  echo "FAIL  lazyComp count = $LAZY_COUNT (expected 29)"; FAIL=$((FAIL + 1))
fi

# ── No tracked QA reports ────────────────────────────────────────────────────
chk "no tracked qa-report JSON" bash -c "! git -C '$ROOT' ls-files 2>/dev/null | grep -q 'qa-report'"

# ── No .github/workflows ─────────────────────────────────────────────────────
chk "no .github/workflows directory"   bash -c "! test -d '$ROOT/.github/workflows'"

# ── Security forbidden patterns ──────────────────────────────────────────────
SRCDIRS=("$ROOT/src")
EXTS=("ts" "tsx" "js" "sh")

check_no_pattern() {
  local label="$1" pattern="$2"
  local found=0
  for dir in "${SRCDIRS[@]}"; do
    for ext in "${EXTS[@]}"; do
      if grep -rqF "$pattern" "$dir" --include="*.$ext" 2>/dev/null; then
        found=1; break 2
      fi
    done
  done
  if [[ "$found" -eq 0 ]]; then
    echo "PASS  $label"; PASS=$((PASS + 1))
  else
    echo "FAIL  $label"; FAIL=$((FAIL + 1))
  fi
}

check_no_pattern "no hardcoded GEMINI_API_KEY"        "GEMINI_API_KEY="
check_no_pattern "no hardcoded sk- prefix"            "sk-"
check_no_pattern "no hardcoded AIza prefix"           "AIzaSy"
check_no_pattern "no hardcoded password= token"       "password="
check_no_pattern "no hardcoded Bearer token"          "Bearer eyJ"
check_no_pattern "no hardcoded client_secret"         "client_secret="
check_no_pattern "no force-push flag in scripts"      "push --force"
check_no_pattern "no no-verify flag in scripts"       "--no-verify"
check_no_pattern "no github actions upload-artifact"  "actions/upload-artifact"
check_no_pattern "no github actions checkout"         "actions/checkout"
check_no_pattern "no github workflows trigger"        "on: push"
check_no_pattern "no auto-queue execution"            "autoExecuteQueue"
check_no_pattern "no auto-upload call"                "autoUpload("
check_no_pattern "no auto-publish call"               "autoPublish("
check_no_pattern "no auto-sync call"                  "autoSync("
check_no_pattern "no gemini paid generation call"     "generateVideo("
check_no_pattern "no veo call"                        "veo.generate("
check_no_pattern "no imagen call"                     "imagen.generate("
check_no_pattern "no external editor launch"          "launchExternalEditor("
check_no_pattern "no capability gate bypass"          "bypassCapabilityGate("
check_no_pattern "no raw secret display"              "displaySecret("

# ── tsc ──────────────────────────────────────────────────────────────────────
chk "tsc clean" bash -c "cd '$ROOT' && npx tsc --noEmit 2>/dev/null"

# ── package:check ─────────────────────────────────────────────────────────────
chk "package:check passes" bash -c "cd '$ROOT' && bash scripts/package-check.sh 2>/dev/null | grep -q '0 failed'"

echo ""
echo "=== TOTAL: $PASS passed, $FAIL failed ==="
[[ "$FAIL" -eq 0 ]] && echo "All checks PASS" || { echo "FAIL: $FAIL checks failed"; exit 1; }
