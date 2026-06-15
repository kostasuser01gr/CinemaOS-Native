// commands::release_candidate_gate — Phase P: Release Candidate Gate System.
//
// Provides a structured gate to evaluate whether the project is ready for an
// RC promotion. Runs 30 deterministic checks, tracks approvals and rejections,
// emits gate events, and produces an exportable report.
//
// SECURITY invariants:
//   - run_release_candidate_checks and create_release_candidate_approval require confirm=true.
//   - Approval is blocked if blocker_count > 0 or tests_failed > 0 or tests_flaky > 0.
//   - No Gemini call, no image generation, no Veo, no auto-commit.
//   - All queries use dynamic sqlx — no compile-time macros.

use crate::error::{AppError, AppResult};
use crate::state::AppState;
use serde_json::{json, Value};
use sqlx::Column;
use sqlx::Row;
use tauri::State;
use uuid::Uuid;

// ---------- local helpers ----------

fn nid() -> String {
    Uuid::new_v4().to_string()
}

fn now_ts() -> String {
    chrono::Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string()
}

fn row_to_json(row: &sqlx::sqlite::SqliteRow) -> Value {
    let mut map = serde_json::Map::new();
    for col in row.columns() {
        let name = col.name().to_string();
        let val: Value = if let Ok(v) = row.try_get::<String, _>(col.ordinal()) {
            Value::String(v)
        } else if let Ok(v) = row.try_get::<i64, _>(col.ordinal()) {
            json!(v)
        } else if let Ok(v) = row.try_get::<f64, _>(col.ordinal()) {
            json!(v)
        } else if let Ok(v) = row.try_get::<bool, _>(col.ordinal()) {
            json!(v)
        } else {
            Value::Null
        };
        map.insert(name, val);
    }
    Value::Object(map)
}

fn score_from_counts(blocker: i64, critical: i64, warning: i64) -> i64 {
    (100i64 - blocker * 15 - critical * 25 - warning * 3).max(0)
}

async fn table_exists(db: &sqlx::SqlitePool, table: &str) -> bool {
    sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name=?")
        .bind(table)
        .fetch_one(db)
        .await
        .unwrap_or(0)
        > 0
}

// ---------- 30-check logic ----------

struct RcCheck {
    check_name: String,
    category: String,
    status: String,
    severity: String,
    command: String,
    output_summary: String,
    suggested_fix: String,
}

impl RcCheck {
    fn pass(name: &str, cat: &str, summary: &str) -> Self {
        Self {
            check_name: name.to_string(),
            category: cat.to_string(),
            status: "pass".to_string(),
            severity: "info".to_string(),
            command: String::new(),
            output_summary: summary.to_string(),
            suggested_fix: String::new(),
        }
    }

    fn warn(name: &str, cat: &str, summary: &str, fix: &str) -> Self {
        Self {
            check_name: name.to_string(),
            category: cat.to_string(),
            status: "warn".to_string(),
            severity: "warning".to_string(),
            command: String::new(),
            output_summary: summary.to_string(),
            suggested_fix: fix.to_string(),
        }
    }

    fn fail_blocker(name: &str, cat: &str, summary: &str, cmd: &str, fix: &str) -> Self {
        Self {
            check_name: name.to_string(),
            category: cat.to_string(),
            status: "fail".to_string(),
            severity: "blocker".to_string(),
            command: cmd.to_string(),
            output_summary: summary.to_string(),
            suggested_fix: fix.to_string(),
        }
    }
}

