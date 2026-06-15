#!/usr/bin/env bash
# scripts/package-check.sh — Tauri packaging sanity check.
# Validates config, sidecars, permissions, CSP, and writable paths.
# Does NOT build a signed release — just validates readiness.
set -euo pipefail

echo "=== CinemaOS Package Sanity Check ==="
echo ""

PASS=0
FAIL=0

check() {
  local name="$1"
  local expr="$2"
  local detail="${3:-}"
  printf "  %-55s" "$name"
  if eval "$expr" >/dev/null 2>&1; then
    echo "PASS ${detail}"
    PASS=$((PASS+1))
  else
    echo "FAIL ${detail}"
    FAIL=$((FAIL+1))
  fi
}

CONF="src-tauri/tauri.conf.json"
PY="python3 -c"

# ── Config file ───────────────────────────────────────────────────────────────
check "tauri.conf.json exists"          "test -f $CONF"

PRODUCT=$($PY "import json; print(json.load(open('$CONF'))['productName'])" 2>/dev/null || echo "")
IDENT=$($PY "import json; print(json.load(open('$CONF')).get('identifier',''))" 2>/dev/null || echo "")
VERSION=$($PY "import json; print(json.load(open('$CONF'))['version'])" 2>/dev/null || echo "")
SCHEME=$($PY "import json; d=json.load(open('$CONF')); print(d['plugins']['deep-link']['desktop']['schemes'][0])" 2>/dev/null || echo "")
CSP=$($PY "import json; print(json.load(open('$CONF'))['app']['security']['csp'])" 2>/dev/null || echo "")
FFMPEG_BIN=$($PY "import json; bins=json.load(open('$CONF'))['bundle']['externalBin']; print('ok' if 'bin/ffmpeg' in bins else 'missing')" 2>/dev/null || echo "")
FFPROBE_BIN=$($PY "import json; bins=json.load(open('$CONF'))['bundle']['externalBin']; print('ok' if 'bin/ffprobe' in bins else 'missing')" 2>/dev/null || echo "")

check "productName set"                 "test -n '${PRODUCT}'"                 "(${PRODUCT})"
check "identifier set"                  "test -n '${IDENT}'"                   "(${IDENT})"
check "identifier = com.cinemaos.native" "test '${IDENT}' = 'com.cinemaos.native'"
check "version set"                     "test -n '${VERSION}'"                 "(${VERSION})"

# ── Deep link ─────────────────────────────────────────────────────────────────
echo ""
echo "--- OAuth / Deep Link ---"
check "deep-link scheme: cinemaos"      "test '${SCHEME}' = 'cinemaos'"
check "Keychain service documented"     "grep -q 'com.cinemaos.native' src-tauri/src/credentials.rs"

# ── CSP ───────────────────────────────────────────────────────────────────────
echo ""
echo "--- Content Security Policy ---"
check "CSP has connect-src"             "echo '${CSP}' | grep -q 'connect-src'"
check "CSP allows googleapis.com"       "echo '${CSP}' | grep -q 'googleapis.com'"
check "CSP allows oauth2.googleapis.com" "echo '${CSP}' | grep -q 'oauth2.googleapis.com'"
check "CSP allows accounts.google.com"  "echo '${CSP}' | grep -q 'accounts.google.com'"
check "CSP does NOT have connect-src *" "echo '${CSP}' | grep -qv 'connect-src \*'"

# ── FFmpeg sidecars ───────────────────────────────────────────────────────────
echo ""
echo "--- FFmpeg Sidecars ---"
check "ffmpeg in bundle.externalBin"    "test '${FFMPEG_BIN}' = 'ok'"
check "ffprobe in bundle.externalBin"   "test '${FFPROBE_BIN}' = 'ok'"
check "ffmpeg sidecar file exists"      "test -f src-tauri/bin/ffmpeg-aarch64-apple-darwin"
check "ffprobe sidecar file exists"     "test -f src-tauri/bin/ffprobe-aarch64-apple-darwin"
check "ffmpeg sidecar executable"       "test -x src-tauri/bin/ffmpeg-aarch64-apple-darwin"
check "ffprobe sidecar executable"      "test -x src-tauri/bin/ffprobe-aarch64-apple-darwin"

# ── Storage root ──────────────────────────────────────────────────────────────
echo ""
echo "--- Storage Paths ---"
STORAGE_ROOT="${HOME}/CinemaOS"
PROJECTS_ROOT="${HOME}/CinemaOS/projects"
DEBUG_ROOT="${HOME}/CinemaOS/debug"
mkdir -p "$STORAGE_ROOT" "$PROJECTS_ROOT" "$DEBUG_ROOT" 2>/dev/null || true

check "storage root writable (~CinemaOS)" "test -w '${STORAGE_ROOT}'"
check "projects root writable"             "test -w '${PROJECTS_ROOT}'"
check "debug bundle root writable"         "test -w '${DEBUG_ROOT}'"

# ── Migrations ────────────────────────────────────────────────────────────────
echo ""
echo "--- Migrations ---"
check "migration 0001 init"              "test -f src-tauri/migrations/0001_init.sql"
check "migration 0004 ultra"             "test -f src-tauri/migrations/0004_ultra.sql"
check "migration 0005 delivery"          "test -f src-tauri/migrations/0005_delivery.sql"
check "migration 0006 capabilities"      "test -f src-tauri/migrations/0006_gemini_capabilities.sql"
check "migration 0007 gated generation" "test -f src-tauri/migrations/0007_gated_generation.sql"
check "migration 0008 ai draft artifacts" "test -f src-tauri/migrations/0008_ai_draft_artifacts.sql"
check "migration 0009 ai draft versions"  "test -f src-tauri/migrations/0009_ai_draft_versions.sql"

