#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="last_fare_ep1"
ROOT="${CINEMAOS_PROJECT_ROOT:-$HOME/CinemaOS/projects/$PROJECT_ID}"
DB="${CINEMAOS_DB:-$HOME/CinemaOS/cinemaos.db}"
MEDIA="$ROOT/media/seed"
FFMPEG="${FFMPEG:-$(command -v ffmpeg)}"
FFPROBE="${FFPROBE:-$(command -v ffprobe)}"

test -f "$DB"
mkdir -p "$MEDIA" "$ROOT/captions/overlays" "$ROOT/overlays" "$ROOT/clips/norm" "$ROOT/renders/final"

codes=(S1-01 S1-02 S1-03 S2-01 S2-02 S2-03 S3-01 S3-02 S3-03 S4-01 S5-01 S7-03)
durations=(7 7 6 7 7 7 7 6 7 7 6 6)
colors=(08111f 101526 071722 15111f 091624 131524 071923 111329 0b1823 151827 101521 05070d)

for i in "${!codes[@]}"; do
  n=$((i + 1))
  code="${codes[$i]}"
  duration="${durations[$i]}"
  out="$MEDIA/$(printf '%02d' "$n")_${code}.mp4"
  actual_duration=""
  if [[ -s "$out" ]]; then
    actual_duration="$("$FFPROBE" -v error -show_entries format=duration -of default=nw=1:nk=1 "$out")"
  fi
  if [[ ! -s "$out" ]] || ! awk -v actual="$actual_duration" -v expected="$duration" \
    'BEGIN { exit !(actual >= expected - 0.05 && actual <= expected + 0.05) }'; then
    if [[ "$i" -eq 11 ]]; then
      video_filter="fade=t=in:st=0:d=0.4,fade=t=out:st=$((duration - 2)):d=2"
      source_color="000000"
    else
      video_filter="drawbox=x=70:y=120:w=940:h=1680:color=0x1b3147@0.24:t=8,drawbox=x=$((120 + i * 34)):y=880:w=280:h=20:color=0xb7d5ee@0.70:t=fill,drawbox=x=$((120 + i * 34)):y=920:w=$((180 + i * 24)):h=8:color=0x5d86aa@0.72:t=fill,vignette=PI/5"
      source_color="${colors[$i]}"
    fi
    "$FFMPEG" -hide_banner -loglevel error -y \
      -f lavfi -i "color=c=0x${source_color}:s=1080x1920:r=24:d=$duration" \
      -f lavfi -i "anoisesrc=color=pink:amplitude=0.012:sample_rate=48000:d=$duration" \
      -vf "$video_filter" \
      -c:v libx264 -preset ultrafast -crf 30 -pix_fmt yuv420p \
      -c:a aac -b:a 96k -shortest "$out"
  fi
  "$FFPROBE" -v error -select_streams v:0 \
    -show_entries stream=width,height -of csv=p=0 "$out" | grep -q '^1080,1920$'
done

swift "$(dirname "$0")/generate-text-overlay.swift" "$ROOT/overlays/watermark.png" "CinemaOS  Last Fare" watermark
swift "$(dirname "$0")/generate-text-overlay.swift" "$ROOT/captions/overlays/cap_1.png" "One more." caption
swift "$(dirname "$0")/generate-text-overlay.swift" "$ROOT/captions/overlays/cap_2.png" "Pier 9. The old loading row." caption
swift "$(dirname "$0")/generate-text-overlay.swift" "$ROOT/captions/overlays/cap_3.png" "You work late often?" caption

cat >"$ROOT/captions/export.srt" <<'SRT'
1
00:00:15,000 --> 00:00:17,000
One more.

2
00:00:28,500 --> 00:00:31,500
Pier 9. The old loading row.

3
00:00:42,500 --> 00:00:45,500
You work late often?
SRT

sql_file="$(mktemp /tmp/cinemaos-media-seed.XXXXXX.sql)"
trap 'rm -f "$sql_file"' EXIT
{
  echo "PRAGMA foreign_keys=ON;"
  echo "BEGIN;"
  start=0
  for i in "${!codes[@]}"; do
    n=$((i + 1))
    shot="shot_$n"
    asset="seed_shot_$n"
    code="${codes[$i]}"
    duration="${durations[$i]}"
    rel="media/seed/$(printf '%02d' "$n")_${code}.mp4"
    bytes="$(stat -f%z "$ROOT/$rel")"
    printf "INSERT INTO assets(id,project_id,shot_id,filename,type,source,rel_path,duration,resolution,fps,status,rating,version,seed,bytes,notes,created_at) VALUES('%s','%s','%s','%s','video','FFmpeg deterministic dev seed','%s',%s,'1080x1920',24,'approved',0,1,%s,%s,'Non-branded local development placeholder',datetime('now')) ON CONFLICT(id) DO UPDATE SET rel_path=excluded.rel_path,duration=excluded.duration,resolution=excluded.resolution,fps=excluded.fps,status='approved',bytes=excluded.bytes;\n" \
      "$asset" "$PROJECT_ID" "$shot" "$(basename "$rel")" "$rel" "$duration" "$n" "$bytes"
    printf "UPDATE shots SET clip_id='%s',status='approved' WHERE id='%s';\n" "$asset" "$shot"
    printf "DELETE FROM timeline_items WHERE id='seed_ti_%s';\n" "$n"
    printf "INSERT INTO timeline_items(id,track_id,project_id,ref_kind,ref_id,start,trim_in,trim_out,dur,vol,muted,fade_in,fade_out,transition,duck,ord,payload) VALUES('seed_ti_%s','tk_video','%s','asset','%s',%s,0,%s,%s,0,0,0,0,'cut',0,%s,NULL);\n" \
      "$n" "$PROJECT_ID" "$asset" "$start" "$duration" "$duration" "$i"
    start=$((start + duration))
  done
  echo "DELETE FROM timeline_items WHERE track_id='tk_video' AND id NOT LIKE 'seed_ti_%';"
  printf "UPDATE timeline_items SET dur=%s WHERE id='ti_wm';\n" "$start"
  printf "UPDATE timeline_items SET dur=%s WHERE id IN ('ti_mus','ti_rain');\n" "$start"
  echo "UPDATE captions SET start=15.0,end=17.0 WHERE id='cap_1';"
  echo "UPDATE captions SET start=28.5,end=31.5 WHERE id='cap_2';"
  echo "UPDATE captions SET start=42.5,end=45.5 WHERE id='cap_3';"
  echo "COMMIT;"
} >"$sql_file"
sqlite3 "$DB" <"$sql_file"

echo "Seeded ${#codes[@]} deterministic clips under $MEDIA"
echo "Timeline duration: ${start}s"