async fn run_rc_checks_logic(db: &sqlx::SqlitePool, project_id: &str) -> Vec<RcCheck> {
    let mut checks: Vec<RcCheck> = Vec::new();

    // ---- DB checks (1–16) ----

    // 1. migration_0014_present
    {
        let ok = table_exists(db, "release_candidate_runs").await;
        if ok {
            checks.push(RcCheck::pass(
                "migration_0014_present",
                "db",
                "Phase P migration (0014_release_candidate_gate.sql) is applied.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "migration_0014_present", "db",
                "release_candidate_runs table missing — migration 0014 not applied.",
                "sqlite3 ~/CinemaOS/cinemaos.db < src-tauri/migrations/0014_release_candidate_gate.sql",
                "Apply migration 0014 via sqlite3.",
            ));
        }
    }

    // 2. table_rc_runs
    {
        let ok = table_exists(db, "release_candidate_runs").await;
        if ok {
            checks.push(RcCheck::pass(
                "table_rc_runs",
                "db",
                "release_candidate_runs table exists.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "table_rc_runs", "db",
                "release_candidate_runs missing.",
                "sqlite3 ~/CinemaOS/cinemaos.db < src-tauri/migrations/0014_release_candidate_gate.sql",
                "Apply migration 0014.",
            ));
        }
    }

    // 3. table_rc_check_results
    {
        let ok = table_exists(db, "release_candidate_check_results").await;
        if ok {
            checks.push(RcCheck::pass(
                "table_rc_check_results",
                "db",
                "release_candidate_check_results table exists.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "table_rc_check_results", "db",
                "release_candidate_check_results missing.",
                "sqlite3 ~/CinemaOS/cinemaos.db < src-tauri/migrations/0014_release_candidate_gate.sql",
                "Apply migration 0014.",
            ));
        }
    }

    // 4. table_rc_gate_events
    {
        let ok = table_exists(db, "release_candidate_gate_events").await;
        if ok {
            checks.push(RcCheck::pass(
                "table_rc_gate_events",
                "db",
                "release_candidate_gate_events table exists.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "table_rc_gate_events", "db",
                "release_candidate_gate_events missing.",
                "sqlite3 ~/CinemaOS/cinemaos.db < src-tauri/migrations/0014_release_candidate_gate.sql",
                "Apply migration 0014.",
            ));
        }
    }

    // 5. table_rc_approvals
    {
        let ok = table_exists(db, "release_candidate_approvals").await;
        if ok {
            checks.push(RcCheck::pass(
                "table_rc_approvals",
                "db",
                "release_candidate_approvals table exists.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "table_rc_approvals", "db",
                "release_candidate_approvals missing.",
                "sqlite3 ~/CinemaOS/cinemaos.db < src-tauri/migrations/0014_release_candidate_gate.sql",
                "Apply migration 0014.",
            ));
        }
    }

    // 6. table_release_readiness_checks (Phase O)
    {
        let ok = table_exists(db, "release_readiness_checks").await;
        if ok {
            checks.push(RcCheck::pass(
                "table_release_readiness_checks",
                "db",
                "Phase O release_readiness_checks intact.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "table_release_readiness_checks", "db",
                "Phase O release_readiness_checks table missing.",
                "sqlite3 ~/CinemaOS/cinemaos.db < src-tauri/migrations/0013_release_control_center.sql",
                "Apply migration 0013.",
            ));
        }
    }

    // 7. table_release_manifests (Phase O)
    {
        let ok = table_exists(db, "release_manifests").await;
        if ok {
            checks.push(RcCheck::pass(
                "table_release_manifests",
                "db",
                "Phase O release_manifests intact.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "table_release_manifests", "db",
                "Phase O release_manifests table missing.",
                "sqlite3 ~/CinemaOS/cinemaos.db < src-tauri/migrations/0013_release_control_center.sql",
                "Apply migration 0013.",
            ));
        }
    }

    // 8. table_release_gate_decisions (Phase O)
    {
        let ok = table_exists(db, "release_gate_decisions").await;
        if ok {
            checks.push(RcCheck::pass(
                "table_release_gate_decisions",
                "db",
                "Phase O release_gate_decisions intact.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "table_release_gate_decisions", "db",
                "Phase O release_gate_decisions table missing.",
                "sqlite3 ~/CinemaOS/cinemaos.db < src-tauri/migrations/0013_release_control_center.sql",
                "Apply migration 0013.",
            ));
        }
    }

    // 9. table_ai_drafts (Phase J)
    {
        let ok = table_exists(db, "ai_draft_artifacts").await;
        if ok {
            checks.push(RcCheck::pass(
                "table_ai_drafts",
                "db",
                "Phase J ai_draft_artifacts intact.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "table_ai_drafts",
                "db",
                "Phase J ai_draft_artifacts table missing.",
                "sqlite3 ~/CinemaOS/cinemaos.db < src-tauri/migrations/0007_ai_drafts.sql",
                "Apply migration 0007.",
            ));
        }
    }

    // 10. table_commit_plans (Phase L)
    {
        let ok = table_exists(db, "ai_commit_plans").await;
        if ok {
            checks.push(RcCheck::pass(
                "table_commit_plans",
                "db",
                "Phase L ai_commit_plans intact.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "table_commit_plans", "db",
                "Phase L ai_commit_plans table missing.",
                "sqlite3 ~/CinemaOS/cinemaos.db < src-tauri/migrations/0010_commit_orchestrator.sql",
                "Apply migration 0010.",
            ));
        }
    }

    // 11. table_failure_replays (Phase N)
    {
        let ok = table_exists(db, "ai_commit_failure_replays").await;
        if ok {
            checks.push(RcCheck::pass(
                "table_failure_replays",
                "db",
                "Phase N ai_commit_failure_replays intact.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "table_failure_replays", "db",
                "Phase N ai_commit_failure_replays table missing.",
                "sqlite3 ~/CinemaOS/cinemaos.db < src-tauri/migrations/0012_commit_observability.sql",
                "Apply migration 0012.",
            ));
        }
    }

    // 12. db_integrity
    {
        let rows = sqlx::query("PRAGMA integrity_check")
            .fetch_all(db)
            .await
            .unwrap_or_default();
        let ok = rows.len() == 1
            && rows
                .first()
                .and_then(|r| r.try_get::<String, _>(0).ok())
                .map(|s| s == "ok")
                .unwrap_or(false);
        if ok {
            checks.push(RcCheck::pass(
                "db_integrity",
                "db",
                "PRAGMA integrity_check returned ok.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "db_integrity",
                "db",
                "Database integrity check failed.",
                "sqlite3 ~/CinemaOS/cinemaos.db 'PRAGMA integrity_check'",
                "Investigate SQLite file integrity.",
            ));
        }
    }

    // 13. capability_gate_enforced
    {
        let has_cap = table_exists(db, "capability_gate").await;
        let has_gem = table_exists(db, "gemini_capabilities").await;
        if has_gem || has_cap {
            let count: i64 = if has_cap {
                sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM capability_gate")
                    .fetch_one(db)
                    .await
                    .unwrap_or(0)
            } else {
                sqlx::query_scalar::<_, i64>("SELECT COUNT(*) FROM gemini_capabilities")
                    .fetch_one(db)
                    .await
                    .unwrap_or(0)
            };
            if count > 0 {
                checks.push(RcCheck::pass(
                    "capability_gate_enforced",
                    "db",
                    &format!("Capability gate enforced ({count} entries)."),
                ));
            } else {
                checks.push(RcCheck::fail_blocker(
                    "capability_gate_enforced",
                    "db",
                    "Capability gate table exists but is empty — no capabilities registered.",
                    "Open Gemini Production → Discover Capabilities",
                    "Run discover_gemini_capabilities first.",
                ));
            }
        } else {
            checks.push(RcCheck::fail_blocker(
                "capability_gate_enforced",
                "db",
                "No capability gate table found (capability_gate / gemini_capabilities missing).",
                "",
                "Apply capability gate migration and run discover_gemini_capabilities.",
            ));
        }
    }

    // 14. no_veo_table
    {
        let count: i64 = sqlx::query_scalar::<_, i64>(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name LIKE 'veo_%'",
        )
        .fetch_one(db)
        .await
        .unwrap_or(0);
        if count == 0 {
            checks.push(RcCheck::pass(
                "no_veo_table",
                "db",
                "No veo_* tables found — Veo not prematurely implemented.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "no_veo_table",
                "db",
                &format!("{count} veo_* table(s) found — Veo is not yet approved for this RC."),
                "sqlite3 ~/CinemaOS/cinemaos.db '.tables'",
                "Remove or gate veo_* tables before RC promotion.",
            ));
        }
    }

    // 15. no_image_gen_table
    {
        let count: i64 = sqlx::query_scalar::<_, i64>(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name LIKE 'image_gen%'",
        )
        .fetch_one(db)
        .await
        .unwrap_or(0);
        if count == 0 {
            checks.push(RcCheck::pass(
                "no_image_gen_table",
                "db",
                "No image_gen* tables found.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "no_image_gen_table", "db",
                &format!("{count} image_gen* table(s) found — image generation not yet approved for this RC."),
                "sqlite3 ~/CinemaOS/cinemaos.db '.tables'",
                "Remove or gate image_gen* tables before RC promotion.",
            ));
        }
    }

    // 16. no_autocommit_table
    {
        let count: i64 = sqlx::query_scalar::<_, i64>(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name LIKE 'auto_commit%'",
        )
        .fetch_one(db)
        .await
        .unwrap_or(0);
        if count == 0 {
            checks.push(RcCheck::pass(
                "no_autocommit_table",
                "db",
                "No auto_commit* tables found — auto-commit not enabled.",
            ));
        } else {
            checks.push(RcCheck::fail_blocker(
                "no_autocommit_table",
                "db",
                &format!("{count} auto_commit* table(s) found — auto-commit is forbidden."),
                "sqlite3 ~/CinemaOS/cinemaos.db '.tables'",
                "Remove auto_commit* tables; auto-commit must never be enabled.",
            ));
        }
    }

    // ---- Stability checks (17–24) ----

    // 17. flaky_test_fix_in_place
    {
        let path = std::path::Path::new("tests/e2e/phase-i.spec.ts");
        if path.exists() {
            match std::fs::read_to_string(path) {
                Ok(contents) => {
                    if contents.contains("waitForFunction") {
                        checks.push(RcCheck::pass(
                            "flaky_test_fix_in_place", "stability",
                            "tests/e2e/phase-i.spec.ts contains waitForFunction — flaky test fix in place.",
                        ));
                    } else {
                        checks.push(RcCheck {
                            check_name: "flaky_test_fix_in_place".to_string(),
                            category: "stability".to_string(),
                            status: "fail".to_string(),
                            severity: "blocker".to_string(),
                            command: "grep waitForFunction tests/e2e/phase-i.spec.ts".to_string(),
                            output_summary: "tests/e2e/phase-i.spec.ts exists but missing waitForFunction — flaky fix removed.".to_string(),
                            suggested_fix: "Restore waitForFunction guard in phase-i.spec.ts.".to_string(),
                        });
                    }
                }
                Err(_) => {
                    checks.push(RcCheck::warn(
                        "flaky_test_fix_in_place",
                        "stability",
                        "tests/e2e/phase-i.spec.ts found but could not be read.",
                        "Check file permissions on tests/e2e/phase-i.spec.ts.",
                    ));
                }
            }
        } else {
            checks.push(RcCheck::warn(
                "flaky_test_fix_in_place",
                "stability",
                "tests/e2e/phase-i.spec.ts not found — cannot verify flaky test fix.",
                "Ensure tests/e2e/phase-i.spec.ts exists with waitForFunction guard.",
            ));
        }
    }

    // 18. phase_p_spec_exists
    {
        let path = std::path::Path::new("tests/e2e/phase-p.spec.ts");
        if path.exists() {
            checks.push(RcCheck::pass(
                "phase_p_spec_exists",
                "stability",
                "tests/e2e/phase-p.spec.ts exists.",
            ));
        } else {
            checks.push(RcCheck::warn(
                "phase_p_spec_exists",
                "stability",
                "tests/e2e/phase-p.spec.ts not found.",
                "Create tests/e2e/phase-p.spec.ts with Phase P RC gate tests.",
            ));
        }
    }

    // 19. smoke_script_exists
    {
        let path = std::path::Path::new("scripts/workflow-release-candidate-smoke.sh");
        if path.exists() {
            checks.push(RcCheck::pass(
                "smoke_script_exists",
                "stability",
                "scripts/workflow-release-candidate-smoke.sh exists.",
            ));
        } else {
            checks.push(RcCheck::warn(
                "smoke_script_exists",
                "stability",
                "scripts/workflow-release-candidate-smoke.sh not found.",
                "Create scripts/workflow-release-candidate-smoke.sh with --confirm guard.",
            ));
        }
    }

    // 20. phase_o_gate_approved
    {
        let has_table = table_exists(db, "release_gate_decisions").await;
        if has_table {
            let count: i64 = sqlx::query_scalar::<_, i64>(
                "SELECT COUNT(*) FROM release_gate_decisions WHERE decision='approved'",
            )
            .fetch_one(db)
            .await
            .unwrap_or(0);
            if count > 0 {
                checks.push(RcCheck::pass(
                    "phase_o_gate_approved",
                    "stability",
                    &format!("Phase O gate has {count} approved decision(s)."),
                ));
            } else {
                checks.push(RcCheck::warn(
                    "phase_o_gate_approved", "stability",
                    "No approved Phase O gate decisions found.",
                    "Run Phase O readiness checks and create_release_gate_decision(approved) before RC.",
                ));
            }
        } else {
            checks.push(RcCheck::warn(
                "phase_o_gate_approved",
                "stability",
                "release_gate_decisions table not found — Phase O not applied.",
                "Apply migration 0013 and run Phase O gate workflow.",
            ));
        }
    }

    // 21. latest_manifest_no_blockers
    {
        let has_table = table_exists(db, "release_manifests").await;
        if has_table {
            let row = sqlx::query(
                "SELECT blocker_count FROM release_manifests ORDER BY created_at DESC LIMIT 1",
            )
            .fetch_optional(db)
            .await
            .unwrap_or(None);
            match row {
                Some(r) => {
                    let bc: i64 = r.try_get::<i64, _>("blocker_count").unwrap_or(0);
                    if bc == 0 {
                        checks.push(RcCheck::pass(
                            "latest_manifest_no_blockers",
                            "stability",
                            "Latest release manifest has 0 blockers.",
                        ));
                    } else {
                        checks.push(RcCheck::warn(
                            "latest_manifest_no_blockers",
                            "stability",
                            &format!("Latest release manifest has {bc} blocker(s)."),
                            "Resolve all blockers and create a new release manifest.",
                        ));
                    }
                }
                None => {
                    checks.push(RcCheck::warn(
                        "latest_manifest_no_blockers",
                        "stability",
                        "No release manifests found.",
                        "Run Phase O: run_release_readiness_checks then create_release_manifest.",
                    ));
                }
            }
        } else {
            checks.push(RcCheck::warn(
                "latest_manifest_no_blockers",
                "stability",
                "release_manifests table not found.",
                "Apply migration 0013.",
            ));
        }
    }

    // 22. tests_flaky_zero
    {
        let has_table = table_exists(db, "release_candidate_runs").await;
        if has_table {
            let count: i64 = sqlx::query_scalar::<_, i64>(
                "SELECT COUNT(*) FROM release_candidate_runs WHERE project_id=? AND tests_flaky > 0",
            )
            .bind(project_id)
            .fetch_one(db)
            .await
            .unwrap_or(0);
            if count == 0 {
                checks.push(RcCheck::pass(
                    "tests_flaky_zero",
                    "stability",
                    "No RC runs with flaky tests for this project.",
                ));
            } else {
                checks.push(RcCheck::warn(
                    "tests_flaky_zero",
                    "stability",
                    &format!("{count} RC run(s) recorded flaky tests for this project."),
                    "Investigate and fix flaky tests before RC approval.",
                ));
            }
        } else {
            checks.push(RcCheck::pass(
                "tests_flaky_zero",
                "stability",
                "No RC runs exist yet — flaky count is zero by default.",
            ));
        }
    }

    // 23. no_open_failure_replays
    {
        let has_table = table_exists(db, "commit_failure_replays").await;
        let has_table2 = if !has_table {
            table_exists(db, "ai_commit_failure_replays").await
        } else {
            false
        };
        let table_name = if has_table {
            "commit_failure_replays"
        } else if has_table2 {
            "ai_commit_failure_replays"
        } else {
            ""
        };
        if !table_name.is_empty() {
            let sql = format!(
                "SELECT COUNT(*) FROM {} WHERE project_id=? AND status != 'resolved'",
                table_name
            );
            let count: i64 = sqlx::query_scalar::<_, i64>(&sql)
                .bind(project_id)
                .fetch_one(db)
                .await
                .unwrap_or(0);
            if count == 0 {
                checks.push(RcCheck::pass(
                    "no_open_failure_replays",
                    "stability",
                    "No open failure replays for this project.",
                ));
            } else {
                checks.push(RcCheck::warn(
                    "no_open_failure_replays",
                    "stability",
                    &format!("{count} unresolved failure replay(s) for this project."),
                    "Resolve open failure replays before RC promotion.",
                ));
            }
        } else {
            checks.push(RcCheck::pass(
                "no_open_failure_replays",
                "stability",
                "failure_replays table not present — no open replays.",
            ));
        }
    }

    // 24. e2e_tests_passed (advisory)
    checks.push(RcCheck::warn(
        "e2e_tests_passed",
        "stability",
        "E2E tests cannot be run from Rust — must be verified manually.",
        "npm run test:e2e -- --retries=1",
    ));

    // ---- Build checks (25–30) — all advisory warns ----

    let advisory_build: &[(&str, &str, &str, &str)] = &[
        (
            "npm_build_passed",
            "build",
            "npm build must be verified manually.",
            "npm run build",
        ),
        (
            "npm_typecheck_passed",
            "build",
            "TypeScript typecheck must be verified manually.",
            "npm run typecheck",
        ),
        (
            "cargo_check_passed",
            "build",
            "cargo check must be verified manually.",
            "cd src-tauri && cargo check",
        ),
        (
            "package_check_passed",
            "build",
            "Package check must be verified manually.",
            "npm run package:check",
        ),
        (
            "cargo_fmt_passed",
            "build",
            "cargo fmt check must be verified manually.",
            "cd src-tauri && cargo fmt --check",
        ),
        (
            "tauri_command_registry_complete",
            "build",
            "Command registry completeness must be verified manually.",
            "grep -c 'release_candidate_gate' src-tauri/src/main.rs",
        ),
    ];
    for (name, cat, summary, fix) in advisory_build {
        checks.push(RcCheck::warn(name, cat, summary, fix));
    }

    checks
}

