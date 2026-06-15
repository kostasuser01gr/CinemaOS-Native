# Phase P: Release Candidate Hardening + Flaky Test Stabilization + RC Gate Lock

## Purpose

Phase P hardens the release pipeline by:
1. **Fixing the Phase I flaky test** deterministically (no sleeps).
2. **Adding a Release Candidate Gate** with 30 checks, a approval approval workflow, and a
   full export report — so RC can only be approved when all blockers and test issues are resolved.

## Phase P Invariants (enforced in code)

- Do not implement Veo generation.
- Do not implement image generation.
- Do not redesign the UI.
- Do not add fake modules.
- Do not introduce external editors.
- Do not run paid generation actions automatically.
- Do not bypass capability gates.
- Do not auto-commit generated content.
- Do not overwrite project content without transaction + snapshot + audit trail.
- Do not delete draft/version/review/commit/queue/merge/observability/release/history data.
- Do not weaken Phase L, M, N, or O guarantees.

## Phase I Flaky Test Fix

**Root cause:** `bootstrap()` in `main.tsx` is async — it awaits `import("./store/mockBackend")`
before calling `configureInvoke(mockInvoke)`. `page.goto()` completes when the `load` event fires,
which can happen before the `await import()` resolves. If `page.evaluate()` runs at that moment,
`_invoke` is still null, `call()` throws, the store action's `.catch(() => null)` swallows it,
and `gatedStructuredResult` stays null → test fails.

**Fix:** After `configureInvoke()` is called, set `globalThis.__cinemaInvokeReady = true` in
`main.tsx`. Tests 102 and 103 call `page.waitForFunction(() => !!globalThis.__cinemaInvokeReady)`
before accessing the store. This is deterministic — no sleeps, no arbitrary timeouts.

**Verification:** `npx playwright test tests/e2e/phase-i.spec.ts --repeat-each=10` must pass 10/10.

## Architecture

### Database (migration 0014)

Four append-only tables:

| Table | Purpose |
|-------|---------|
| `release_candidate_runs` | One row per RC run; tracks status, counts, score, tests_flaky |
| `release_candidate_check_results` | One row per check per run (30 checks per run) |
| `release_candidate_gate_events` | Audit log: checks_run, approved, rejected, blocked |
| `release_candidate_approvals` | Final approval/rejection records |

### Rust Commands (`src-tauri/src/commands/release_candidate_gate.rs`)

7 Tauri commands:

| Command | Confirm | Description |
|---------|---------|-------------|
| `create_release_candidate_run` | — | Create a new RC run (status: running) |
| `run_release_candidate_checks` | **required** | Run 30 checks, update run counts/score/status |
| `get_release_candidate_run` | — | Fetch a single run by ID |
| `list_release_candidate_runs` | — | List runs for a project |
| `create_release_candidate_approval` | **required** | Approve/reject — blocked if blockers/failures |
| `export_release_candidate_report` | — | Full report: run + checks + events + approvals |
| `explain_release_candidate_blockers` | — | Blockers, can_pass, recommended next actions |

### 30 Checks

**DB checks (16):** migration 0014 tables, Phase O/N/L/J tables, DB integrity, capability gate,
no-veo, no-image-gen, no-auto-commit.

**Stability checks (8):** `flaky_test_fix_in_place` (reads file, checks for waitForFunction),
`phase_p_spec_exists`, `smoke_script_exists`, `phase_o_gate_approved`, `latest_manifest_no_blockers`,
`tests_flaky_zero`, `no_open_failure_replays`, `e2e_tests_passed` (advisory).

**Build checks (6):** All advisory warns — `npm_build_passed`, `npm_typecheck_passed`,
`cargo_check_passed`, `package_check_passed`, `cargo_fmt_passed`,
`tauri_command_registry_complete`.

### Score Formula

```
score = max(0, 100 - blocker_count*15 - critical_count*25 - warning_count*3)
```

### Approval Gate Rules

