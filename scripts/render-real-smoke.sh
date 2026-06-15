#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="last_fare_ep1"
ROOT="${CINEMAOS_PROJECT_ROOT:-$HOME/CinemaOS/projects/$PROJECT_ID}"
DB="${CINEMAOS_DB:-$HOME/CinemaOS/cinemaos.db}"
FFMPEG="${FFMPEG:-$(command -v ffmpeg)}"
FFPROBE="${FFPROBE:-$(command -v ffprobe)}"
OUT="$ROOT/renders/final/final.mp4"
LIST="$ROOT/clips/norm/seed-list.txt"
PROBE_FILE="$ROOT/renders/final/final.ffprobe.json"
LOG="$ROOT/logs/render_phase4d_real_smoke.log"

"$(dirname "$0")/seed-media.sh"
mkdir -p "$(dirname "$OUT")" "$(dirname "$LIST")" "$(dirname "$LOG")"
if ! sqlite3 "$DB" "SELECT name FROM pragma_table_info('render_jobs');" | grep -qx render_mode; then
  sqlite3 "$DB" "ALTER TABLE render_jobs ADD COLUMN render_mode TEXT NOT NULL DEFAULT 'simulated_render';"
fi

sqlite3 "$DB" "SELECT a.rel_path FROM timeline_items ti JOIN assets a ON a.id=ti.ref_id WHERE ti.project_id='$PROJECT_ID' AND ti.track_id='tk_video' ORDER BY ti.ord;" \
  | while IFS= read -r rel; do printf "file '%s'\n" "$ROOT/$rel"; done >"$LIST"

timeline_duration="$(sqlite3 "$DB" "SELECT SUM(dur) FROM timeline_items WHERE project_id='$PROJECT_ID' AND track_id='tk_video';")"
fade_start="$(awk -v duration="$timeline_duration" 'BEGIN { printf "%.3f", duration - 2 }')"

"$FFMPEG" -hide_banner -loglevel info -y \
  -f concat -safe 0 -i "$LIST" \
  -loop 1 -i "$ROOT/overlays/watermark.png" \
  -loop 1 -i "$ROOT/captions/overlays/cap_1.png" \
  -loop 1 -i "$ROOT/captions/overlays/cap_2.png" \
  -loop 1 -i "$ROOT/captions/overlays/cap_3.png" \
  -filter_complex "[0:v]fade=t=in:st=0:d=0.5,fade=t=out:st=${fade_start}:d=2[v0];[v0][1:v]overlay=W-w-32:H-h-48:format=auto[v1];[v1][2:v]overlay=(W-w)/2:H-h-150:format=auto:enable='between(t,15.0,17.0)'[v2];[v2][3:v]overlay=(W-w)/2:H-h-150:format=auto:enable='between(t,28.5,31.5)'[v3];[v3][4:v]overlay=(W-w)/2:H-h-150:format=auto:enable='between(t,42.5,45.5)'[vout]" \
  -map "[vout]" -map 0:a? -c:v libx264 -preset veryfast -crf 18 \
  -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 192k -shortest "$OUT" \
  >"$LOG" 2>&1

"$FFPROBE" -v quiet -print_format json -show_format -show_streams "$OUT" >"$PROBE_FILE"
job_id="phase4d-real-$(date +%s)"
bytes="$(stat -f%z "$OUT")"
sqlite3 "$DB" <<SQL
INSERT INTO render_jobs(id,project_id,preset,render_mode,status,progress,stage,out_path,bytes,probe_json,log_path,started_at,finished_at)
VALUES('$job_id','$PROJECT_ID','Final Submission','real_render','done',100,'Done','renders/final/final.mp4',$bytes,
CAST(readfile('$PROBE_FILE') AS TEXT),'logs/$(basename "$LOG")',datetime('now'),datetime('now'));
INSERT INTO command_logs(project_id,ts,level,source,command,msg)
VALUES('$PROJECT_ID',strftime('%H:%M','now'),'ok','render','render.start','Final Submission complete (real_render) → renders/final/final.mp4');
SQL

(cd src-tauri && cargo run --quiet -- --qa-project "$PROJECT_ID")
"$FFPROBE" -v error -select_streams v:0 -show_entries stream=width,height,codec_name \
  -show_entries format=duration -of json "$OUT"
video_codec="$("$FFPROBE" -v error -select_streams v:0 -show_entries stream=codec_name -of default=nw=1:nk=1 "$OUT")"
audio_codec="$("$FFPROBE" -v error -select_streams a:0 -show_entries stream=codec_name -of default=nw=1:nk=1 "$OUT")"
final_duration="$("$FFPROBE" -v error -show_entries format=duration -of default=nw=1:nk=1 "$OUT")"
test "$video_codec" = "h264"
test "$audio_codec" = "aac"
awk -v duration="$final_duration" 'BEGIN { exit !(duration >= 75 && duration <= 90) }'
test "$(sqlite3 "$DB" "SELECT COUNT(*) FROM qa_checks WHERE run_id=(SELECT run_id FROM qa_checks ORDER BY at DESC LIMIT 1) AND check_id='dur' AND ok=1;")" -eq 1
test "$(sqlite3 "$DB" "SELECT COUNT(*) FROM qa_checks WHERE run_id=(SELECT run_id FROM qa_checks ORDER BY at DESC LIMIT 1) AND ok=0 AND check_id!='drive';")" -eq 0
echo "Real final render verified: $OUT"
