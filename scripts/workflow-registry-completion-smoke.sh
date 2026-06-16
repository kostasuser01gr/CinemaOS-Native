#!/usr/bin/env bash
# Phase AR: Registry Completion Lock smoke
# Validates that all placeholder modules are replaced, all expected component
# files exist, all phase smoke/E2E files are present, and no forbidden patterns
# (generation calls, GitHub push, raw secrets) are present.
# Usage: bash scripts/workflow-registry-completion-smoke.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm" >&2
  exit 1
fi

PASS=0; FAIL=0
ok()   { echo "  PASS  $1"; PASS=$((PASS+1)); }
fail() { echo "  FAIL  $1"; FAIL=$((FAIL+1)); }
chk()  { local name="$1"; shift; if eval "$@" >/dev/null 2>&1; then ok "$name"; else fail "$name"; fi; }

echo "=== Phase AR: Registry Completion Lock Smoke ==="
echo ""

# ── Registry: no Placeholder() remaining ─────────────────────────────────────
echo "── Registry integrity ──"
chk "no Placeholder in index.ts"                  "! grep -q 'Placeholder(' src/components/index.ts"
chk "no active Placeholder module registrations"  "! grep -qE ': Placeholder\(' src/components/index.ts"
chk "all completed modules imported"               "grep -q 'AudioStudio' src/components/index.ts"
chk "visual: VisualLookStudio"                    "grep -q 'visual: VisualLookStudio' src/components/index.ts"
chk "process: ProcessNoteStudio"                  "grep -q 'process: ProcessNoteStudio' src/components/index.ts"
chk "submission: SubmissionPackStudio"            "grep -q 'submission: SubmissionPackStudio' src/components/index.ts"
chk "library: ProjectLibraryStudio"               "grep -q 'library: ProjectLibraryStudio' src/components/index.ts"
chk "integration: GoogleIntegrationStudio"        "grep -q 'integration: GoogleIntegrationStudio' src/components/index.ts"
chk "audio: AudioStudio"                          "grep -q 'audio: AudioStudio' src/components/index.ts"

# ── Component files: all expected files exist ─────────────────────────────────
echo ""
echo "── Component files ──"
chk "CommandCenter.tsx"                           "test -f src/components/CommandCenter.tsx"
chk "ProjectLibraryStudio.tsx"                    "test -f src/components/ProjectLibraryStudio.tsx"
chk "ScriptStudio.tsx"                            "test -f src/components/ScriptStudio.tsx"
chk "ScenePlannerStudio.tsx"                      "test -f src/components/ScenePlannerStudio.tsx"
chk "ShotListStudio.tsx"                          "test -f src/components/ShotListStudio.tsx"
chk "CharacterBibleStudio.tsx"                    "test -f src/components/CharacterBibleStudio.tsx"
chk "LocationBibleStudio.tsx"                     "test -f src/components/LocationBibleStudio.tsx"
chk "PromptStudio.tsx"                            "test -f src/components/PromptStudio.tsx"
chk "GoogleIntegrationStudio.tsx"                 "test -f src/components/GoogleIntegrationStudio.tsx"
chk "GenerationQueueStudio.tsx"                   "test -f src/components/GenerationQueueStudio.tsx"
chk "AssetManagerStudio.tsx"                      "test -f src/components/AssetManagerStudio.tsx"
chk "ClipReviewBoard.tsx"                         "test -f src/components/ClipReviewBoard.tsx"
chk "CoreModules.tsx (render + qa)"               "test -f src/components/CoreModules.tsx"
chk "AudioStudio.tsx"                             "test -f src/components/AudioStudio.tsx"
chk "VisualLookStudio.tsx"                        "test -f src/components/VisualLookStudio.tsx"
chk "ProcessNoteStudio.tsx"                       "test -f src/components/ProcessNoteStudio.tsx"
chk "SubmissionPackStudio.tsx"                    "test -f src/components/SubmissionPackStudio.tsx"
chk "NodeGraph.tsx"                               "test -f src/components/NodeGraph.tsx"
chk "AgentPanel.tsx"                              "test -f src/components/AgentPanel.tsx"
chk "SelfHealPanel.tsx"                           "test -f src/components/SelfHealPanel.tsx"
chk "AuditPanel.tsx"                              "test -f src/components/AuditPanel.tsx"
chk "DeliveryPanel.tsx"                           "test -f src/components/DeliveryPanel.tsx"
chk "NativeReadinessPanel.tsx"                    "test -f src/components/NativeReadinessPanel.tsx"
chk "CapabilityCenter.tsx"                        "test -f src/components/CapabilityCenter.tsx"
chk "GeminiProductionPanel.tsx"                   "test -f src/components/GeminiProductionPanel.tsx"
chk "AIDraftsPanel.tsx"                           "test -f src/components/AIDraftsPanel.tsx"