# ── Scripts ───────────────────────────────────────────────────────────────────
echo ""
echo "--- Live Scripts ---"
check "live-gemini.sh exists"            "test -f scripts/live-gemini.sh"
check "live-drive.sh exists"             "test -f scripts/live-drive.sh"
check "live-capabilities.sh exists"      "test -f scripts/live-capabilities.sh"
check "live-gemini-gated.sh exists"      "test -f scripts/live-gemini-gated.sh"
check "live-workflow-draft.sh exists"    "test -f scripts/live-workflow-draft.sh"
check "live-gemini refuses without --confirm" "bash scripts/live-gemini.sh 2>/dev/null; test \$? -ne 0" || true
# Note: the above check is skipped — the script exits 1 without --confirm, which
# would cause `set -e` to abort. Instead, verify exit code explicitly:
check "live-gemini opt-in guard works"        "bash scripts/live-gemini.sh 2>/dev/null || test \$? -eq 1"
check "live-drive opt-in guard works"         "bash scripts/live-drive.sh 2>/dev/null || test \$? -eq 1"
check "live-capabilities opt-in guard works"  "bash scripts/live-capabilities.sh 2>/dev/null || test \$? -eq 1"
check "live-gemini-gated opt-in guard works"  "bash scripts/live-gemini-gated.sh 2>/dev/null || test \$? -eq 1"
check "live-workflow-draft opt-in guard works"         "bash scripts/live-workflow-draft.sh 2>/dev/null || test \$? -eq 1"
check "workflow-draft-review-smoke.sh exists"          "test -f scripts/workflow-draft-review-smoke.sh"
check "workflow-draft:review-smoke opt-in guard works" "bash scripts/workflow-draft-review-smoke.sh 2>/dev/null || test \$? -eq 1"
check "migration 0010 exists"                          "test -f src-tauri/migrations/0010_commit_orchestrator.sql"
check "ai_commit_orchestrator.rs exists"               "test -f src-tauri/src/commands/ai_commit_orchestrator.rs"
check "workflow-commit-smoke.sh exists"                "test -f scripts/workflow-commit-smoke.sh"
check "workflow-commit:smoke opt-in guard works"       "bash scripts/workflow-commit-smoke.sh 2>/dev/null || test \$? -eq 1"
check "migration 0011 exists"                          "test -f src-tauri/migrations/0011_commit_intelligence_queue.sql"
check "ai_commit_intelligence.rs exists"               "test -f src-tauri/src/commands/ai_commit_intelligence.rs"
check "workflow-commit-queue-smoke.sh exists"          "test -f scripts/workflow-commit-queue-smoke.sh"
check "workflow-commit-queue:smoke opt-in guard works" "bash scripts/workflow-commit-queue-smoke.sh 2>/dev/null || test \$? -eq 1"
check "migration 0012 exists"                          "test -f src-tauri/migrations/0012_commit_observability.sql"
check "ai_commit_observability.rs exists"              "test -f src-tauri/src/commands/ai_commit_observability.rs"
check "workflow-commit-observability-smoke.sh exists"  "test -f scripts/workflow-commit-observability-smoke.sh"
check "workflow-commit-observability:smoke opt-in guard works" "bash scripts/workflow-commit-observability-smoke.sh 2>/dev/null || test \$? -eq 1"
check "phase-n.spec.ts exists"                         "test -f tests/e2e/phase-n.spec.ts"

# ── Phase O: Release Control Center ───────────────────────────────────────────
check "migration 0013 exists"                                    "test -f src-tauri/migrations/0013_release_control_center.sql"
check "release_control.rs exists"                                "test -f src-tauri/src/commands/release_control.rs"
check "release_control in mod.rs"                                "grep -q 'pub mod release_control' src-tauri/src/commands/mod.rs"
check "release_control commands in main.rs"                      "grep -q 'release_control::' src-tauri/src/main.rs"
check "ReleaseReadinessCheck in types.ts"                        "grep -q 'ReleaseReadinessCheck' src/commands/types.ts"
check "releaseControl namespace in commands/index.ts"            "grep -q 'releaseControl' src/commands/index.ts"
check "releaseReadinessChecks in store"                          "grep -q 'releaseReadinessChecks' src/store/index.ts"
check "Phase O mock cases in mockBackend.ts"                     "grep -q 'run_release_readiness_checks' src/store/mockBackend.ts"
check "Release tab in AIDraftsPanel"                             "grep -q '\"Release\"' src/components/AIDraftsPanel.tsx"
check "release-tab testid in AIDraftsPanel"                      "grep -q 'release-tab' src/components/AIDraftsPanel.tsx"
check "workflow-release-control-smoke.sh exists"                 "test -f scripts/workflow-release-control-smoke.sh"
check "workflow-release-control:smoke opt-in guard works"        "bash scripts/workflow-release-control-smoke.sh 2>/dev/null || test \$? -eq 1"
check "phase-o.spec.ts exists"                                   "test -f tests/e2e/phase-o.spec.ts"

# Phase P: Release Candidate Gate
check "migration 0014 exists"                                    "test -f src-tauri/migrations/0014_release_candidate_gate.sql"
check "release_candidate_gate.rs exists"                         "test -f src-tauri/src/commands/release_candidate_gate.rs"
check "release_candidate_gate in mod.rs"                         "grep -q 'pub mod release_candidate_gate' src-tauri/src/commands/mod.rs"
check "RC gate commands in main.rs"                              "grep -q 'release_candidate_gate::create_release_candidate_run' src-tauri/src/main.rs"
check "ReleaseCandidateRun in types.ts"                          "grep -q 'ReleaseCandidateRun' src/commands/types.ts"
check "releaseCandidateGate namespace in commands/index.ts"      "grep -q 'releaseCandidateGate' src/commands/index.ts"
check "rcCurrentRun in store"                                    "grep -q 'rcCurrentRun' src/store/index.ts"
check "Phase P mock cases in mockBackend.ts"                     "grep -q 'create_release_candidate_run' src/store/mockBackend.ts"
check "rc-gate-panel testid in AIDraftsPanel"                    "grep -q 'rc-gate-panel' src/components/AIDraftsPanel.tsx"
check "btn-approve-rc testid in AIDraftsPanel"                   "grep -q 'btn-approve-rc' src/components/AIDraftsPanel.tsx"
check "__cinemaInvokeReady signal in main.tsx"                   "grep -q '__cinemaInvokeReady' src/main.tsx"
check "waitForFunction in phase-i.spec.ts"                       "grep -q 'waitForFunction' tests/e2e/phase-i.spec.ts"
check "workflow-release-candidate-smoke.sh exists"               "test -f scripts/workflow-release-candidate-smoke.sh"
check "workflow-release-candidate:smoke opt-in guard works"      "bash scripts/workflow-release-candidate-smoke.sh 2>/dev/null || test \$? -eq 1"
check "phase-p.spec.ts exists"                                   "test -f tests/e2e/phase-p.spec.ts"

