#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="last_fare_ep1"
ROOT="${CINEMAOS_PROJECT_ROOT:-$HOME/CinemaOS/projects/$PROJECT_ID}"
DB="${CINEMAOS_DB:-$HOME/CinemaOS/cinemaos.db}"
FFPROBE="${FFPROBE:-$(command -v ffprobe)}"

count="$(find "$ROOT/media/seed" -maxdepth 1 -type f -name '*.mp4' | wc -l | tr -d ' ')"
test "$count" -eq 12

while IFS= read -r file; do
  probe="$("$FFPROBE" -v error \
    -show_entries stream=codec_type,codec_name,width,height -of csv=p=0 "$file")"
  echo "$(basename "$file"): $probe"
  echo "$probe" | grep -q 'h264,video,1080,1920'
  echo "$probe" | grep -q 'aac,audio'
done < <(find "$ROOT/media/seed" -maxdepth 1 -type f -name '*.mp4' | sort)

linked="$(sqlite3 "$DB" "SELECT COUNT(*) FROM shots s JOIN assets a ON a.id=s.clip_id WHERE s.project_id='$PROJECT_ID' AND a.rel_path LIKE 'media/seed/%';")"
timeline="$(sqlite3 "$DB" "SELECT COUNT(*) FROM timeline_items WHERE project_id='$PROJECT_ID' AND track_id='tk_video' AND ref_id LIKE 'seed_shot_%';")"
approved="$(sqlite3 "$DB" "SELECT COUNT(*) FROM shots WHERE project_id='$PROJECT_ID' AND status='approved' AND clip_id IS NOT NULL;")"
timeline_duration="$(sqlite3 "$DB" "SELECT printf('%.3f',SUM(dur)) FROM timeline_items WHERE project_id='$PROJECT_ID' AND track_id='tk_video';")"
media_duration="$(
  while IFS= read -r file; do
    "$FFPROBE" -v error -show_entries format=duration -of default=nw=1:nk=1 "$file"
  done < <(find "$ROOT/media/seed" -maxdepth 1 -type f -name '*.mp4' | sort) |
    awk '{ total += $1 } END { printf "%.3f", total }'
)"
caption_end="$(sqlite3 "$DB" "SELECT printf('%.3f',MAX(end)) FROM captions WHERE project_id='$PROJECT_ID';")"
echo "linked assets: $linked; video timeline items: $timeline; approved shots: $approved"
echo "media duration: ${media_duration}s; SQLite video duration: ${timeline_duration}s; last caption: ${caption_end}s"
test "$linked" -eq 12
test "$timeline" -eq 12
test "$approved" -eq 12
awk -v duration="$media_duration" 'BEGIN { exit !(duration >= 75 && duration <= 90) }'
awk -v duration="$timeline_duration" 'BEGIN { exit !(duration >= 75 && duration <= 90) }'
awk -v caption="$caption_end" -v duration="$timeline_duration" 'BEGIN { exit !(caption <= duration) }'
test -s "$ROOT/captions/export.srt"
test -s "$ROOT/overlays/watermark.png"
test "$(find "$ROOT/captions/overlays" -maxdepth 1 -type f -name 'cap_*.png' | wc -l | tr -d ' ')" -eq 3
echo "Real media seed verified."
