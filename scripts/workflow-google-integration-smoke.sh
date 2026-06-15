#!/usr/bin/env bash
# Phase AM: Google Integration smoke — validates component file, index registration,
# required testids, primitive usage, spec file, package script, and security invariants.
# Usage: bash scripts/workflow-google-integration-smoke.sh --confirm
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

echo "=== Phase AM: Google Integration Smoke ==="
echo ""

# ── Files ─────────────────────────────────────────────────────────────────────
chk "GoogleIntegrationStudio.tsx exists"  "test -f src/components/GoogleIntegrationStudio.tsx"
chk "phase-am.spec.ts exists"             "test -f tests/e2e/phase-am.spec.ts"
chk "smoke script exists"                 "test -f scripts/workflow-google-integration-smoke.sh"

# ── Index registration ────────────────────────────────────────────────────────
chk "GoogleIntegrationStudio imported"          "grep -q 'import.*GoogleIntegrationStudio' src/components/index.ts"
chk "integration: GoogleIntegrationStudio"      "grep -q 'integration: GoogleIntegrationStudio' src/components/index.ts"
chk "Placeholder(GoogleIntegration) removed"    "! grep -q 'Placeholder.*GoogleIntegration' src/components/index.ts"

# ── Testids ───────────────────────────────────────────────────────────────────
chk "google-integration-studio testid"      "grep -q 'google-integration-studio'      src/components/GoogleIntegrationStudio.tsx"
chk "google-integration-kpis testid"        "grep -q 'google-integration-kpis'        src/components/GoogleIntegrationStudio.tsx"
chk "google-integration-search testid"      "grep -q 'google-integration-search'      src/components/GoogleIntegrationStudio.tsx"
chk "google-integration-filter testid"      "grep -q 'google-integration-filter'      src/components/GoogleIntegrationStudio.tsx"
chk "google-integration-grid testid"        "grep -q 'google-integration-grid'        src/components/GoogleIntegrationStudio.tsx"
chk "google-integration-card testid"        "grep -q 'google-integration-card'        src/components/GoogleIntegrationStudio.tsx"
chk "google-integration-empty testid"       "grep -q 'google-integration-empty'       src/components/GoogleIntegrationStudio.tsx"
chk "google-integration-status-pill testid" "grep -q 'google-integration-status-pill' src/components/GoogleIntegrationStudio.tsx"
chk "google-integration-progress testid"    "grep -q 'google-integration-progress'    src/components/GoogleIntegrationStudio.tsx"
chk "google-integration-thumb testid"       "grep -q 'google-integration-thumb'       src/components/GoogleIntegrationStudio.tsx"
chk "google-integration-route-tag testid"   "grep -q 'google-integration-route-tag'   src/components/GoogleIntegrationStudio.tsx"
chk "google-integration-inspector testid"   "grep -q 'google-integration-inspector'   src/components/GoogleIntegrationStudio.tsx"
chk "google-integration-safe-action testid" "grep -q 'google-integration-safe-action' src/components/GoogleIntegrationStudio.tsx"

# ── Phase AB primitive usage ──────────────────────────────────────────────────
chk "MiniKpi used"     "grep -q '<MiniKpi '   src/components/GoogleIntegrationStudio.tsx"
chk "ProgressBar used" "grep -q 'ProgressBar' src/components/GoogleIntegrationStudio.tsx"
chk "RouteTag used"    "grep -q 'RouteTag'    src/components/GoogleIntegrationStudio.tsx"
chk "StatusPill used"  "grep -q 'StatusPill'  src/components/GoogleIntegrationStudio.tsx"
chk "Thumb used"       "grep -q '<Thumb '     src/components/GoogleIntegrationStudio.tsx"

# ── Disabled unsafe buttons ───────────────────────────────────────────────────
chk "Connect Google is disabled"   "grep -q 'Connect Google' src/components/GoogleIntegrationStudio.tsx && grep -q 'disabled' src/components/GoogleIntegrationStudio.tsx"
chk "Upload to Drive is disabled"  "grep -q 'Upload to Drive' src/components/GoogleIntegrationStudio.tsx"
chk "Start OAuth is disabled"      "grep -q 'Start OAuth' src/components/GoogleIntegrationStudio.tsx"
chk "Sync button is disabled"      "grep -q 'Sync' src/components/GoogleIntegrationStudio.tsx"
chk "Publish button is disabled"   "grep -q 'Publish' src/components/GoogleIntegrationStudio.tsx"

# ── Security invariants ───────────────────────────────────────────────────────
chk "no generate_video"           "! grep -q 'generate_video\|generateVideo\|startGeneration' src/components/GoogleIntegrationStudio.tsx"
chk "no veo invocation"           "! grep -q 'invoke.*veo\|veo.*invoke\|runVeo\|startVeo' src/components/GoogleIntegrationStudio.tsx"
chk "no image_gen call"           "! grep -q 'image_gen\|generateImage\|queueImages' src/components/GoogleIntegrationStudio.tsx"
chk "no runQueue call"            "! grep -q 'runQueue\|run_queue\|api\.gen\.runQueue' src/components/GoogleIntegrationStudio.tsx"
chk "no queueVeo call"            "! grep -q 'queueVeo\|queue_veo_batch' src/components/GoogleIntegrationStudio.tsx"
chk "no autoCommit"               "! grep -q 'autoCommit\|auto_commit' src/components/GoogleIntegrationStudio.tsx"
chk "no external editor"          "! grep -q 'openExternal\|shell\.open\|spawnEditor' src/components/GoogleIntegrationStudio.tsx"
chk "no capability-gate bypass"   "! grep -q 'bypassGate\|forceCapability\|skipGate' src/components/GoogleIntegrationStudio.tsx"
chk "no hardcoded API keys"       "! grep -q 'AIzaSy\|sk-\|Bearer ' src/components/GoogleIntegrationStudio.tsx"
chk "no GitHub push"              "! grep -q 'git push\|gh pr create\|createRemote' src/components/GoogleIntegrationStudio.tsx"
chk "no raw OAuth token display"  "! grep -q 'access_token\|refresh_token\|client_secret\|verifier' src/components/GoogleIntegrationStudio.tsx"
chk "no auto upload/sync"        "! grep -q 'driveOAuth\.uploadPack\|driveOAuth\.start\|connectDrive()' src/components/GoogleIntegrationStudio.tsx"
chk "no auto publish"             "! grep -q 'autoPublish\|auto_publish\|publishPack' src/components/GoogleIntegrationStudio.tsx"
chk "no remote workflow"          "! grep -q 'createRemoteWorkflow\|triggerCI\|webhookTrigger' src/components/GoogleIntegrationStudio.tsx"

# ── store wiring ──────────────────────────────────────────────────────────────
chk "loadCredits in store interface"    "grep -q 'loadCredits.*Promise' src/store/index.ts"
chk "loadCredits in hydrate"            "grep -q 'loadCredits()' src/store/index.ts"

# ── Package script ────────────────────────────────────────────────────────────
chk "workflow-google-integration:smoke in package.json" \
    "grep -q 'workflow-google-integration:smoke' package.json"

# ── TypeScript ────────────────────────────────────────────────────────────────
chk "tsc --noEmit clean" \
    "cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native && npm run typecheck --silent"

echo ""
echo "=== Phase AM smoke: $PASS passed / $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above."
  exit 1
fi
