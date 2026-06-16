#!/usr/bin/env bash
# Phase AS: Cross-Module Interaction Integrity smoke
# Validates root testids, safe-action testids, safe navigation handlers,
# and absence of forbidden generation/action/secret patterns across all modules.
# Usage: bash scripts/workflow-cross-module-integrity-smoke.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm" >&2
  exit 1
fi

PASS=0; FAIL=0
ok()   { echo "  PASS  $1"; PASS=$((PASS+1)); }
fail() { echo "  FAIL  $1"; FAIL=$((FAIL+1)); }
chk()  { local name="$1"; shift; if eval "$@" >/dev/null 2>&1; then ok "$name"; else fail "$name"; fi; }

echo "=== Phase AS: Cross-Module Interaction Integrity Smoke ==="
echo ""

# ── Root testids present in component files ────────────────────────────────────
echo "── Root testids ──"
chk "project-library-studio"      "grep -q 'project-library-studio' src/components/ProjectLibraryStudio.tsx"
chk "google-integration-studio"   "grep -q 'google-integration-studio' src/components/GoogleIntegrationStudio.tsx"
chk "audio-studio"                "grep -q 'audio-studio\"' src/components/AudioStudio.tsx"
chk "visual-look-studio"          "grep -q 'visual-look-studio' src/components/VisualLookStudio.tsx"
chk "process-note-studio"         "grep -q 'process-note-studio' src/components/ProcessNoteStudio.tsx"
chk "submission-pack-studio"      "grep -q 'submission-pack-studio' src/components/SubmissionPackStudio.tsx"
chk "prompt-studio"               "grep -q 'prompt-studio\"' src/components/PromptStudio.tsx"
chk "location-bible-studio"       "grep -q 'location-bible-studio' src/components/LocationBibleStudio.tsx"
chk "character-bible-studio"      "grep -q 'character-bible-studio' src/components/CharacterBibleStudio.tsx"
chk "clip-review-board"           "grep -q 'clip-review-board' src/components/ClipReviewBoard.tsx"
chk "script-studio"               "grep -q 'script-studio' src/components/ScriptStudio.tsx"
chk "scene-planner-studio"        "grep -q 'scene-planner-studio' src/components/ScenePlannerStudio.tsx"
chk "shot-list-studio"            "grep -q 'shot-list-studio' src/components/ShotListStudio.tsx"
chk "asset-manager-studio"        "grep -q 'asset-manager-studio' src/components/AssetManagerStudio.tsx"

# ── Safe-action testids present in component files ─────────────────────────────
echo ""
echo "── Safe-action testids ──"
chk "project-library-safe-action"    "grep -q 'project-library-safe-action' src/components/ProjectLibraryStudio.tsx"
chk "google-integration-safe-action" "grep -q 'google-integration-safe-action' src/components/GoogleIntegrationStudio.tsx"
chk "audio-studio-safe-action"       "grep -q 'audio-studio-safe-action' src/components/AudioStudio.tsx"
chk "visual-look-safe-action"        "grep -q 'visual-look-safe-action' src/components/VisualLookStudio.tsx"
chk "process-note-safe-action"       "grep -q 'process-note-safe-action' src/components/ProcessNoteStudio.tsx"
chk "submission-pack-safe-action"    "grep -q 'submission-pack-safe-action' src/components/SubmissionPackStudio.tsx"
chk "prompt-studio-safe-action"      "grep -q 'prompt-studio-safe-action' src/components/PromptStudio.tsx"
chk "location-bible-safe-action"     "grep -q 'location-bible-safe-action' src/components/LocationBibleStudio.tsx"
chk "character-bible-safe-action"    "grep -q 'character-bible-safe-action' src/components/CharacterBibleStudio.tsx"
chk "clip-review-safe-action"        "grep -q 'clip-review-safe-action' src/components/ClipReviewBoard.tsx"

# ── Safe navigation handler present (no forbidden onClick in safe-action path) ─
echo ""
echo "── Safe navigation handlers ──"
chk "library uses onOpen"        "grep -q 'onOpen' src/components/ProjectLibraryStudio.tsx"
chk "integration uses onOpen"    "grep -q 'onOpen' src/components/GoogleIntegrationStudio.tsx"
chk "audio uses onOpen"          "grep -q 'onOpen' src/components/AudioStudio.tsx"
chk "visual uses onOpen"         "grep -q 'onOpen' src/components/VisualLookStudio.tsx"
chk "process uses onOpen"        "grep -q 'onOpen' src/components/ProcessNoteStudio.tsx"
chk "submission uses onOpen"     "grep -q 'onOpen' src/components/SubmissionPackStudio.tsx"

# ── Forbidden generation patterns absent from all components ───────────────────
echo ""
echo "── Forbidden generation patterns ──"
chk "no generateVideo"       "! grep -rq 'generateVideo' src/components/"
chk "no generateImage"       "! grep -rq 'generateImage' src/components/"
chk "no image_gen call"      "! grep -rq 'image_gen(' src/components/"
chk "no runVeo"              "! grep -rq 'runVeo' src/components/"
chk "no queueVeo"            "! grep -rq 'queueVeo' src/components/"
chk "no runQueue call"       "! grep -rq 'runQueue(' src/components/"
chk "no uploadToDrive call"  "! grep -rq 'uploadToDrive(' src/components/"
chk "no autoCommit"          "! grep -rq 'autoCommit' src/components/"
chk "no bypassGate"          "! grep -rq 'bypassGate' src/components/"
chk "no forceCapability"     "! grep -rq 'forceCapability' src/components/"
chk "no skipGate"            "! grep -rq 'skipGate' src/components/"
chk "no spawnEditor"         "! grep -rq 'spawnEditor' src/components/"
chk "no openExternal"        "! grep -rq 'openExternal' src/components/"

# ── Forbidden remote/system action patterns absent ─────────────────────────────
echo ""
echo "── Forbidden remote/system actions ──"
chk "no git push"            "! grep -rq 'git push' src/components/"
chk "no git commit"          "! grep -rq 'git commit' src/components/"
chk "no gh pr create"        "! grep -rq 'gh pr create' src/components/"
chk "no shell.open"          "! grep -rq 'shell\.open' src/components/"

# ── Secret/token patterns absent from component files ─────────────────────────
echo ""
echo "── Secret/token patterns ──"
chk "no access_token"        "! grep -rq 'access_token' src/components/"
chk "no refresh_token"       "! grep -rq 'refresh_token' src/components/"
chk "no client_secret"       "! grep -rq 'client_secret' src/components/"
chk "no AIzaSy prefix"       "! grep -rq 'AIzaSy' src/components/"
chk "no raw sk- tokens"      "! grep -rEq 'sk-[A-Za-z0-9]{8}' src/components/"

# ── Phase AS deliverables present ─────────────────────────────────────────────
echo ""
echo "── Phase AS deliverables ──"
chk "phase-as.spec.ts exists"                      "test -f tests/e2e/phase-as.spec.ts"
chk "cross-module-integrity-smoke.sh exists"       "test -f scripts/workflow-cross-module-integrity-smoke.sh"
chk "workflow-cross-module-integrity:smoke in pkg" "grep -q 'workflow-cross-module-integrity:smoke' package.json"

# ── Typecheck ─────────────────────────────────────────────────────────────────
echo ""
echo "── Typecheck ──"
chk "tsc --noEmit passes" "npm run typecheck"

echo ""
echo "─────────────────────────────────────"
echo "  passed: ${PASS}  failed: ${FAIL}"
[[ $FAIL -gt 0 ]] && echo "  FAILURES DETECTED" && exit 1
echo "  ALL PASS"
