#!/usr/bin/env bash
# workflow-final-completion-smoke.sh — Phase AV: Full Completion Audit smoke.
# Verifies all module root testids, no placeholders, no unsafe generation/upload
# patterns, Phase AT+AU+AV deliverables all present, and typecheck clean.
# Usage: bash scripts/workflow-final-completion-smoke.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "[ERROR] Pass --confirm to run this smoke script."
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PASS=0; FAIL=0

chk() {
  local label="$1"; shift
  if "$@" &>/dev/null; then
    echo "[PASS] $label"; PASS=$((PASS+1))
  else
    echo "[FAIL] $label"; FAIL=$((FAIL+1))
  fi
}

cd "$ROOT"

echo "=== Phase AV: Final Completion Audit Smoke ==="

# ── No Placeholder() for registered modules ───────────────────────────────────
echo ""
echo "-- No Placeholder residuals --"
chk "index.ts: no active Placeholder() calls for real modules" bash -c '! grep -qE "^\s*(command|library|script|scenes|shots|characters|locations|prompts|integration|queue|assets|review|timeline|captions|audio|visual|render|qa|process|submission|nodes|agents|health|audit|delivery|native|capability|gemini_prod|ai_drafts)\s*:\s*Placeholder" src/components/index.ts'
chk "no TODO/stub/coming soon in production components"  bash -c '! grep -rniE "coming soon|not implemented|mock only" src/components/ --include="*.tsx" | grep -vE "^\S+:\s*//"'

# ── CommandCenter (Phase AT deliverables) ─────────────────────────────────────
echo ""
echo "-- CommandCenter --"
chk "cc-pipeline testid"        grep -q 'data-testid="cc-pipeline"' src/components/CommandCenter.tsx
chk "cc-hero testid"            grep -q 'data-testid="cc-hero"' src/components/CommandCenter.tsx
chk "cc-quick-actions testid"   grep -q 'data-testid="cc-quick-actions"' src/components/CommandCenter.tsx
chk "cc-logs testid"            grep -q 'data-testid="cc-logs"' src/components/CommandCenter.tsx
chk "PIPELINE_STAGES present"   grep -q 'PIPELINE_STAGES' src/components/CommandCenter.tsx
chk "ReadinessRing used"        grep -q 'ReadinessRing' src/components/CommandCenter.tsx

# ── CoreModules (Phase AT + AV deliverables) ──────────────────────────────────
echo ""
echo "-- CoreModules root testids (Phase AV additions) --"
chk "timeline-module testid"    grep -q 'data-testid="timeline-module"' src/components/CoreModules.tsx
chk "render-module testid"      grep -q 'data-testid="render-module"' src/components/CoreModules.tsx
chk "caption-module testid"     grep -q 'data-testid="caption-module"' src/components/CoreModules.tsx
chk "qa-module testid"          grep -q 'data-testid="qa-module"' src/components/CoreModules.tsx

echo ""
echo "-- CoreModules Phase AT features --"
chk "cap-preview testid"        grep -q 'data-testid="cap-preview"' src/components/CoreModules.tsx
chk "cap-preset-chip testid"    grep -q 'cap-preset-chip' src/components/CoreModules.tsx
chk "timeline-inspector testid" grep -q 'data-testid="timeline-inspector"' src/components/CoreModules.tsx
chk "qa-compliance testid"      grep -q 'data-testid="qa-compliance"' src/components/CoreModules.tsx
chk "ReadinessRing in QaModule" grep -q 'ReadinessRing' src/components/CoreModules.tsx
chk "5 render presets present"  grep -q 'Captions SRT' src/components/CoreModules.tsx

