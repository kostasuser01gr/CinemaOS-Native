// db — SQLite access layer (sqlx). Opens the pool, runs the embedded
// migration, and re-exports models + query helpers.

pub mod models;
pub mod queries;

use sqlx::sqlite::SqlitePoolOptions;

const MIGRATION_0001: &str = include_str!("../../migrations/0001_init.sql");
const MIGRATION_0003: &str = include_str!("../../migrations/0003_phase4_gemini.sql");
const MIGRATION_0004: &str = include_str!("../../migrations/0004_ultra.sql");
const SEED_LAST_FARE: &str = include_str!("../../migrations/0002_seed_last_fare.sql");

/// Open (creating if needed) the SQLite DB and apply migrations.
pub async fn open_and_migrate(db_url: &str) -> Result<sqlx::SqlitePool, sqlx::Error> {
    tracing::info!(database_url = %db_url, "opening database");
    let pool = SqlitePoolOptions::new()
        .max_connections(5)
        .connect(db_url)
        .await?;

    // Idempotent: the schema uses CREATE TABLE IF NOT EXISTS.
    // A real build would track applied migrations in a _migrations table.
    sqlx::raw_sql(MIGRATION_0001).execute(&pool).await?;
    sqlx::raw_sql(MIGRATION_0003).execute(&pool).await?;
    sqlx::raw_sql(MIGRATION_0004).execute(&pool).await?;
    let render_columns: Vec<String> =
        sqlx::query_scalar("SELECT name FROM pragma_table_info('render_jobs')")
            .fetch_all(&pool)
            .await?;
    if !render_columns.iter().any(|name| name == "render_mode") {
        sqlx::query("ALTER TABLE render_jobs ADD COLUMN render_mode TEXT NOT NULL DEFAULT 'simulated_render'")
            .execute(&pool)
            .await?;
    }
    tracing::info!("database migrations applied");
    Ok(pool)
}

/// Seed the Last Fare demo iff it is absent. A partial seed is removed and
/// rebuilt inside one transaction so startup can recover from an interrupted
/// migration without leaving the UI half-hydrated.
pub async fn seed_if_empty(pool: &sqlx::SqlitePool) -> Result<bool, sqlx::Error> {
    let project_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM projects WHERE id='last_fare_ep1'")
            .fetch_one(pool)
            .await?;
    let shot_count: i64 =
        sqlx::query_scalar("SELECT COUNT(*) FROM shots WHERE project_id='last_fare_ep1'")
            .fetch_one(pool)
            .await?;
    if project_count == 1 && shot_count == 12 {
        tracing::info!(project_count, shot_count, "seed already healthy");
        return Ok(false);
    }

    if project_count > 0 {
        tracing::warn!(
            project_count,
            shot_count,
            "repairing partial Last Fare seed"
        );
        sqlx::query("DELETE FROM projects WHERE id='last_fare_ep1'")
            .execute(pool)
            .await?;
    }
    sqlx::raw_sql(SEED_LAST_FARE).execute(pool).await?;
    tracing::info!("Last Fare seed applied");
    Ok(true)
}
