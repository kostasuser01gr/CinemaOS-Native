# CinemaOS Native — Golden Master

## Current Golden Master State

| Field | Value |
|-------|-------|
| HEAD | `55c4a6e` |
| Tag | `phase-ax-release-candidate-lock` |
| Branch | `main` |
| Date | 2026-06-16 |
| Version | 0.50.0-gm.1 |
| Total E2E tests | 870 |
| Status | **LOCAL GOLDEN MASTER — DO NOT PUSH TO GITHUB** |

---

## Security Invariants (Hard Constraints)

All of the following are verified by every smoke script and package-check:

| Invariant | Status |
|-----------|--------|
| No `generateVideo` / `runVeo` / `queueVeo` in frontend | Enforced |
| No `image_gen(` / `autoUpload` / `autoPublish` / `autoSync` | Enforced |
| No `autoCommit` / `git push` / `gh pr create` | Enforced |
| No hardcoded `AIzaSy` / `sk-` / `client_secret` | Enforced |
| No `access_token` / `refresh_token` string literals | Enforced |
| No `openExternal` / `shell.open` / `spawnEditor` | Enforced |
| No `bypassGate` / `forceCapability` / `skipGate` | Enforced |
| All generation/upload/publish buttons are `disabled` | Enforced |
| OAuth tokens never surfaced in UI text | Enforced |
| No GitHub Actions / remote CI / remote push | Enforced |
| No paid/external service automation | Enforced |
| No raw secret/token/API-key display in any component | Enforced |

---

## Validation Command Matrix

Run in order from the project root:

```bash
cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native

# 1. TypeScript
npm run typecheck

# 2. Package readiness (all checks must pass)
npm run package:check

# 3. Phase AY Golden Master smoke
npm run workflow-golden-master:smoke -- --confirm

# 4. Phase AX RC smoke
npm run workflow-release-candidate:smoke -- --confirm

# 5. Phase AW lazy-modules smoke
npm run workflow-lazy-modules:smoke -- --confirm

# 6. Phase AV final completion smoke
npm run workflow-final-completion:smoke -- --confirm

# 7. Phase AU SonarLint smoke
npm run workflow-sonar-sweep:smoke -- --confirm

# 8. Phase AY E2E only
npx playwright test tests/e2e/phase-ay.spec.ts --reporter=line

# 9. Full E2E suite
npx playwright test --reporter=line

# 10. QA all
npm run qa:all -- --confirm
```

---

## Expected Test Counts

| Suite | Count | Notes |
|-------|-------|-------|
| Total E2E tests | 870 | 49 spec files |
| Phase AY (tests 851–870) | 20 | Golden Master lock |
| Phase AX (tests 831–850) | 20 | RC lock + safety sweep |
| Phase AW (tests 819–830) | 12 | Lazy module registry |
| Phase AV (tests 799–818) | 20 | Final completion audit |
| Phase AU (tests 779–798) | 20 | SonarLint compliance |
| Full suite expected pass | 868 | 2 skipped (palette — browser-mode) |
| Known acceptable skips | 2 | `open-palette` not visible in browser mode |

---

## All Release / Smoke Scripts

| Script | Phase | Checks | Gate |
|--------|-------|--------|------|
| `workflow-golden-master-smoke.sh` | AY | 50+ | Golden Master |
| `workflow-release-candidate-smoke.sh` | AX | 47 | RC lock |
| `workflow-lazy-modules-smoke.sh` | AW | 48 | Lazy registry |
| `workflow-final-completion-smoke.sh` | AV | 66 | Completion audit |
| `workflow-sonar-sweep-smoke.sh` | AU | 48 | SonarLint |
| `workflow-tauri-native-bridge-smoke.sh` | AT | varies | Native bridge |
| `workflow-native-workspace-smoke.sh` | — | varies | Workspace shell |
| `workflow-diagnostics-smoke.sh` | — | varies | Self-heal diag |

All scripts require `--confirm` flag and emit `[PASS]`/`[FAIL]` per-check.

---

## Build / Package Readiness Checklist

Before tagging a build:

- [ ] `npm run typecheck` — zero errors
- [ ] `npm run package:check` — all checks pass
- [ ] `npm run workflow-golden-master:smoke -- --confirm` — all pass
- [ ] `npm run workflow-release-candidate:smoke -- --confirm` — all pass
- [ ] `npm run workflow-lazy-modules:smoke -- --confirm` — all pass
- [ ] `npm run workflow-final-completion:smoke -- --confirm` — all pass
- [ ] `npm run workflow-sonar-sweep:smoke -- --confirm` — all pass
- [ ] `npx playwright test --reporter=line` — 868+ passed, ≤2 skipped, 0 failed
- [ ] `npm run qa:all -- --confirm` — all pass
- [ ] Verify `src/components/index.ts` — all 29 modules via `lazyComp()`, no static imports
- [ ] Verify `App.tsx` — `<Suspense>` boundary + `ModuleFallback` present
- [ ] Verify `docs/RELEASE_CANDIDATE.md` is current
- [ ] Verify `docs/GOLDEN_MASTER.md` is current with actual HEAD/tag
- [ ] Verify `reports/qa/qa-report-*.json` — NOT committed (transient)
- [ ] Verify no `AIzaSy`, `sk-`, `client_secret` anywhere in source
- [ ] Verify all generation/upload/publish buttons remain `disabled`
- [ ] Verify no `Placeholder()` active in module registry
- [ ] `npm run tauri:build` — local build succeeds (aarch64-apple-darwin)

---

## Local Artifact Hygiene Rules

