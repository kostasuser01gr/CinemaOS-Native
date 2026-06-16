# CinemaOS Native — Release Candidate

## Current RC State

| Field | Value |
|-------|-------|
| HEAD | `449c910` |
| Tag | `phase-aw-lazy-module-registry` |
| Branch | `main` |
| Date | 2026-06-16 |
| Version | 0.49.0-rc.1 |
| Total E2E tests | 850 |
| Status | **LOCAL RC — DO NOT PUSH TO GITHUB** |

---

## Security Invariants (Hard Constraints)

These invariants are enforced by every smoke script and package-check. They must never be violated:

| Invariant | Status |
|-----------|--------|
| No `generateVideo` in frontend components | Enforced |
| No `runVeo` / `queueVeo` in frontend components | Enforced |
| No `image_gen` / `autoUpload` / `autoPublish` / `autoSync` | Enforced |
| No `autoCommit` / `git push` / `gh pr create` | Enforced |
| No hardcoded `AIzaSy` / `sk-` / `client_secret` / `access_token` | Enforced |
| No `openExternal` / `shell.open` / `spawnEditor` | Enforced |
| No `bypassGate` / `forceCapability` / `skipGate` | Enforced |
| All generation/upload/publish buttons are `disabled` | Enforced |
| OAuth tokens never surfaced in UI | Enforced |
| No GitHub Actions / remote CI / remote push | Enforced |
| No paid/external service automation | Enforced |

---

## Validation Command Matrix

Run these in order from the project root:

```bash
cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native

# 1. TypeScript
npm run typecheck

# 2. Package readiness (all checks must pass)
npm run package:check

# 3. Phase AX RC smoke (release-candidate-specific checks)
npm run workflow-release-candidate:smoke -- --confirm

# 4. Phase AW smoke (lazy module registry)
npm run workflow-lazy-modules:smoke -- --confirm

# 5. Phase AV smoke (final completion audit)
npm run workflow-final-completion:smoke -- --confirm

# 6. Phase AU smoke (SonarLint compliance)
npm run workflow-sonar-sweep:smoke -- --confirm

# 7. Phase AX E2E only
npx playwright test tests/e2e/phase-ax.spec.ts --reporter=line

# 8. Full E2E suite
npx playwright test --reporter=line

# 9. QA all
npm run qa:all -- --confirm
```

---

## Expected Test Counts

| Suite | Count | Notes |
|-------|-------|-------|
| Total E2E tests | 850 | 47 spec files |
| Phase AX (tests 831–850) | 20 | RC lock + safety sweep |
| Phase AW (tests 819–830) | 12 | Lazy module registry |
| Phase AV (tests 799–818) | 20 | Final completion audit |
| Phase AU (tests 779–798) | 20 | SonarLint compliance |
| Full suite expected pass | 848 | 2 skipped (palette — browser-mode) |
| Known skips | 2 | `open-palette` not visible in browser mode |

---

## Smoke Scripts

All smoke scripts require `--confirm` and use `[PASS]`/`[FAIL]` per-check output:

| Script | Phase | Checks | Status |
|--------|-------|--------|--------|
| `workflow-release-candidate-smoke.sh` | AX | 50+ | Required |
| `workflow-lazy-modules-smoke.sh` | AW | 48 | Required |
| `workflow-final-completion-smoke.sh` | AV | 66 | Required |
| `workflow-sonar-sweep-smoke.sh` | AU | 48 | Required |
| `workflow-tauri-native-bridge-smoke.sh` | AT | varies | Required |
| `workflow-native-workspace-smoke.sh` | — | varies | Required |
| `workflow-diagnostics-smoke.sh` | — | varies | Required |

---

## Known Acceptable Skips

Two tests are skipped in browser (Vite dev) mode. They are **not** failures:

| Test | Reason | Acceptable |
|------|--------|------------|
| `782 NativeWorkspaceShell palette trigger visible` | `open-palette` not rendered in browser mode — Tauri-native feature | Yes |
| `783 palette opens on trigger click` | Same — palette is a Tauri shell feature | Yes |

These tests pass when running via `tauri dev` or a signed `.app` build.

---

## Module Registry (29 modules, all lazy-loaded)