// ---------- 1. create_release_candidate_run ----------

#[tauri::command]
pub async fn create_release_candidate_run(
    state: State<'_, AppState>,
    project_id: String,
    rc_version: Option<String>,
) -> AppResult<Value> {
    let db = &state.db;
    let id = nid();
    let now = now_ts();
    let version = rc_version.unwrap_or_else(|| "0.0.0".to_string());

    sqlx::query(
        "INSERT INTO release_candidate_runs
         (id, created_at, project_id, rc_version, status, blocker_count, critical_count,
          warning_count, info_count, passed_count, total_checks, tests_failed, tests_flaky,
          score, actor)
         VALUES (?, ?, ?, ?, 'running', 0, 0, 0, 0, 0, 0, 0, 0, 0, 'operator')",
    )
    .bind(&id)
    .bind(&now)
    .bind(&project_id)
    .bind(&version)
    .execute(db)
    .await
    .map_err(AppError::Db)?;

    let row = sqlx::query("SELECT * FROM release_candidate_runs WHERE id=?")
        .bind(&id)
        .fetch_one(db)
        .await
        .map_err(AppError::Db)?;

    Ok(row_to_json(&row))
}

// ---------- 2. run_release_candidate_checks ----------

#[tauri::command]
pub async fn run_release_candidate_checks(
    state: State<'_, AppState>,
    confirm: bool,
    rc_run_id: String,
    project_id: String,
) -> AppResult<Vec<Value>> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "run_release_candidate_checks".to_string(),
            credits: 0,
        });
    }

    let db = &state.db;
    let now = now_ts();
    let checks = run_rc_checks_logic(db, &project_id).await;

    let mut blocker_count: i64 = 0;
    let mut critical_count: i64 = 0;
    let mut warning_count: i64 = 0;
    let mut info_count: i64 = 0;
    let mut passed_count: i64 = 0;
    let total_checks = checks.len() as i64;

    for c in &checks {
        match (c.status.as_str(), c.severity.as_str()) {
            ("fail", "blocker") => blocker_count += 1,
            ("fail", "critical") => critical_count += 1,
            ("warn", _) => warning_count += 1,
            ("pass", _) => {
                passed_count += 1;
                info_count += 1;
            }
            _ => info_count += 1,
        }
    }

    let score = score_from_counts(blocker_count, critical_count, warning_count);
    let status = if blocker_count > 0 || critical_count > 0 {
        "failed"
    } else if warning_count > 0 {
        "passed_with_warnings"
    } else {
        "passed"
    };

    // Insert check results and collect returned rows
    let mut result_rows: Vec<Value> = Vec::new();
    for c in &checks {
        let check_id = nid();
        let details_json = "{}".to_string();
        sqlx::query(
            "INSERT INTO release_candidate_check_results
             (id, created_at, rc_run_id, project_id, check_name, category, status, severity,
              command, output_summary, details_json, suggested_fix, actor)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'system')",
        )
        .bind(&check_id)
        .bind(&now)
        .bind(&rc_run_id)
        .bind(&project_id)
        .bind(&c.check_name)
        .bind(&c.category)
        .bind(&c.status)
        .bind(&c.severity)
        .bind(&c.command)
        .bind(&c.output_summary)
        .bind(&details_json)
        .bind(&c.suggested_fix)
        .execute(db)
        .await
        .map_err(AppError::Db)?;

        result_rows.push(json!({
            "id": check_id,
            "created_at": now,
            "rc_run_id": rc_run_id,
            "project_id": project_id,
            "check_name": c.check_name,
            "category": c.category,
            "status": c.status,
            "severity": c.severity,
            "command": c.command,
            "output_summary": c.output_summary,
            "details_json": details_json,
            "suggested_fix": c.suggested_fix,
            "actor": "system",
        }));
    }

    // Update the run
    sqlx::query(
        "UPDATE release_candidate_runs
         SET status=?, blocker_count=?, critical_count=?, warning_count=?, info_count=?,
             passed_count=?, total_checks=?, score=?
         WHERE id=?",
    )
    .bind(status)
    .bind(blocker_count)
    .bind(critical_count)
    .bind(warning_count)
    .bind(info_count)
    .bind(passed_count)
    .bind(total_checks)
    .bind(score)
    .bind(&rc_run_id)
    .execute(db)
    .await
    .map_err(AppError::Db)?;

    // Insert gate event
    let event_id = nid();
    let details = json!({
        "total_checks": total_checks,
        "blocker_count": blocker_count,
        "critical_count": critical_count,
        "warning_count": warning_count,
        "passed_count": passed_count,
        "score": score,
        "status": status,
    })
    .to_string();
    sqlx::query(
        "INSERT INTO release_candidate_gate_events
         (id, created_at, rc_run_id, project_id, event_type, actor, details_json)
         VALUES (?, ?, ?, ?, 'checks_run', 'operator', ?)",
    )
    .bind(&event_id)
    .bind(&now)
    .bind(&rc_run_id)
    .bind(&project_id)
    .bind(&details)
    .execute(db)
    .await
    .map_err(AppError::Db)?;

    Ok(result_rows)
}