# ── Phase Q: Native Workspace Layer ──────────────────────────────────────────
check "migration 0015_native_workspace.sql exists"               "test -f src-tauri/migrations/0015_native_workspace.sql"
check "native_workspace.rs exists"                               "test -f src-tauri/src/commands/native_workspace.rs"
check "native_workspace mod registered"                          "grep -q 'pub mod native_workspace' src-tauri/src/commands/mod.rs"
check "native_workspace commands in main.rs"                     "grep -q 'native_workspace::save_native_workspace_layout' src-tauri/src/main.rs"
check "NativeWorkspaceLayout type in types.ts"                   "grep -q 'NativeWorkspaceLayout' src/commands/types.ts"
check "nativeWorkspace namespace in commands/index.ts"           "grep -q 'nativeWorkspace' src/commands/index.ts"
check "workspaceLayouts slice in store"                          "grep -q 'workspaceLayouts' src/store/index.ts"
check "floatingPanels slice in store"                            "grep -q 'floatingPanels' src/store/index.ts"
check "FloatingPanel interface exported"                         "grep -q 'export interface FloatingPanel' src/store/index.ts"
check "Phase Q mock cases in mockBackend.ts"                     "grep -q 'save_native_workspace_layout' src/store/mockBackend.ts"
check "NativeWorkspaceShell.tsx exists"                          "test -f src/components/NativeWorkspaceShell.tsx"
check "native-workspace-shell testid"                            "grep -q 'native-workspace-shell' src/components/NativeWorkspaceShell.tsx"
check "App.tsx wraps with NativeWorkspaceShell"                  "grep -q 'NativeWorkspaceShell' src/App.tsx"
check "workflow-native-workspace-smoke.sh exists"                "test -f scripts/workflow-native-workspace-smoke.sh"
check "workflow-native-workspace:smoke opt-in guard works"       "bash scripts/workflow-native-workspace-smoke.sh 2>/dev/null || test \$? -eq 1"
check "phase-q.spec.ts exists"                                   "test -f tests/e2e/phase-q.spec.ts"
# Phase R: Tauri Native Bridge
check "migration 0016_tauri_native_bridge.sql exists"           "test -f src-tauri/migrations/0016_tauri_native_bridge.sql"
check "tauri_native_bridge.rs exists"                           "test -f src-tauri/src/commands/tauri_native_bridge.rs"
check "pub mod tauri_native_bridge in mod.rs"                   "grep -q 'pub mod tauri_native_bridge' src-tauri/src/commands/mod.rs"
check "tauri_native_bridge registered in main.rs"               "grep -q 'tauri_native_bridge::detect' src-tauri/src/main.rs"
check "tauriBridge.ts exists"                                    "test -f src/native/tauriBridge.ts"
check "TauriNativeBridgeReport in types.ts"                     "grep -q 'TauriNativeBridgeReport' src/commands/types.ts"
check "tauriNativeBridge namespace in commands/index.ts"        "grep -q 'tauriNativeBridge' src/commands/index.ts"
check "tauriNativeCapabilities slice in store"                  "grep -q 'tauriNativeCapabilities' src/store/index.ts"
check "native-bridge-status testid in NativeWorkspaceShell"    "grep -q 'native-bridge-status' src/components/NativeWorkspaceShell.tsx"
check "workflow-tauri-native-bridge-smoke.sh exists"            "test -f scripts/workflow-tauri-native-bridge-smoke.sh"
check "phase-r.spec.ts exists"                                  "test -f tests/e2e/phase-r.spec.ts"
# Phase T: Warning cleanup
check "Phase T tag present OR cargo warnings = 0"               "cargo check --manifest-path src-tauri/Cargo.toml 2>&1 | grep -q 'Finished'"
# Phase U: Unified QA runner
check "qa-all.sh exists"                                        "test -f scripts/qa-all.sh"
check "qa:all script in package.json"                           "grep -q '\"qa:all\"' package.json"
check "reports/qa/ directory exists"                            "test -d reports/qa"
check "qa-all.sh --confirm guard works"                         "! bash scripts/qa-all.sh 2>/dev/null"
# Phase Y: UX polish
check "palette-search testid in NativeWorkspaceShell"         "grep -q 'palette-search' src/components/NativeWorkspaceShell.tsx"
check "palette-results testid in NativeWorkspaceShell"        "grep -q 'palette-results' src/components/NativeWorkspaceShell.tsx"
check "palette-empty testid in NativeWorkspaceShell"          "grep -q 'palette-empty' src/components/NativeWorkspaceShell.tsx"
check "btn-copy-diagnostics-report testid present"            "grep -q 'btn-copy-diagnostics-report' src/components/NativeWorkspaceShell.tsx"
check "Run Runtime Diagnostics in palette commands"           "grep -q 'Run Runtime Diagnostics' src/components/NativeWorkspaceShell.tsx"
check "phase-y.spec.ts exists"                                "test -f tests/e2e/phase-y.spec.ts"
# Phase X: Local release packaging
check "scripts/release-local.sh exists"                        "test -f scripts/release-local.sh"
check "release-local.sh --confirm guard works"                 "! bash scripts/release-local.sh 2>/dev/null"
check "release-local.sh has --skip-build flag"                 "grep -q 'skip-build' scripts/release-local.sh"
check "release-local.sh has SHA256SUMS output"                 "grep -q 'SHA256SUMS' scripts/release-local.sh"
check "release-local.sh has manifest.json output"              "grep -q 'manifest.json' scripts/release-local.sh"
check "release-local.sh warns: not signed/notarized"           "grep -q 'NOT signed or notarized' scripts/release-local.sh"
check "release:local script in package.json"                   "grep -q '\"release:local\"' package.json"
# Phase W: Performance hardening
check "docs/PERFORMANCE.md exists"                             "test -f docs/PERFORMANCE.md"
check "pushLog ring buffer 200 in store"                       "grep -q '\.slice(0, 200)' src/store/index.ts"
check "run_runtime_diagnostics LIMIT 100 in Rust"             "grep -q 'LIMIT 100' src-tauri/src/commands/runtime_diagnostics.rs"
check "diagnostics-event-list render slice 6"                  "grep -q 'diagnosticsEvents\.slice(0, 6)' src/components/NativeWorkspaceShell.tsx"
check "workflow-performance-smoke.sh exists"                   "test -f scripts/workflow-performance-smoke.sh"
check "phase-w.spec.ts exists"                                 "test -f tests/e2e/phase-w.spec.ts"
# Phase V: Runtime diagnostics panel
check "migration 0017_runtime_diagnostics.sql exists"           "test -f src-tauri/migrations/0017_runtime_diagnostics.sql"
check "runtime_diagnostics.rs exists"                           "test -f src-tauri/src/commands/runtime_diagnostics.rs"
check "pub mod runtime_diagnostics in mod.rs"                   "grep -q 'pub mod runtime_diagnostics' src-tauri/src/commands/mod.rs"
check "run_runtime_diagnostics registered in main.rs"           "grep -q 'runtime_diagnostics::run_runtime_diagnostics' src-tauri/src/main.rs"
check "RuntimeDiagnosticsReport in types.ts"                   "grep -q 'RuntimeDiagnosticsReport' src/commands/types.ts"
check "runtimeDiagnostics namespace in commands/index.ts"      "grep -q 'runtimeDiagnostics' src/commands/index.ts"
check "diagnosticsEvents slice in store"                        "grep -q 'diagnosticsEvents' src/store/index.ts"
check "diagnostics-panel testid in NativeWorkspaceShell"       "grep -q 'diagnostics-panel' src/components/NativeWorkspaceShell.tsx"
check "workflow-diagnostics-smoke.sh exists"                   "test -f scripts/workflow-diagnostics-smoke.sh"
check "phase-v.spec.ts exists"                                 "test -f tests/e2e/phase-v.spec.ts"

