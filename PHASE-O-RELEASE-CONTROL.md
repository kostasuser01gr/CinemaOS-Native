# Phase O: Release Control Center + Operator Runbooks + Recovery Drill System

## Purpose

Phase O adds a production-grade release-safety layer over the Phase L/M/N foundation.
Operators can check release readiness, create release manifests, generate operator runbooks,
run read-only recovery drills, and record gate decisions — all from within the CinemaOS Native app.

## Phase O Invariants (enforced in code, not bypassed)

- No Veo generation, no image generation, no UI redesign.
- No fake modules, no external editors.
- No paid generation actions triggered automatically.
- No capability gate bypass.
- No auto-commit of generated content.
- No overwrite of project content without transaction + snapshot + audit trail.
- No deletion of draft/version/review/commit/queue/merge/observability/history data.
- Phase L, M, N guarantees are not weakened.

## Architecture

### Database (migration 0013)

Six new append-only tables:

| Table | Purpose |
|-------|---------|
| `release_readiness_checks` | Results of each readiness check run |
| `release_manifests` | Aggregated release manifest per run |
| `release_runbooks` | Operator runbook steps for each scenario |
| `release_recovery_drills` | Recovery drill results (read-only, no mutations) |
| `release_operator_events` | Audit log of all Phase O operator actions |
| `release_gate_decisions` | Gate approval / rejection decisions |

All tables: append-only except `status` updates on `release_recovery_drills`. Foreign keys on. WAL mode applied via `sqlite3` (not inside sqlx transaction).

### Rust Commands (`src-tauri/src/commands/release_control.rs`)

12 Tauri commands:

| Command | Confirm | Description |
|---------|---------|-------------|
| `run_release_readiness_checks` | — | Run 30 deterministic checks, store in DB |
| `list_release_readiness_checks` | — | List stored checks for a project |
| `create_release_manifest` | — | Aggregate checks into a release manifest |
| `get_latest_release_manifest` | — | Fetch the latest manifest |
| `list_release_manifests` | — | List all manifests |
| `create_release_runbook` | — | Create a typed operator runbook |
| `list_release_runbooks` | — | List active runbooks |
| `run_release_recovery_drill` | **required** | Run a named drill (read-only, no mutations) |
| `list_release_recovery_drills` | — | List drill history |
| `create_release_gate_decision` | **required** | Record approved/rejected gate decision |
| `export_release_control_report` | — | Export redacted release control report |
| `explain_release_blockers` | — | Deterministic blocker explanation from stored data |

### 30 Readiness Checks

**DB checks (16):** migration 0013 present, all 6 Phase O tables, Phase L/M/N tables, DB integrity, capability gate, no image/Veo tables, no token shapes, no auto-commit, no OAuth token leak, failure replay is read-only.

**Advisory warns (10):** npm_build_passed, npm_typecheck_passed, cargo_check_passed, e2e_tests_passed, package_check_passed, cargo_fmt_passed, tauri_command_registry_complete, inspect_secrets_passed, inspect_ffmpeg_passed, inspect_media_passed.

**Docs info (4):** phase_o_doc_exists, changelog_updated, testing_doc_updated, memory_updated.

### Score Formula

```
score = 100 - (blocker_checks × 15) - (critical_checks × 25) - (warning_checks × 3)
score = max(0, score)
```

### Gate Decision Rules

`create_release_gate_decision(confirm=true, decision="approved")` is blocked if:
- `blocker_count > 0` (any failed check with severity blocker or critical)
- `security_status != "pass"`
- `package_status == "fail"`

### 10 Runbook Types

`smoke`, `rollback`, `db_recovery`, `secret_leak`, `failed_build`, `failed_test`,
`failed_package`, `failed_ai_route`, `failed_drive_upload`, `failed_commit_apply`.

### 7 Recovery Drill Types

`snapshot_restore`, `undo_commit`, `replay_failure`, `package_verify`,
`db_integrity`, `secret_scan`, `media_integrity`.

All drills are read-only. They query the DB to verify state is recoverable — no project content is mutated.

## UI: "Release" Tab (10th in AIDraftsPanel)

New `detailTab === "Release"` panel with `ReleaseTab` component:

| Element | testid |
|---------|--------|
| Outer container | `release-tab` |
| Run readiness | `btn-run-readiness` |
| Readiness summary | `readiness-summary` |
| Create manifest | `btn-create-manifest` |
| Manifest panel | `release-manifest-panel` |
| Create smoke runbook | `btn-create-smoke-runbook` |
| Runbook list | `release-runbook-list` |
| Run drill | `btn-run-recovery-drill` |
| Drill list | `recovery-drill-list` |
| Gate panel | `release-gate-panel` |
| Explain blockers | `btn-explain-release-blockers` |
| Blocker explanation | `release-blocker-explanation` |
| Export report | `btn-export-release-report` |
| Status message | `release-msg` |

## Mock Backend Design

- 30 checks: 16 `pass`, 1 `fail/blocker` (`npm_build_passed`), 9 `warn/warning`, 4 `warn/info`
- `npm_build_passed = fail/blocker` ensures `create_release_manifest` produces `blocker_count ≥ 1`
- This enables the gate rejection test: `create_release_gate_decision(approved)` fails because `blocker_count > 0`
- All recovery drills return `status: "passed"` in mock (read-only assertions only)
- All 12 commands have switch cases in `mockBackend.ts`

## Scripts

```bash
npm run workflow-release-control:smoke -- --confirm   # 90+ checks
npm run package:check                                  # includes Phase O checks
npm run test:e2e                                       # tests 214-238
```

## Files Changed

| File | Change |
|------|--------|
| `src-tauri/migrations/0013_release_control_center.sql` | New — 6 tables |
| `src-tauri/src/commands/release_control.rs` | New — 12 commands |
| `src-tauri/src/commands/mod.rs` | Added `pub mod release_control` |
| `src-tauri/src/main.rs` | Registered 12 Phase O commands |
| `src/commands/types.ts` | Added 7 Phase O interfaces |
| `src/commands/index.ts` | Added `releaseControl` namespace + default export |
| `src/store/index.ts` | Added 7 state fields + 11 actions |
| `src/store/mockBackend.ts` | Added 6 arrays + 12 switch cases |
| `src/components/AIDraftsPanel.tsx` | Added "Release" tab + `ReleaseTab` component |
| `scripts/workflow-release-control-smoke.sh` | New — 90+ smoke checks |
| `tests/e2e/phase-o.spec.ts` | New — 25 tests (214-238) |
| `scripts/package-check.sh` | Added Phase O checks |
| `package.json` | Added `workflow-release-control:smoke` script |

## Test Acceptance (Phase O)

- [ ] `npm run typecheck` exits 0
- [ ] `npm run build` exits 0
- [ ] `cargo check` exits 0 (with `DATABASE_URL="sqlite://$HOME/CinemaOS/cinemaos.db"`)
- [ ] `npm run workflow-release-control:smoke -- --confirm` → all checks pass
- [ ] `npm run package:check` → 54+ checks pass (includes Phase O)
- [ ] `npm run test:e2e` → 238/238 tests pass (213 Phase A-N + 25 Phase O)
- [ ] Release tab renders in browser with all 14 testids present
- [ ] Gate rejection test (test 229) confirms blockers prevent approval
- [ ] All recovery drills return "passed" in mock
- [ ] Export report includes `redacted: true`