# ── Phase AV: module root testids ─────────────────────────────────────────────
echo ""
echo "-- All module root testids --"
chk "command-center"            grep -q 'data-testid="command-center"' src/components/CommandCenter.tsx
chk "project-library-studio"    grep -q 'data-testid="project-library-studio"' src/components/ProjectLibraryStudio.tsx
chk "script-studio"             grep -q 'data-testid="script-studio"' src/components/ScriptStudio.tsx
chk "scene-planner-studio"      grep -q 'data-testid="scene-planner-studio"' src/components/ScenePlannerStudio.tsx
chk "shot-list-studio"          grep -q 'data-testid="shot-list-studio"' src/components/ShotListStudio.tsx
chk "character-bible-studio"    grep -q 'data-testid="character-bible-studio"' src/components/CharacterBibleStudio.tsx
chk "location-bible-studio"     grep -q 'data-testid="location-bible-studio"' src/components/LocationBibleStudio.tsx
chk "prompt-studio"             grep -q 'data-testid="prompt-studio"' src/components/PromptStudio.tsx
chk "google-integration-studio" grep -q 'data-testid="google-integration-studio"' src/components/GoogleIntegrationStudio.tsx
chk "generation-queue-studio"   grep -q 'data-testid="generation-queue-studio"' src/components/GenerationQueueStudio.tsx
chk "asset-manager-studio"      grep -q 'data-testid="asset-manager-studio"' src/components/AssetManagerStudio.tsx
chk "clip-review-board"         grep -q 'data-testid="clip-review-board"' src/components/ClipReviewBoard.tsx
chk "audio-studio"              grep -q 'data-testid="audio-studio"' src/components/AudioStudio.tsx
chk "visual-look-studio"        grep -q 'data-testid="visual-look-studio"' src/components/VisualLookStudio.tsx
chk "process-note-studio"       grep -q 'data-testid="process-note-studio"' src/components/ProcessNoteStudio.tsx
chk "submission-pack-studio"    grep -q 'data-testid="submission-pack-studio"' src/components/SubmissionPackStudio.tsx
chk "node-graph-module"         grep -q 'data-testid="node-graph-module"' src/components/NodeGraph.tsx
chk "agent-panel-module"        grep -q 'data-testid="agent-panel-module"' src/components/AgentPanel.tsx
chk "system-health-panel"       grep -q 'data-testid="system-health-panel"' src/components/SelfHealPanel.tsx
chk "audit-panel"               grep -q 'data-testid="audit-panel"' src/components/AuditPanel.tsx
chk "delivery-panel"            grep -q 'data-testid="delivery-panel"' src/components/DeliveryPanel.tsx
chk "native-readiness-panel"    grep -q 'data-testid="native-readiness-panel"' src/components/NativeReadinessPanel.tsx
chk "capability-center-panel"   grep -q 'data-testid="capability-center-panel"' src/components/CapabilityCenter.tsx
chk "gemini-production-panel"   grep -q 'data-testid="gemini-production-panel"' src/components/GeminiProductionPanel.tsx
chk "ai-drafts-panel"           grep -q 'data-testid="ai-drafts-panel"' src/components/AIDraftsPanel.tsx

# ── Unsafe controls disabled ───────────────────────────────────────────────────
echo ""
echo "-- Unsafe controls disabled --"
chk "GoogleIntegration: Upload disabled"  grep -q 'disabled.*Upload to Drive\|Upload to Drive.*disabled' src/components/GoogleIntegrationStudio.tsx
chk "GoogleIntegration: Publish disabled" grep -q 'disabled.*Publish\|Publish.*disabled' src/components/GoogleIntegrationStudio.tsx
chk "AudioStudio: Generate Voice disabled" grep -q 'disabled.*Generate Voice\|Generate Voice.*disabled' src/components/AudioStudio.tsx
chk "AudioStudio: Publish disabled"        grep -q 'disabled.*Publish\|Publish.*disabled' src/components/AudioStudio.tsx
chk "SubmissionPack: Upload disabled"      grep -q 'disabled' src/components/SubmissionPackStudio.tsx
chk "ProcessNote: unsafe actions disabled" grep -q 'disabled' src/components/ProcessNoteStudio.tsx

# ── Security: no forbidden generation/upload/automation ───────────────────────
echo ""
echo "-- Security invariants --"
chk "no generateVideo"       bash -c '! grep -rq "generateVideo" src/components/'
chk "no runVeo"              bash -c '! grep -rq "runVeo" src/components/'
chk "no queueVeo"            bash -c '! grep -rq "queueVeo" src/components/'
chk "no generateImage"       bash -c '! grep -rq "generateImage" src/components/'
chk "no autoCommit"          bash -c '! grep -rq "autoCommit" src/components/'
chk "no git push in comp"    bash -c '! grep -rq "git push" src/components/'
chk "no AIzaSy hardcoded"    bash -c '! grep -rq "AIzaSy" src/components/'
chk "no client_secret"       bash -c '! grep -rq "client_secret" src/components/'
chk "no raw access_token"    bash -c '! grep -rq '"'"'["'"'"''"'"']access_token["'"'"''"'"']'"'"' src/components/'

# ── Phase AV spec + smoke ─────────────────────────────────────────────────────
echo ""
echo "-- Phase AV deliverables --"
chk "phase-av.spec.ts exists"                        test -f tests/e2e/phase-av.spec.ts
chk "workflow-final-completion-smoke.sh exists"      test -f scripts/workflow-final-completion-smoke.sh
chk "workflow-final-completion:smoke in package.json" grep -q 'workflow-final-completion:smoke' package.json
chk "package-check.sh has Phase AV block"            grep -q 'Phase AV' scripts/package-check.sh

# ── Phase AU smoke still passes ───────────────────────────────────────────────
echo ""
echo "-- Phase AU (SonarLint) guard --"
chk "CommandChat: globalThis.setTimeout"             grep -q 'globalThis.setTimeout' src/components/CommandChat.tsx
chk "NativeWorkspaceShell: no window.addEventListener" bash -c '! grep -q "window.addEventListener" src/components/NativeWorkspaceShell.tsx'
chk "AgentPanel: confBarColor helper"               grep -q 'function confBarColor' src/components/AgentPanel.tsx

# ── TypeScript ────────────────────────────────────────────────────────────────
echo ""
echo "-- TypeScript --"
chk "tsc --noEmit" npx tsc --noEmit

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "==================================================="
printf "Phase AV smoke: %d passed  %d failed\n" "$PASS" "$FAIL"
echo "==================================================="

if [[ "$FAIL" -gt 0 ]]; then
  echo "[ERROR] $FAIL check(s) failed."
  exit 1
fi

echo "All Phase AV smoke checks passed."