| Key | Component | Root testid | Lazy |
|-----|-----------|------------|------|
| command | CommandCenter | command-center | ✓ |
| library | ProjectLibraryStudio | project-library-studio | ✓ |
| script | ScriptStudio | script-studio | ✓ |
| scenes | ScenePlannerStudio | scene-planner-studio | ✓ |
| shots | ShotListStudio | shot-list-studio | ✓ |
| characters | CharacterBibleStudio | character-bible-studio | ✓ |
| locations | LocationBibleStudio | location-bible-studio | ✓ |
| prompts | PromptStudio | prompt-studio | ✓ |
| integration | GoogleIntegrationStudio | google-integration-studio | ✓ |
| queue | GenerationQueueStudio | generation-queue-studio | ✓ |
| assets | AssetManagerStudio | asset-manager-studio | ✓ |
| review | ClipReviewBoard | clip-review-board | ✓ |
| timeline | TimelineModule | timeline-module | ✓ |
| captions | CaptionModule | caption-module | ✓ |
| audio | AudioStudio | audio-studio | ✓ |
| visual | VisualLookStudio | visual-look-studio | ✓ |
| render | RenderModule | render-module | ✓ |
| qa | QaModule | qa-module | ✓ |
| process | ProcessNoteStudio | process-note-studio | ✓ |
| submission | SubmissionPackStudio | submission-pack-studio | ✓ |
| nodes | NodeGraphModule | node-graph-module | ✓ |
| agents | AgentPanelModule | agent-panel-module | ✓ |
| health | SelfHealPanelModule | system-health-panel | ✓ |
| audit | AuditPanelModule | audit-panel | ✓ |
| delivery | DeliveryPanelModule | delivery-panel | ✓ |
| native | NativeReadinessPanelModule | native-readiness-panel | ✓ |
| capability | CapabilityCenterModule | capability-center-panel | ✓ |
| gemini_prod | GeminiProductionPanelModule | gemini-production-panel | ✓ |
| ai_drafts | AIDraftsPanelModule | ai-drafts-panel | ✓ |

---

## Local Release Checklist

Before tagging a release build:

- [ ] `npm run typecheck` — zero errors
- [ ] `npm run package:check` — all checks pass
- [ ] `npm run workflow-release-candidate:smoke -- --confirm` — all checks pass
- [ ] `npm run workflow-lazy-modules:smoke -- --confirm` — all checks pass
- [ ] `npm run workflow-final-completion:smoke -- --confirm` — all checks pass
- [ ] `npm run workflow-sonar-sweep:smoke -- --confirm` — all checks pass
- [ ] `npx playwright test --reporter=line` — 848+ passed, ≤2 skipped, 0 failed
- [ ] `npm run qa:all -- --confirm` — all pass
- [ ] Verify `reports/qa/qa-report-*.json` are **not** committed (transient files)
- [ ] Verify no `AIzaSy`, `sk-`, `client_secret` strings in source
- [ ] Verify all generation/upload/publish buttons remain `disabled`
- [ ] Verify `src/components/index.ts` has no static module imports (all lazy)
- [ ] Verify `docs/RELEASE_CANDIDATE.md` is current with actual HEAD/tag

---

## Rollback Checkpoint Strategy

Every phase commit is tagged. To roll back to any checkpoint:

```bash
# Roll back to Phase AV (pre-lazy-load)
git checkout phase-av-final-completion

# Roll back to Phase AT (pre-AU sonar sweep)
git checkout phase-at-cinemaos-native-design-parity

# Roll back to Phase AS
git checkout phase-as-cross-module-integrity
```

Rollback does NOT push. All work stays local.

To recover QA reports after rollback:
```bash
rm -f reports/qa/qa-report-*.json
git checkout -- reports/qa/ || true
```

---

## Phase Completion Log

| Phase | Tag | Description | Tests |
|-------|-----|-------------|-------|
| AW | phase-aw-lazy-module-registry | React.lazy() code splitting for all 29 modules | 819–830 |
| AV | phase-av-final-completion | Final completion audit + gap closure | 799–818 |
| AU | phase-au-sonar-sweep | SonarLint S7764/S6479/S3358/S6759 sweep | 779–798 |
| AT | phase-at-cinemaos-native-design-parity | CinemaOS Native design parity | up to 778 |
| AS | phase-as-cross-module-integrity | Cross-module interaction hardening | — |

---

## Do Not

- **Do not push to GitHub**
- **Do not create GitHub Actions or remote CI workflows**
- **Do not add paid/generation/upload/publish automation**
- **Do not bypass capability gates**
- **Do not display raw secrets, tokens, or API keys**
- **Do not launch external editors or shells from the app**
- **Do not auto-commit or auto-push from within the app**