// ---------- 3. get_release_candidate_run ----------

#[tauri::command]
pub async fn get_release_candidate_run(
    state: State<'_, AppState>,
    rc_run_id: String,
) -> AppResult<Value> {
    let db = &state.db;
    let row = sqlx::query("SELECT * FROM release_candidate_runs WHERE id=?")
        .bind(&rc_run_id)
        .fetch_optional(db)
        .await
        .map_err(AppError::Db)?;

    Ok(row.map(|r| row_to_json(&r)).unwrap_or(Value::Null))
}

// ---------- 4. list_release_candidate_runs ----------

#[tauri::command]
pub async fn list_release_candidate_runs(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Vec<Value>> {
    let db = &state.db;
    let rows = sqlx::query(
        "SELECT * FROM release_candidate_runs WHERE project_id=? ORDER BY created_at DESC LIMIT 50",
    )
    .bind(&project_id)
    .fetch_all(db)
    .await
    .map_err(AppError::Db)?;

    Ok(rows.iter().map(row_to_json).collect())
}

// ---------- 5. create_release_candidate_approval ----------

#[tauri::command]
pub async fn create_release_candidate_approval(
    state: State<'_, AppState>,
    confirm: bool,
    rc_run_id: String,
    decision: String,
    reason: Option<String>,
) -> AppResult<Value> {
    if !confirm {
        return Err(AppError::ConfirmRequired {
            action: "create_release_candidate_approval".to_string(),
            credits: 0,
        });
    }

    let db = &state.db;

    // Fetch the run
    let run_row = sqlx::query("SELECT * FROM release_candidate_runs WHERE id=?")
        .bind(&rc_run_id)
        .fetch_optional(db)
        .await
        .map_err(AppError::Db)?
        .ok_or_else(|| AppError::NotFound(format!("rc_run {rc_run_id} not found")))?;

    let run_status: String = run_row.try_get::<String, _>("status").unwrap_or_default();
    let blocker_count: i64 = run_row.try_get::<i64, _>("blocker_count").unwrap_or(0);
    let tests_failed: i64 = run_row.try_get::<i64, _>("tests_failed").unwrap_or(0);
    let tests_flaky: i64 = run_row.try_get::<i64, _>("tests_flaky").unwrap_or(0);
    let project_id: String = run_row
        .try_get::<String, _>("project_id")
        .unwrap_or_default();

    if decision == "approved" {
        if run_status != "passed" && run_status != "passed_with_warnings" {
            return Err(AppError::Invalid(format!(
                "Cannot approve RC run: status='{}' (must be 'passed' or 'passed_with_warnings').",
                run_status
            )));
        }
        if blocker_count > 0 {
            return Err(AppError::Invalid(format!(
                "Cannot approve RC run: blocker_count={blocker_count} > 0. Resolve all blockers first."
            )));
        }
        if tests_failed > 0 {
            return Err(AppError::Invalid(format!(
                "Cannot approve RC run: tests_failed={tests_failed} > 0. All tests must pass."
            )));
        }
        if tests_flaky > 0 {
            return Err(AppError::Invalid(format!(
                "Cannot approve RC run: tests_flaky={tests_flaky} > 0. No flaky tests allowed."
            )));
        }
    }

    let now = now_ts();
    let reason_s = reason.as_deref().unwrap_or("").to_string();

    // Insert gate event
    let gate_event_id = nid();
    let event_details = json!({
        "decision": decision,
        "reason": reason_s,
        "blocker_count": blocker_count,
        "tests_failed": tests_failed,
        "tests_flaky": tests_flaky,
    })
    .to_string();
    sqlx::query(
        "INSERT INTO release_candidate_gate_events
         (id, created_at, rc_run_id, project_id, event_type, actor, details_json)
         VALUES (?, ?, ?, ?, ?, 'operator', ?)",
    )
    .bind(&gate_event_id)
    .bind(&now)
    .bind(&rc_run_id)
    .bind(&project_id)
    .bind(&decision)
    .bind(&event_details)
    .execute(db)
    .await
    .map_err(AppError::Db)?;

    // Insert approval row
    let approval_id = nid();
    sqlx::query(
        "INSERT INTO release_candidate_approvals
         (id, created_at, rc_run_id, project_id, decision, reason, actor, gate_event_id)
         VALUES (?, ?, ?, ?, ?, ?, 'operator', ?)",
    )
    .bind(&approval_id)
    .bind(&now)
    .bind(&rc_run_id)
    .bind(&project_id)
    .bind(&decision)
    .bind(&reason_s)
    .bind(&gate_event_id)
    .execute(db)
    .await
    .map_err(AppError::Db)?;

    let row = sqlx::query("SELECT * FROM release_candidate_approvals WHERE id=?")
        .bind(&approval_id)
        .fetch_one(db)
        .await
        .map_err(AppError::Db)?;

    Ok(row_to_json(&row))
}

// ---------- 6. export_release_candidate_report ----------

#[tauri::command]
pub async fn export_release_candidate_report(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Value> {
    let db = &state.db;
    let exported_at = now_ts();

    // Latest run
    let run_row = sqlx::query(
        "SELECT * FROM release_candidate_runs WHERE project_id=? ORDER BY created_at DESC LIMIT 1",
    )
    .bind(&project_id)
    .fetch_optional(db)
    .await
    .map_err(AppError::Db)?;

    let (rc_run, rc_run_id, total_checks, blocker_count, warning_count, score) = match run_row {
        Some(ref r) => {
            let rid: String = r.try_get::<String, _>("id").unwrap_or_default();
            let tc: i64 = r.try_get::<i64, _>("total_checks").unwrap_or(0);
            let bc: i64 = r.try_get::<i64, _>("blocker_count").unwrap_or(0);
            let wc: i64 = r.try_get::<i64, _>("warning_count").unwrap_or(0);
            let sc: i64 = r.try_get::<i64, _>("score").unwrap_or(0);
            (row_to_json(r), rid, tc, bc, wc, sc)
        }
        None => (Value::Null, String::new(), 0i64, 0i64, 0i64, 0i64),
    };

    // Check results for latest run
    let check_rows = if !rc_run_id.is_empty() {
        sqlx::query(
            "SELECT * FROM release_candidate_check_results WHERE rc_run_id=? ORDER BY created_at ASC",
        )
        .bind(&rc_run_id)
        .fetch_all(db)
        .await
        .unwrap_or_default()
    } else {
        vec![]
    };
    let check_results: Vec<Value> = check_rows.iter().map(row_to_json).collect();

    // Gate events for latest run
    let event_rows = if !rc_run_id.is_empty() {
        sqlx::query(
            "SELECT * FROM release_candidate_gate_events WHERE rc_run_id=? ORDER BY created_at ASC",
        )
        .bind(&rc_run_id)
        .fetch_all(db)
        .await
        .unwrap_or_default()
    } else {
        vec![]
    };
    let gate_events: Vec<Value> = event_rows.iter().map(row_to_json).collect();

    // Approvals for latest run
    let approval_rows = if !rc_run_id.is_empty() {
        sqlx::query(
            "SELECT * FROM release_candidate_approvals WHERE rc_run_id=? ORDER BY created_at ASC",
        )
        .bind(&rc_run_id)
        .fetch_all(db)
        .await
        .unwrap_or_default()
    } else {
        vec![]
    };
    let approvals: Vec<Value> = approval_rows.iter().map(row_to_json).collect();

    Ok(json!({
        "project_id": project_id,
        "exported_at": exported_at,
        "rc_run": rc_run,
        "check_results": check_results,
        "gate_events": gate_events,
        "approvals": approvals,
        "total_checks": total_checks,
        "blocker_count": blocker_count,
        "warning_count": warning_count,
        "score": score,
    }))
}

// ---------- 7. explain_release_candidate_blockers ----------

#[tauri::command]
pub async fn explain_release_candidate_blockers(
    state: State<'_, AppState>,
    project_id: String,
) -> AppResult<Value> {
    let db = &state.db;

    // Fetch latest run
    let run_row = sqlx::query(
        "SELECT * FROM release_candidate_runs WHERE project_id=? ORDER BY created_at DESC LIMIT 1",
    )
    .bind(&project_id)
    .fetch_optional(db)
    .await
    .map_err(AppError::Db)?;

    let (
        rc_run_id,
        latest_run_status,
        blocker_count,
        critical_count,
        warning_count,
        tests_failed,
        tests_flaky,
        score,
    ) = match run_row.as_ref() {
        Some(r) => (
            r.try_get::<String, _>("id").unwrap_or_default(),
            r.try_get::<String, _>("status").unwrap_or_default(),
            r.try_get::<i64, _>("blocker_count").unwrap_or(0),
            r.try_get::<i64, _>("critical_count").unwrap_or(0),
            r.try_get::<i64, _>("warning_count").unwrap_or(0),
            r.try_get::<i64, _>("tests_failed").unwrap_or(0),
            r.try_get::<i64, _>("tests_flaky").unwrap_or(0),
            r.try_get::<i64, _>("score").unwrap_or(0),
        ),
        None => (
            String::new(),
            "none".to_string(),
            0i64,
            0i64,
            0i64,
            0i64,
            0i64,
            0i64,
        ),
    };

    // Blockers (fail + blocker/critical severity)
    let blockers: Vec<Value> = if !rc_run_id.is_empty() {
        let rows = sqlx::query(
            "SELECT * FROM release_candidate_check_results
             WHERE rc_run_id=? AND status='fail' AND severity IN ('blocker','critical')
             ORDER BY created_at ASC",
        )
        .bind(&rc_run_id)
        .fetch_all(db)
        .await
        .unwrap_or_default();
        rows.iter().map(row_to_json).collect()
    } else {
        vec![]
    };

    // Warnings
    let warnings: Vec<Value> = if !rc_run_id.is_empty() {
        let rows = sqlx::query(
            "SELECT * FROM release_candidate_check_results
             WHERE rc_run_id=? AND status='warn'
             ORDER BY created_at ASC",
        )
        .bind(&rc_run_id)
        .fetch_all(db)
        .await
        .unwrap_or_default();
        rows.iter().map(row_to_json).collect()
    } else {
        vec![]
    };

    // Latest approval
    let approval_row = sqlx::query(
        "SELECT * FROM release_candidate_approvals WHERE project_id=? ORDER BY created_at DESC LIMIT 1",
    )
    .bind(&project_id)
    .fetch_optional(db)
    .await
    .unwrap_or(None);
    let latest_approval = approval_row.map(|r| row_to_json(&r)).unwrap_or(Value::Null);

    let can_pass = blocker_count == 0 && tests_failed == 0 && tests_flaky == 0;

    // Build explanation
    let mut parts: Vec<String> = Vec::new();
    if rc_run_id.is_empty() {
        parts.push("No RC runs found for this project yet.".to_string());
    } else {
        parts.push(format!(
            "Latest RC run status: '{}'. Score: {}.",
            latest_run_status, score
        ));
    }
    if blocker_count > 0 {
        parts.push(format!(
            "{blocker_count} blocker(s) must be resolved before RC approval."
        ));
    }
    if critical_count > 0 {
        parts.push(format!("{critical_count} critical issue(s) detected."));
    }
    if warning_count > 0 {
        parts.push(format!("{warning_count} warning(s) present."));
    }
    if tests_failed > 0 {
        parts.push(format!(
            "{tests_failed} test(s) failed — all tests must pass for RC approval."
        ));
    }
    if tests_flaky > 0 {
        parts.push(format!(
            "{tests_flaky} flaky test(s) recorded — must be zero for RC approval."
        ));
    }
    if can_pass && !rc_run_id.is_empty() {
        parts.push("RC gate can pass: no blockers, no failed tests, no flaky tests.".to_string());
    }
    let explanation = parts.join(" ");

    // Recommended next actions
    let mut actions: Vec<String> = Vec::new();
    if rc_run_id.is_empty() {
        actions
            .push("Create an RC run first: create_release_candidate_run(project_id).".to_string());
        actions.push(
            "Then run checks: run_release_candidate_checks(confirm=true, rc_run_id, project_id)."
                .to_string(),
        );
    } else {
        if blocker_count > 0 || critical_count > 0 {
            actions.push("Resolve all blockers and critical issues shown above.".to_string());
            actions.push(
                "Re-run checks: run_release_candidate_checks(confirm=true, rc_run_id, project_id)."
                    .to_string(),
            );
        }
        if tests_failed > 0 {
            actions.push("Fix all failing tests before RC approval.".to_string());
        }
        if tests_flaky > 0 {
            actions.push(
                "Eliminate flaky tests (e.g. add waitForFunction guards) before RC approval."
                    .to_string(),
            );
        }
        if warning_count > 0 {
            actions.push(
                "Review warnings: some may require manual verification (build, typecheck, e2e)."
                    .to_string(),
            );
        }
        if can_pass {
            actions.push("Approve the RC: create_release_candidate_approval(confirm=true, rc_run_id, 'approved').".to_string());
        }
    }
    if actions.is_empty() {
        actions.push("No further action required.".to_string());
    }

    Ok(json!({
        "project_id": project_id,
        "can_pass": can_pass,
        "latest_run_status": latest_run_status,
        "blocker_count": blocker_count,
        "warning_count": warning_count,
        "critical_count": critical_count,
        "tests_failed": tests_failed,
        "tests_flaky": tests_flaky,
        "score": score,
        "blockers": blockers,
        "warnings": warnings,
        "latest_approval": latest_approval,
        "explanation": explanation,
        "recommended_next_actions": actions,
    }))
}