# ── Phase E2E spec files ──────────────────────────────────────────────────────
echo ""
echo "── Phase E2E specs ──"
chk "phase-al.spec.ts"   "test -f tests/e2e/phase-al.spec.ts"
chk "phase-am.spec.ts"   "test -f tests/e2e/phase-am.spec.ts"
chk "phase-an.spec.ts"   "test -f tests/e2e/phase-an.spec.ts"
chk "phase-ao.spec.ts"   "test -f tests/e2e/phase-ao.spec.ts"
chk "phase-ap.spec.ts"   "test -f tests/e2e/phase-ap.spec.ts"
chk "phase-aq.spec.ts"   "test -f tests/e2e/phase-aq.spec.ts"
chk "phase-ar.spec.ts"   "test -f tests/e2e/phase-ar.spec.ts"

# ── Phase smoke scripts ───────────────────────────────────────────────────────
echo ""
echo "── Phase smoke scripts ──"
chk "workflow-project-library-smoke.sh"       "test -f scripts/workflow-project-library-smoke.sh"
chk "workflow-google-integration-smoke.sh"    "test -f scripts/workflow-google-integration-smoke.sh"
chk "workflow-audio-studio-smoke.sh"          "test -f scripts/workflow-audio-studio-smoke.sh"
chk "workflow-visual-look-smoke.sh"           "test -f scripts/workflow-visual-look-smoke.sh"
chk "workflow-process-note-smoke.sh"          "test -f scripts/workflow-process-note-smoke.sh"
chk "workflow-submission-pack-smoke.sh"       "test -f scripts/workflow-submission-pack-smoke.sh"
chk "workflow-registry-completion-smoke.sh"   "test -f scripts/workflow-registry-completion-smoke.sh"

# ── package.json smoke scripts ────────────────────────────────────────────────
echo ""
echo "── package.json entries ──"
chk "workflow-project-library:smoke"          "grep -q 'workflow-project-library:smoke' package.json"
chk "workflow-google-integration:smoke"       "grep -q 'workflow-google-integration:smoke' package.json"
chk "workflow-audio-studio:smoke"             "grep -q 'workflow-audio-studio:smoke' package.json"
chk "workflow-visual-look:smoke"              "grep -q 'workflow-visual-look:smoke' package.json"
chk "workflow-process-note:smoke"             "grep -q 'workflow-process-note:smoke' package.json"
chk "workflow-submission-pack:smoke"          "grep -q 'workflow-submission-pack:smoke' package.json"
chk "workflow-registry-completion:smoke"      "grep -q 'workflow-registry-completion:smoke' package.json"

# ── Security invariants ───────────────────────────────────────────────────────
echo ""
echo "── Security invariants ──"
chk "no git push in components"               "! grep -rq 'git push' src/components/"
chk "no git commit in components"             "! grep -rq 'git commit' src/components/"
chk "no GitHub workflow creation in src"      "! grep -rq 'gh workflow\|actions/workflows' src/"
chk "no access_token in component files"       "! grep -rq access_token src/components/"
chk "no client_secret in component files"      "! grep -rq client_secret src/components/"
chk "no generateVideo calls in new modules"   "! grep -q 'generateVideo' src/components/VisualLookStudio.tsx src/components/ProcessNoteStudio.tsx src/components/SubmissionPackStudio.tsx"
chk "no runVeo calls in new modules"          "! grep -q 'runVeo' src/components/VisualLookStudio.tsx src/components/ProcessNoteStudio.tsx src/components/SubmissionPackStudio.tsx"
chk "no image_gen calls in new modules"       "! grep -q 'image_gen' src/components/VisualLookStudio.tsx src/components/ProcessNoteStudio.tsx src/components/SubmissionPackStudio.tsx"
chk "no uploadToDrive calls in submission"    "! grep -q 'uploadToDrive\|runUpload' src/components/SubmissionPackStudio.tsx"

# ── Typecheck ─────────────────────────────────────────────────────────────────
echo ""
echo "── Typecheck ──"
chk "tsc --noEmit passes" "npm run typecheck"

echo ""
echo "─────────────────────────────────────"
echo "  passed: ${PASS}  failed: ${FAIL}"
[[ $FAIL -gt 0 ]] && echo "  FAILURES DETECTED" && exit 1
echo "  ALL PASS"