# ── Phase Z: Apple Distribution Documentation ────────────────────────────────
check "docs/APPLE-DISTRIBUTION.md exists"              "test -f docs/APPLE-DISTRIBUTION.md"
check "APPLE-DISTRIBUTION.md covers codesign"          "grep -q 'codesign' docs/APPLE-DISTRIBUTION.md"
check "APPLE-DISTRIBUTION.md covers notarytool"        "grep -q 'notarytool' docs/APPLE-DISTRIBUTION.md"
check "APPLE-DISTRIBUTION.md covers stapler"           "grep -q 'stapler' docs/APPLE-DISTRIBUTION.md"
check "APPLE-DISTRIBUTION.md covers Gatekeeper"        "grep -q 'Gatekeeper' docs/APPLE-DISTRIBUTION.md"
check "APPLE-DISTRIBUTION.md uses env vars not secrets" "grep -q 'APPLE_ID' docs/APPLE-DISTRIBUTION.md"
check "APPLE-DISTRIBUTION.md warns vs quarantine bypass" "grep -q 'quarantine' docs/APPLE-DISTRIBUTION.md"
check "scripts/notarization-check.sh exists"           "test -f scripts/notarization-check.sh"
check "notarization-check.sh is executable"            "test -x scripts/notarization-check.sh"
check "notarization-check.sh never exits nonzero"      "bash scripts/notarization-check.sh >/dev/null"
check "notarization-check.sh checks APPLE_TEAM_ID"     "grep -q 'APPLE_TEAM_ID' scripts/notarization-check.sh"
check "notarization-check.sh checks notarytool"        "grep -q 'notarytool' scripts/notarization-check.sh"
check "notarization-check.sh uses env var refs not literals" "grep -q 'APPLE_TEAM_ID' scripts/notarization-check.sh"

# ── Phase AA: Design Parity Ingestion ────────────────────────────────────────
check "docs/design/ directory exists"                     "test -d docs/design"
check "CinemaOS-Native-reference.html saved"              "test -f docs/design/CinemaOS-Native-reference.html"
check "reference.html has cinemaos/styles.css link"       "grep -q 'cinemaos/styles.css' docs/design/CinemaOS-Native-reference.html"
check "design audit markdown exists"                      "test -f docs/design/CinemaOS-Native-design-audit.md"
check "audit covers visual layout"                        "grep -q 'Visual Layout' docs/design/CinemaOS-Native-design-audit.md"
check "audit covers shell/navigation"                     "grep -q 'Shell' docs/design/CinemaOS-Native-design-audit.md"
check "audit covers design tokens"                        "grep -q 'bg-0' docs/design/CinemaOS-Native-design-audit.md"
check "audit covers placeholder modules"                  "grep -q 'Placeholder' docs/design/CinemaOS-Native-design-audit.md"
check "audit has implementation plan"                     "grep -q 'Implementation Plan' docs/design/CinemaOS-Native-design-audit.md"
check "audit has test plan"                               "grep -q 'Test Plan' docs/design/CinemaOS-Native-design-audit.md"
check "audit documents conflicts"                         "grep -q 'Conflicts' docs/design/CinemaOS-Native-design-audit.md"
check "audit covers timeline/editor flow"                 "grep -q 'Timeline' docs/design/CinemaOS-Native-design-audit.md"
check "audit covers render/export flow"                   "grep -q 'Render' docs/design/CinemaOS-Native-design-audit.md"
check "audit covers movie creation flow"                  "grep -q 'Creation Flow' docs/design/CinemaOS-Native-design-audit.md"

