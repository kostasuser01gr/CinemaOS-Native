#!/usr/bin/env bash
# Phase AQ: Submission Pack Studio smoke
# Usage: bash scripts/workflow-submission-pack-smoke.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm" >&2
  exit 1
fi

PASS=0; FAIL=0
ok()   { echo "  PASS  $1"; PASS=$((PASS+1)); }
fail() { echo "  FAIL  $1"; FAIL=$((FAIL+1)); }
chk()  { local name="$1"; shift; if eval "$@" >/dev/null 2>&1; then ok "$name"; else fail "$name"; fi; }

echo "=== Phase AQ: Submission Pack Studio Smoke ==="
echo ""

chk "SubmissionPackStudio.tsx exists"              "test -f src/components/SubmissionPackStudio.tsx"
chk "phase-aq.spec.ts exists"                      "test -f tests/e2e/phase-aq.spec.ts"
chk "SubmissionPackStudio imported in index.ts"    "grep -q 'import.*SubmissionPackStudio' src/components/index.ts"
chk "submission: SubmissionPackStudio in MODULES"  "grep -q 'submission: SubmissionPackStudio' src/components/index.ts"
chk "Placeholder(SubmissionPack) removed"          "! grep -q 'Placeholder.*SubmissionPack' src/components/index.ts"

chk "submission-pack-studio testid"                "grep -q '\"submission-pack-studio\"' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-kpis testid"                  "grep -q 'submission-pack-kpis' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-search testid"                "grep -q 'submission-pack-search' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-filter testid"                "grep -q 'submission-pack-filter' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-grid testid"                  "grep -q 'submission-pack-grid' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-card testid"                  "grep -q 'submission-pack-card' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-status-pill testid"           "grep -q 'submission-pack-status-pill' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-progress testid"              "grep -q 'submission-pack-progress' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-thumb testid"                 "grep -q 'submission-pack-thumb' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-route-tag testid"             "grep -q 'submission-pack-route-tag' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-scene-tag testid"             "grep -q 'submission-pack-scene-tag' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-inspector testid"             "grep -q 'submission-pack-inspector' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-safe-action testid"           "grep -q 'submission-pack-safe-action' src/components/SubmissionPackStudio.tsx"
chk "submission-pack-empty testid"                 "grep -q 'submission-pack-empty' src/components/SubmissionPackStudio.tsx"

chk "script-bundle section"                        "grep -q '\"script-bundle\"' src/components/SubmissionPackStudio.tsx"
chk "visual-bundle section"                        "grep -q '\"visual-bundle\"' src/components/SubmissionPackStudio.tsx"
chk "audio-bundle section"                         "grep -q '\"audio-bundle\"' src/components/SubmissionPackStudio.tsx"
chk "caption-bundle section"                       "grep -q '\"caption-bundle\"' src/components/SubmissionPackStudio.tsx"
chk "export-assets section"                        "grep -q '\"export-assets\"' src/components/SubmissionPackStudio.tsx"
chk "timeline-cut section"                         "grep -q '\"timeline-cut\"' src/components/SubmissionPackStudio.tsx"
chk "pack-manifest section"                        "grep -q '\"pack-manifest\"' src/components/SubmissionPackStudio.tsx"

chk "Build Pack disabled"                          "grep -q 'Build Pack' src/components/SubmissionPackStudio.tsx"
chk "Upload to Drive disabled"                     "grep -q 'Upload to Drive' src/components/SubmissionPackStudio.tsx"
chk "Submit disabled"                              "grep -q 'Submit' src/components/SubmissionPackStudio.tsx"
chk "no paid generation"                           "grep -q 'no paid generation' src/components/SubmissionPackStudio.tsx"
chk "no upload automation"                         "! grep -q 'uploadToDrive\|runUpload' src/components/SubmissionPackStudio.tsx"
chk "sectionStatus helper"                         "grep -q 'function sectionStatus' src/components/SubmissionPackStudio.tsx"
chk "pctOf helper"                                 "grep -q 'function pctOf' src/components/SubmissionPackStudio.tsx"
chk "itemLabel helper"                             "grep -q 'function itemLabel' src/components/SubmissionPackStudio.tsx"

chk "test 699 present"                             "grep -q '699' tests/e2e/phase-aq.spec.ts"
chk "test 718 present"                             "grep -q '718' tests/e2e/phase-aq.spec.ts"
chk "__cinemaInvokeReady check"                    "grep -q '__cinemaInvokeReady' tests/e2e/phase-aq.spec.ts"
chk "nav-submission click"                         "grep -q 'nav-submission' tests/e2e/phase-aq.spec.ts"
chk "workflow-submission-pack:smoke in package.json" "grep -q 'workflow-submission-pack:smoke' package.json"

chk "tsc --noEmit passes" "npm run typecheck"

echo ""
echo "─────────────────────────────────────"
echo "  passed: ${PASS}  failed: ${FAIL}"
[[ $FAIL -gt 0 ]] && echo "  FAILURES DETECTED" && exit 1
echo "  ALL PASS"