| Artifact | Rule |
|----------|------|
| `reports/qa/qa-report-*.json` | Generated at runtime — in `.gitignore`, never commit |
| `reports/qa/qa-report-latest.md` | Generated at runtime — in `.gitignore`, never commit |
| `dist/` | Vite build output — in `.gitignore` |
| `src-tauri/target/` | Rust build artifacts — in `.gitignore` |
| `release/` | Local release archives — in `.gitignore` |
| `output/` | Playwright traces/screenshots — in `.gitignore` |
| `.env` / `.env.*` | Secrets — in `.gitignore`, never commit |
| `*.key` / `*.secret` | Credentials — in `.gitignore` |

To clean transient QA reports:
```bash
rm -f reports/qa/qa-report-*.json
git checkout -- reports/qa/ 2>/dev/null || true
```

---

## Known Acceptable Skips

| Test | Reason | Acceptable |
|------|--------|------------|
| `782 NativeWorkspaceShell palette trigger visible` | `open-palette` not rendered in browser mode — Tauri-native feature | Yes |
| `783 palette opens on trigger click` | Same — palette is a Tauri shell feature | Yes |

These pass when running via `tauri dev` or a signed `.app` build.

---

## Module Registry (29 modules, all lazy-loaded)

All 29 entries use `lazyComp()` — verified by `workflow-golden-master-smoke.sh`.

| Key | Component | Root testid |
|-----|-----------|------------|
| command | CommandCenter | command-center |
| library | ProjectLibraryStudio | project-library-studio |
| script | ScriptStudio | script-studio |
| scenes | ScenePlannerStudio | scene-planner-studio |
| shots | ShotListStudio | shot-list-studio |
| characters | CharacterBibleStudio | character-bible-studio |
| locations | LocationBibleStudio | location-bible-studio |
| prompts | PromptStudio | prompt-studio |
| integration | GoogleIntegrationStudio | google-integration-studio |
| queue | GenerationQueueStudio | generation-queue-studio |
| assets | AssetManagerStudio | asset-manager-studio |
| review | ClipReviewBoard | clip-review-board |
| timeline | TimelineModule | timeline-module |
| captions | CaptionModule | caption-module |
| audio | AudioStudio | audio-studio |
| visual | VisualLookStudio | visual-look-studio |
| render | RenderModule | render-module |
| qa | QaModule | qa-module |
| process | ProcessNoteStudio | process-note-studio |
| submission | SubmissionPackStudio | submission-pack-studio |
| nodes | NodeGraphModule | node-graph-module |
| agents | AgentPanelModule | agent-panel-module |
| health | SelfHealPanelModule | system-health-panel |
| audit | AuditPanelModule | audit-panel |
| delivery | DeliveryPanelModule | delivery-panel |
| native | NativeReadinessPanelModule | native-readiness-panel |
| capability | CapabilityCenterModule | capability-center-panel |
| gemini_prod | GeminiProductionPanelModule | gemini-production-panel |
| ai_drafts | AIDraftsPanelModule | ai-drafts-panel |

---

## Rollback Checkpoint Strategy

Every phase is tagged. To roll back to any checkpoint:

```bash
# Roll back to Phase AX (pre-golden-master)
git checkout phase-ax-release-candidate-lock

# Roll back to Phase AW (pre-RC)
git checkout phase-aw-lazy-module-registry

# Roll back to Phase AV (pre-lazy-load)
git checkout phase-av-final-completion

# Roll back to Phase AT
git checkout phase-at-cinemaos-native-design-parity
```

Rollback is local only — no remote push. To recover QA reports after rollback:
```bash
rm -f reports/qa/qa-report-*.json
git checkout -- reports/qa/ 2>/dev/null || true
```

---

## Local Distribution Checklist

For a local `.app` distribution (macOS aarch64):

1. Clean build environment:
   ```bash
   rm -rf dist/ src-tauri/target/release/bundle/
   ```
2. Run all smoke scripts (see Build/Package Readiness Checklist above)
3. Build:
   ```bash
   npm run tauri:build
   # Outputs: src-tauri/target/release/bundle/macos/CinemaOS Native.app
   # and .dmg at: src-tauri/target/release/bundle/dmg/
   ```
4. Verify the built `.app`:
   - Launches without crash
   - All 29 modules reachable via nav
   - No unsafe enabled buttons
   - No raw secrets in UI
5. Archive:
   ```bash
   cp -r "src-tauri/target/release/bundle/" release/$(date +%Y%m%d)/
   ```
   (The `release/` directory is in `.gitignore`)

---

## Phase Completion Log

| Phase | Tag | Description | Tests |
|-------|-----|-------------|-------|
| AY | phase-ay-golden-master-lock | Golden Master packaging lock | 851–870 |
| AX | phase-ax-release-candidate-lock | RC lock + production hardening | 831–850 |
| AW | phase-aw-lazy-module-registry | React.lazy() code splitting | 819–830 |
| AV | phase-av-final-completion | Final completion audit + gap closure | 799–818 |
| AU | phase-au-sonar-sweep | SonarLint S7764/S6479/S3358/S6759 | 779–798 |
| AT | phase-at-cinemaos-native-design-parity | Design parity | up to 778 |

---

## Do Not

- **Do not push to GitHub**
- **Do not create GitHub Actions or remote CI workflows**
- **Do not add paid/generation/upload/publish automation**
- **Do not bypass capability gates**
- **Do not display raw secrets, tokens, or API keys**
- **Do not launch external editors or shells from the app**
- **Do not auto-commit or auto-push from within the app**
- **Do not commit transient QA reports (`qa-report-*.json`)**