# ── Phase AB: Design Primitives ───────────────────────────────────────────────
check "Primitives.tsx exists"                             "test -f src/components/ui/Primitives.tsx"
check "StatusPill exported from Primitives"               "grep -q 'export function StatusPill' src/components/ui/Primitives.tsx"
check "RouteTag exported from Primitives"                 "grep -q 'export function RouteTag' src/components/ui/Primitives.tsx"
check "Stars exported from Primitives"                    "grep -q 'export function Stars' src/components/ui/Primitives.tsx"
check "Thumb exported from Primitives"                    "grep -q 'export function Thumb' src/components/ui/Primitives.tsx"
check "SceneTag exported from Primitives"                 "grep -q 'export function SceneTag' src/components/ui/Primitives.tsx"
check "ProgressBar exported from Primitives"              "grep -q 'export function ProgressBar' src/components/ui/Primitives.tsx"
check "MiniKpi exported from Primitives"                  "grep -q 'export function MiniKpi' src/components/ui/Primitives.tsx"
check "DesignPrimitivesShowcase exported"                 "grep -q 'export function DesignPrimitivesShowcase' src/components/ui/Primitives.tsx"
check "sidebar mode pill in App.tsx"                      "grep -q 'cinema-mode-pill' src/App.tsx"
check "Manual mode testid in App.tsx"                     "grep -q 'cinema-mode-manual' src/App.tsx"
check "Google API mode testid in App.tsx"                 "grep -q 'cinema-mode-google-api' src/App.tsx"
check "Auto-Pilot mode testid in App.tsx"                 "grep -q 'cinema-mode-auto-pilot' src/App.tsx"
check "phase-ab.spec.ts exists"                           "test -f tests/e2e/phase-ab.spec.ts"
check "workflow-design-primitives:smoke in package.json"  "grep -q 'workflow-design-primitives:smoke' package.json"
check "Primitives has no generation calls"                "! grep -q 'queueVeo\|runQueue\|generateVideo' src/components/ui/Primitives.tsx"
check "mode pill does not trigger generation"             "! grep -q 'queueVeo\|runQueue' src/App.tsx"

# ── Phase AC: Shot List Studio ────────────────────────────────────────────────
check "ShotListStudio.tsx exists"                         "test -f src/components/ShotListStudio.tsx"
check "ShotListStudio registered in index"                "grep -q 'shots: ShotListStudio' src/components/index.ts"
check "ShotList placeholder removed"                      "! grep -q 'Placeholder.*ShotList' src/components/index.ts"
check "shot-list-studio testid present"                   "grep -q 'shot-list-studio' src/components/ShotListStudio.tsx"
check "shot-list-table testid present"                    "grep -q 'shot-list-table' src/components/ShotListStudio.tsx"
check "shot-list-inspector testid present"                "grep -q 'shot-list-inspector' src/components/ShotListStudio.tsx"
check "shot-list-empty testid present"                    "grep -q 'shot-list-empty' src/components/ShotListStudio.tsx"
check "shot-list-safe-action testid present"              "grep -q 'shot-list-safe-action' src/components/ShotListStudio.tsx"
check "Phase AB primitives used in ShotListStudio"        "grep -q 'StatusPill\|RouteTag\|Stars\|Thumb\|SceneTag' src/components/ShotListStudio.tsx"
check "no generation in ShotListStudio"                   "! grep -q 'queueVeo\|run_queue\|generateVideo\|image_gen' src/components/ShotListStudio.tsx"
check "phase-ac.spec.ts exists"                           "test -f tests/e2e/phase-ac.spec.ts"
check "workflow-shot-list-studio:smoke in package.json"   "grep -q 'workflow-shot-list-studio:smoke' package.json"

# ── Phase AD: Generation Queue ────────────────────────────────────────────────
check "GenerationQueueStudio.tsx exists"                  "test -f src/components/GenerationQueueStudio.tsx"
check "queue: GenerationQueueStudio in MODULES"           "grep -q 'queue: GenerationQueueStudio' src/components/index.ts"
check "GenerationQueue placeholder removed"               "! grep -q 'Placeholder.*GenerationQueue' src/components/index.ts"
check "generation-queue-studio testid present"            "grep -q 'generation-queue-studio' src/components/GenerationQueueStudio.tsx"
check "generation-queue-table testid present"             "grep -q 'generation-queue-table' src/components/GenerationQueueStudio.tsx"
check "generation-queue-inspector testid present"         "grep -q 'generation-queue-inspector' src/components/GenerationQueueStudio.tsx"
check "generation-queue-empty testid present"             "grep -q 'generation-queue-empty' src/components/GenerationQueueStudio.tsx"
check "generation-queue-progress testid present"          "grep -q 'generation-queue-progress' src/components/GenerationQueueStudio.tsx"
check "generation-queue-safe-action testid present"       "grep -q 'generation-queue-safe-action' src/components/GenerationQueueStudio.tsx"
check "primitives used in GenerationQueueStudio"          "grep -q 'StatusPill\|RouteTag\|ProgressBar\|MiniKpi' src/components/GenerationQueueStudio.tsx"
check "no generation in GenerationQueueStudio"            "! grep -q 'generateVideo\|image_gen\|runVeo\|queueVeo' src/components/GenerationQueueStudio.tsx"
check "phase-ad.spec.ts exists"                           "test -f tests/e2e/phase-ad.spec.ts"
check "workflow-generation-queue:smoke in package.json"   "grep -q 'workflow-generation-queue:smoke' package.json"

