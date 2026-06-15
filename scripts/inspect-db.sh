#!/usr/bin/env bash
set -euo pipefail

DB_PATH="${CINEMAOS_DB:-$HOME/CinemaOS/cinemaos.db}"
test -f "$DB_PATH"

echo "Database: $DB_PATH"

# Verify Phase A migration tables exist
echo "--- Phase A migration tables ---"
for tbl in agent_runs workflow_nodes workflow_edges project_snapshots health_checks performance_events; do
  count=$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='$tbl';")
  if [ "$count" -eq 1 ]; then
    echo "  OK  $tbl"
  else
    echo "  MISSING  $tbl"
    exit 1
  fi
done

sqlite3 -header -column "$DB_PATH" <<'SQL'
SELECT title, episode, phase FROM projects ORDER BY created_at;
SELECT COUNT(*) AS shot_count FROM shots;
SELECT COUNT(*) AS timeline_item_count FROM timeline_items;
SELECT COUNT(*) AS caption_count FROM captions;
SELECT id, preset, status, render_mode, progress, stage, started_at, finished_at
FROM render_jobs ORDER BY started_at DESC LIMIT 5;
WITH latest AS (
  SELECT run_id FROM qa_checks ORDER BY at DESC LIMIT 1
)
SELECT COUNT(*) AS total,
       SUM(CASE WHEN ok = 1 THEN 1 ELSE 0 END) AS passed,
       ROUND(100.0 * SUM(CASE WHEN ok = 1 THEN 1 ELSE 0 END) / COUNT(*)) AS score
FROM qa_checks WHERE run_id = (SELECT run_id FROM latest);
SELECT ts, level, source, command, msg
FROM command_logs ORDER BY id DESC LIMIT 10;

SELECT COUNT(*) AS agent_run_count FROM agent_runs;
SELECT COUNT(*) AS workflow_node_count FROM workflow_nodes;
SELECT COUNT(*) AS snapshot_count FROM project_snapshots;
SQL

test "$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM shots;")" -eq 12
test "$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM timeline_items;")" -gt 0
test "$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM captions;")" -gt 0
test "$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM render_jobs WHERE preset='Final Submission' AND status='done';")" -gt 0
test "$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM render_jobs WHERE preset='Final Submission' AND status='done' AND render_mode='real_render';")" -gt 0
test "$(sqlite3 "$DB_PATH" "SELECT COUNT(DISTINCT run_id) FROM qa_checks;")" -gt 0
timeline_duration="$(sqlite3 "$DB_PATH" "SELECT SUM(dur) FROM timeline_items WHERE project_id='last_fare_ep1' AND track_id='tk_video';")"
awk -v duration="$timeline_duration" 'BEGIN { exit !(duration >= 75 && duration <= 90) }'
test "$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM qa_checks WHERE run_id=(SELECT run_id FROM qa_checks ORDER BY at DESC LIMIT 1) AND check_id='dur' AND ok=1;")" -eq 1
test "$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM qa_checks WHERE run_id=(SELECT run_id FROM qa_checks ORDER BY at DESC LIMIT 1) AND ok=0 AND check_id='drive';")" -eq 1
test "$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM qa_checks WHERE run_id=(SELECT run_id FROM qa_checks ORDER BY at DESC LIMIT 1) AND ok=0 AND check_id!='drive';")" -eq 0

FINAL_PATH="${CINEMAOS_PROJECT_ROOT:-$HOME/CinemaOS/projects/last_fare_ep1}/renders/final/final.mp4"
test -s "$FINAL_PATH"
final_duration="$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$FINAL_PATH")"
awk -v duration="$final_duration" 'BEGIN { exit !(duration >= 75 && duration <= 90) }'

LOG_DIR="${CINEMAOS_PROJECT_ROOT:-$HOME/CinemaOS/projects/last_fare_ep1}/logs"
find "$LOG_DIR" -maxdepth 1 -type f -name 'render_*.log' -print -quit | grep -q .
echo "Database and render-log invariants verified."