`create_release_candidate_approval(confirm=true, decision="approved")` is blocked if:
- `run.status` is "failed"
- `run.blocker_count > 0`
- `run.tests_failed > 0`
- `run.tests_flaky > 0`

### UI: RC Gate Panel (inside Release tab)

12 testids added inside the existing `release-tab`:

| Testid | Purpose |
|--------|---------|
| `rc-gate-panel` | Outer container |
| `rc-status-summary` | Shows run status, score, blocker/warning counts |
| `rc-checks-list` | Shows first 8 checks with status/severity/name |
| `rc-blocker-explanation` | Blockers and recommended next actions |
| `rc-approval-panel` | Shows latest approval decision |
| `rc-msg` | RC report export info |
| `btn-create-rc-run` | Create a new RC run |
| `btn-run-rc-checks` | Run 30 checks (disabled until run exists) |
| `btn-explain-rc-blockers` | Explain blockers |
| `btn-approve-rc` | Approve RC (disabled until run exists) |
| `btn-reject-rc` | Reject RC (disabled until run exists) |
| `btn-export-rc-report` | Export RC report |

## Mock Backend

- Mock RC run: `status: "passed"`, `blocker_count: 0`, `tests_flaky: 0`, `tests_failed: 0`,
  `score: 85` (after 6 advisory warns × 3 = -18 from 100 base + 2 stability warns × 3 = -24 ≈ 76 rounded)
- 30 checks: 16 `pass/info` (DB), `pass/info` (stability where possible), `warn/warning`
  (advisory build + 2 stability), `pass/info` (flaky_test_fix_in_place = pass)
- Approval blocked with fabricated failed run ID → `kind: "not_found"` or `kind: "invalid"`
- Approval succeeds for clean run → returns approval object

## Scripts

```bash
npm run workflow-release-candidate:smoke -- --confirm   # 80+ checks
npm run package:check                                    # includes Phase P (15 checks)
npm run test:e2e                                         # tests 239-263
npx playwright test tests/e2e/phase-i.spec.ts --repeat-each=10   # confirm flaky fix
```

## Files Changed

| File | Change |
|------|--------|
| `src/main.tsx` | Added `globalThis.__cinemaInvokeReady = true` after configureInvoke |
| `tests/e2e/phase-i.spec.ts` | Added waitForFunction in tests 102 and 103 |
| `src-tauri/migrations/0014_release_candidate_gate.sql` | New — 4 tables |
| `src-tauri/src/commands/release_candidate_gate.rs` | New — 7 commands |
| `src-tauri/src/commands/mod.rs` | Added `pub mod release_candidate_gate` |
| `src-tauri/src/main.rs` | Registered 7 Phase P commands |
| `src/commands/types.ts` | Added 5 RC interfaces |
| `src/commands/index.ts` | Added `releaseCandidateGate` namespace + default export |
| `src/store/index.ts` | Added 6 state slices + 7 actions |
| `src/store/mockBackend.ts` | Added 4 arrays + 7 switch cases |
| `src/components/AIDraftsPanel.tsx` | Added RC Gate panel (12 testids) in Release tab |
| `scripts/workflow-release-candidate-smoke.sh` | New — 80+ smoke checks |
| `tests/e2e/phase-p.spec.ts` | New — 25 tests (239–263) |
| `scripts/package-check.sh` | Added 15 Phase P checks |
| `package.json` | Added `workflow-release-candidate:smoke` script |

## Test Acceptance (Phase P)

- [ ] `npm run typecheck` exits 0
- [ ] `npm run build` exits 0
- [ ] `cargo check` exits 0
- [ ] `npm run workflow-release-candidate:smoke -- --confirm` → all checks pass
- [ ] `npm run package:check` → all checks pass (includes Phase P)
- [ ] `npm run test:e2e` → 263/263 tests pass
- [ ] `npx playwright test tests/e2e/phase-i.spec.ts --repeat-each=10` → 10/10 pass
- [ ] RC Gate panel renders in browser with all 12 testids
- [ ] Approval blocked for fabricated failed run (test 250)
- [ ] `tests_flaky=0` asserted in mock (test 257)