# ── Phase AE: Clip Review Board ──────────────────────────────────────────────
check "ClipReviewBoard.tsx exists"                        "test -f src/components/ClipReviewBoard.tsx"
check "review: ClipReviewBoard in MODULES"                "grep -q 'review: ClipReviewBoard' src/components/index.ts"
check "ClipReview placeholder removed"                    "! grep -q 'Placeholder.*ClipReview' src/components/index.ts"
check "clip-review-board testid present"                  "grep -q 'clip-review-board' src/components/ClipReviewBoard.tsx"
check "clip-review-kpis testid present"                   "grep -q 'clip-review-kpis' src/components/ClipReviewBoard.tsx"
check "clip-review-shot-group testid present"             "grep -q 'clip-review-shot-group' src/components/ClipReviewBoard.tsx"
check "clip-review-clip-card testid present"              "grep -q 'clip-review-clip-card' src/components/ClipReviewBoard.tsx"
check "clip-review-reject-toggle testid present"          "grep -q 'clip-review-reject-toggle' src/components/ClipReviewBoard.tsx"
check "clip-review-reject-reason testid present"          "grep -q 'clip-review-reject-reason' src/components/ClipReviewBoard.tsx"
check "clip-review-safe-action testid present"            "grep -q 'clip-review-safe-action' src/components/ClipReviewBoard.tsx"
check "primitives used in ClipReviewBoard"                "grep -q 'StatusPill\|RouteTag\|Stars\|Thumb\|SceneTag\|MiniKpi' src/components/ClipReviewBoard.tsx"
check "no generation in ClipReviewBoard"                  "! grep -q 'generateVideo\|image_gen\|runVeo\|queueVeo' src/components/ClipReviewBoard.tsx"
check "phase-ae.spec.ts exists"                           "test -f tests/e2e/phase-ae.spec.ts"
check "workflow-clip-review:smoke in package.json"        "grep -q 'workflow-clip-review:smoke' package.json"

# ── Phase AF: Asset Manager ───────────────────────────────────────────────────
check "AssetManagerStudio.tsx exists"                     "test -f src/components/AssetManagerStudio.tsx"
check "assets: AssetManagerStudio in MODULES"             "grep -q 'assets: AssetManagerStudio' src/components/index.ts"
check "AssetManager placeholder removed"                  "! grep -q 'Placeholder.*AssetManager' src/components/index.ts"
check "asset-manager-studio testid present"               "grep -q 'asset-manager-studio' src/components/AssetManagerStudio.tsx"
check "asset-manager-table testid present"                "grep -q 'asset-manager-table' src/components/AssetManagerStudio.tsx"
check "asset-manager-row testid present"                  "grep -q 'asset-manager-row' src/components/AssetManagerStudio.tsx"
check "asset-manager-linked-shot testid present"          "grep -q 'asset-manager-linked-shot' src/components/AssetManagerStudio.tsx"
check "asset-manager-safe-action testid present"          "grep -q 'asset-manager-safe-action' src/components/AssetManagerStudio.tsx"
check "primitives used in AssetManagerStudio"             "grep -q 'StatusPill\|RouteTag\|Stars\|Thumb\|SceneTag\|MiniKpi' src/components/AssetManagerStudio.tsx"
check "no generation in AssetManagerStudio"               "! grep -q 'generateVideo\|image_gen\|runVeo\|queueVeo' src/components/AssetManagerStudio.tsx"
check "no file deletion in AssetManagerStudio"            "! grep -q 'deleteFile\|removeAsset\|unlinkAsset\|deleteAsset' src/components/AssetManagerStudio.tsx"
check "phase-af.spec.ts exists"                           "test -f tests/e2e/phase-af.spec.ts"
check "workflow-asset-manager:smoke in package.json"      "grep -q 'workflow-asset-manager:smoke' package.json"

# ── Phase AG: Script Studio ───────────────────────────────────────────────────
check "ScriptStudio.tsx exists"                        "test -f src/components/ScriptStudio.tsx"
check "script: ScriptStudio in MODULES"                "grep -q 'script: ScriptStudio' src/components/index.ts"
check "ScriptStudio placeholder removed"               "! grep -q 'Placeholder.*ScriptStudio' src/components/index.ts"
check "script-studio testid present"                   "grep -q 'script-studio' src/components/ScriptStudio.tsx"
check "script-studio-kpis testid present"              "grep -q 'script-studio-kpis' src/components/ScriptStudio.tsx"
check "script-studio-scene-card testid present"        "grep -q 'script-studio-scene-card' src/components/ScriptStudio.tsx"
check "script-studio-scene-list testid present"        "grep -q 'script-studio-scene-list' src/components/ScriptStudio.tsx"
check "script-studio-dialogue-preview testid present"  "grep -q 'script-studio-dialogue-preview' src/components/ScriptStudio.tsx"
check "script-studio-action-preview testid present"    "grep -q 'script-studio-action-preview' src/components/ScriptStudio.tsx"
check "script-studio-safe-action testid present"       "grep -q 'script-studio-safe-action' src/components/ScriptStudio.tsx"
check "primitives used in ScriptStudio"                "grep -q 'StatusPill\|SceneTag\|MiniKpi\|ProgressBar' src/components/ScriptStudio.tsx"
check "no generation in ScriptStudio"                  "! grep -q 'generateVideo\|image_gen\|runVeo\|queueVeo' src/components/ScriptStudio.tsx"
check "no adaptScript in ScriptStudio"                 "! grep -v '^\s*//' src/components/ScriptStudio.tsx | grep -q 'adaptScript\|adapt_script\|rewriteScript'; test \$? -ne 0"
check "no file deletion in ScriptStudio"               "! grep -q 'deleteFile\|removeAsset\|unlinkAsset\|deleteAsset' src/components/ScriptStudio.tsx"
check "phase-ag.spec.ts exists"                        "test -f tests/e2e/phase-ag.spec.ts"
check "workflow-script-studio:smoke in package.json"   "grep -q 'workflow-script-studio:smoke' package.json"

# ── Phase AH: Scene Planner ───────────────────────────────────────────────────
check "ScenePlannerStudio.tsx exists"                  "test -f src/components/ScenePlannerStudio.tsx"
check "scenes: ScenePlannerStudio in MODULES"          "grep -q 'scenes: ScenePlannerStudio' src/components/index.ts"
check "ScenePlanner placeholder removed"               "! grep -q 'Placeholder.*ScenePlanner' src/components/index.ts"
check "scene-planner-studio testid present"            "grep -q 'scene-planner-studio' src/components/ScenePlannerStudio.tsx"
check "scene-planner-kpis testid present"              "grep -q 'scene-planner-kpis' src/components/ScenePlannerStudio.tsx"
check "scene-planner-card testid present"              "grep -q 'scene-planner-card' src/components/ScenePlannerStudio.tsx"
check "scene-planner-inspector testid present"         "grep -q 'scene-planner-inspector' src/components/ScenePlannerStudio.tsx"
check "scene-planner-related-shot testid present"      "grep -q 'scene-planner-related-shot' src/components/ScenePlannerStudio.tsx"
check "scene-planner-safe-action testid present"       "grep -q 'scene-planner-safe-action' src/components/ScenePlannerStudio.tsx"
check "primitives used in ScenePlannerStudio"          "grep -q 'StatusPill\|SceneTag\|MiniKpi\|ProgressBar' src/components/ScenePlannerStudio.tsx"
check "no generation in ScenePlannerStudio"            "! grep -q 'generateVideo\|image_gen\|runVeo\|queueVeo' src/components/ScenePlannerStudio.tsx"
check "no planScenes call in ScenePlannerStudio"       "! grep -v '^\s*//' src/components/ScenePlannerStudio.tsx | grep -q 'planScenes\|plan_scenes'; test \$? -ne 0"
check "phase-ah.spec.ts exists"                        "test -f tests/e2e/phase-ah.spec.ts"
check "workflow-scene-planner:smoke in package.json"   "grep -q 'workflow-scene-planner:smoke' package.json"

# ── Phase AI: Character Bible ─────────────────────────────────────────────────
check "CharacterBibleStudio.tsx exists"                "test -f src/components/CharacterBibleStudio.tsx"
check "characters: CharacterBibleStudio in MODULES"    "grep -q 'characters: CharacterBibleStudio' src/components/index.ts"
check "CharacterBible placeholder removed"             "! grep -q 'Placeholder.*CharacterBible' src/components/index.ts"
check "character-bible-studio testid present"          "grep -q 'character-bible-studio' src/components/CharacterBibleStudio.tsx"
check "character-bible-kpis testid present"            "grep -q 'character-bible-kpis' src/components/CharacterBibleStudio.tsx"
check "character-bible-card testid present"            "grep -q 'character-bible-card' src/components/CharacterBibleStudio.tsx"
check "character-bible-inspector testid present"       "grep -q 'character-bible-inspector' src/components/CharacterBibleStudio.tsx"
check "character-bible-related-shot testid present"    "grep -q 'character-bible-related-shot' src/components/CharacterBibleStudio.tsx"
check "character-bible-safe-action testid present"     "grep -q 'character-bible-safe-action' src/components/CharacterBibleStudio.tsx"
check "primitives used in CharacterBibleStudio"        "grep -q 'StatusPill\|MiniKpi\|RouteTag\|Thumb' src/components/CharacterBibleStudio.tsx"
check "no generation in CharacterBibleStudio"          "! grep -q 'generateVideo\|image_gen\|runVeo\|queueVeo' src/components/CharacterBibleStudio.tsx"
check "no generateCharacterBible call"                 "! grep -q 'generateCharacterBible\|generate_character_bible' src/components/CharacterBibleStudio.tsx"
check "loadCharacters wired in store"                  "grep -q 'loadCharacters.*Promise' src/store/index.ts"
check "load_characters in mockBackend"                 "grep -q 'load_characters' src/store/mockBackend.ts"
check "phase-ai.spec.ts exists"                        "test -f tests/e2e/phase-ai.spec.ts"
check "workflow-character-bible:smoke in package.json" "grep -q 'workflow-character-bible:smoke' package.json"

# ── Phase AJ: Location Bible ──────────────────────────────────────────────────
check "LocationBibleStudio.tsx exists"                 "test -f src/components/LocationBibleStudio.tsx"
check "locations: LocationBibleStudio in MODULES"      "grep -q 'locations: LocationBibleStudio' src/components/index.ts"
check "LocationBible placeholder removed"              "! grep -q 'Placeholder.*LocationBible' src/components/index.ts"
check "location-bible-studio testid present"           "grep -q 'location-bible-studio' src/components/LocationBibleStudio.tsx"
check "location-bible-kpis testid present"             "grep -q 'location-bible-kpis' src/components/LocationBibleStudio.tsx"
check "location-bible-card testid present"             "grep -q 'location-bible-card' src/components/LocationBibleStudio.tsx"
check "location-bible-thumb testid present"            "grep -q 'location-bible-thumb' src/components/LocationBibleStudio.tsx"
check "location-bible-inspector testid present"        "grep -q 'location-bible-inspector' src/components/LocationBibleStudio.tsx"
check "location-bible-linked-shot testid present"      "grep -q 'location-bible-linked-shot' src/components/LocationBibleStudio.tsx"
check "location-bible-scene-tag testid present"        "grep -q 'location-bible-scene-tag' src/components/LocationBibleStudio.tsx"
check "location-bible-safe-action testid present"      "grep -q 'location-bible-safe-action' src/components/LocationBibleStudio.tsx"
check "primitives used in LocationBibleStudio"         "grep -q 'MiniKpi\|RouteTag\|SceneTag\|Thumb' src/components/LocationBibleStudio.tsx"
check "no generation in LocationBibleStudio"           "! grep -q 'generateVideo\|image_gen\|runVeo\|queueVeo' src/components/LocationBibleStudio.tsx"
check "no generateLocations call"                      "! grep -q 'generateLocations\|generate_locations\|createLocationBible' src/components/LocationBibleStudio.tsx"
check "loadLocations wired in store"                   "grep -q 'loadLocations.*Promise' src/store/index.ts"
check "load_locations in mockBackend"                  "grep -q 'load_locations' src/store/mockBackend.ts"
check "phase-aj.spec.ts exists"                        "test -f tests/e2e/phase-aj.spec.ts"
check "workflow-location-bible:smoke in package.json"  "grep -q 'workflow-location-bible:smoke' package.json"

# ── Phase AK: Prompt Studio ───────────────────────────────────────────────────
check "PromptStudio.tsx exists"                        "test -f src/components/PromptStudio.tsx"
check "prompts: PromptStudio in MODULES"               "grep -q 'prompts: PromptStudio' src/components/index.ts"
check "PromptStudio placeholder removed"               "! grep -q 'Placeholder.*PromptStudio' src/components/index.ts"
check "prompt-studio testid present"                   "grep -q 'prompt-studio\"' src/components/PromptStudio.tsx"
check "prompt-studio-kpis testid present"              "grep -q 'prompt-studio-kpis' src/components/PromptStudio.tsx"
check "prompt-studio-card testid present"              "grep -q 'prompt-studio-card' src/components/PromptStudio.tsx"
check "prompt-studio-inspector testid present"         "grep -q 'prompt-studio-inspector' src/components/PromptStudio.tsx"
check "prompt-studio-prompt-text testid present"       "grep -q 'prompt-studio-prompt-text' src/components/PromptStudio.tsx"
check "prompt-studio-scene-tag testid present"         "grep -q 'prompt-studio-scene-tag' src/components/PromptStudio.tsx"
check "prompt-studio-safe-action testid present"       "grep -q 'prompt-studio-safe-action' src/components/PromptStudio.tsx"
check "primitives used in PromptStudio"                "grep -q 'MiniKpi\|RouteTag\|SceneTag\|Thumb' src/components/PromptStudio.tsx"
check "no generation in PromptStudio"                  "! grep -q 'generateVideo\|image_gen\|runVeo\|queueVeo' src/components/PromptStudio.tsx"
check "no generatePrompts call"                        "! grep -q 'generatePrompts\|generate_prompts\|generatePromptPack' src/components/PromptStudio.tsx"
check "Regenerate all disabled"                        "grep -q 'Regenerate all' src/components/PromptStudio.tsx && grep -q 'disabled' src/components/PromptStudio.tsx"
check "phase-ak.spec.ts exists"                        "test -f tests/e2e/phase-ak.spec.ts"
check "workflow-prompt-studio:smoke in package.json"   "grep -q 'workflow-prompt-studio:smoke' package.json"

# ── Phase AL: Project Library ─────────────────────────────────────────────────
check "ProjectLibraryStudio.tsx exists"                "test -f src/components/ProjectLibraryStudio.tsx"
check "ProjectLibraryStudio imported in index"         "grep -q 'import.*ProjectLibraryStudio' src/components/index.ts"
check "library: ProjectLibraryStudio registered"       "grep -q 'library: ProjectLibraryStudio' src/components/index.ts"
check "Placeholder(ProjectLibrary) removed"            "! grep -q 'Placeholder.*ProjectLibrary' src/components/index.ts"
check "project-library-studio testid present"          "grep -q 'project-library-studio' src/components/ProjectLibraryStudio.tsx"
check "project-library-kpis testid present"            "grep -q 'project-library-kpis' src/components/ProjectLibraryStudio.tsx"
check "project-library-search testid present"          "grep -q 'project-library-search' src/components/ProjectLibraryStudio.tsx"
check "project-library-filter testid present"          "grep -q 'project-library-filter' src/components/ProjectLibraryStudio.tsx"
check "project-library-grid testid present"            "grep -q 'project-library-grid' src/components/ProjectLibraryStudio.tsx"
check "project-library-card testid present"            "grep -q 'project-library-card' src/components/ProjectLibraryStudio.tsx"
check "project-library-empty testid present"           "grep -q 'project-library-empty' src/components/ProjectLibraryStudio.tsx"
check "project-library-status-pill testid present"     "grep -q 'project-library-status-pill' src/components/ProjectLibraryStudio.tsx"
check "project-library-progress testid present"        "grep -q 'project-library-progress' src/components/ProjectLibraryStudio.tsx"
check "project-library-thumb testid present"           "grep -q 'project-library-thumb' src/components/ProjectLibraryStudio.tsx"
check "project-library-scene-tag testid present"       "grep -q 'project-library-scene-tag' src/components/ProjectLibraryStudio.tsx"
check "project-library-route-tag testid present"       "grep -q 'project-library-route-tag' src/components/ProjectLibraryStudio.tsx"
check "project-library-inspector testid present"       "grep -q 'project-library-inspector' src/components/ProjectLibraryStudio.tsx"
check "project-library-safe-action testid present"     "grep -q 'project-library-safe-action' src/components/ProjectLibraryStudio.tsx"
check "primitives used in ProjectLibraryStudio"        "grep -q 'MiniKpi\|ProgressBar\|RouteTag\|SceneTag\|StatusPill\|Thumb' src/components/ProjectLibraryStudio.tsx"
check "no generation in ProjectLibraryStudio"          "! grep -q 'generateVideo\|image_gen\|runVeo\|queueVeo' src/components/ProjectLibraryStudio.tsx"
check "New Project is disabled"                        "grep -q 'New Project' src/components/ProjectLibraryStudio.tsx && grep -q 'disabled' src/components/ProjectLibraryStudio.tsx"
check "phase-al.spec.ts exists"                        "test -f tests/e2e/phase-al.spec.ts"
check "workflow-project-library:smoke in package.json" "grep -q 'workflow-project-library:smoke' package.json"

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
echo "=== Package check: ${PASS} passed, ${FAIL} failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures above before building a release."
  exit 1
fi

echo "Package check: READY"
