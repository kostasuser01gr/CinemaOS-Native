#!/usr/bin/env bash
set -euo pipefail

DB_PATH="${CINEMAOS_DB:-$HOME/CinemaOS/cinemaos.db}"
PROJECT_ROOT="${CINEMAOS_PROJECT_ROOT:-$HOME/CinemaOS/projects/last_fare_ep1}"
TMP_DUMP="$(mktemp)"
trap 'rm -f "$TMP_DUMP"' EXIT

if test -f "$DB_PATH"; then
  sqlite3 "$DB_PATH" .dump > "$TMP_DUMP"
fi

SCAN_PATHS=(output "$PROJECT_ROOT/logs" "$TMP_DUMP")
EXISTING=()
for path in "${SCAN_PATHS[@]}"; do
  test -e "$path" && EXISTING+=("$path")
done

if test "${#EXISTING[@]}" -gt 0 &&
  rg -a -n 'AIza[0-9A-Za-z_-]{30,}' "${EXISTING[@]}"; then
  echo "Potential Google API key material found in artifacts." >&2
  exit 1
fi

if test -n "${CINEMAOS_SECRET_SENTINEL:-}" &&
  rg -a -F -n "$CINEMAOS_SECRET_SENTINEL" "${EXISTING[@]}"; then
  echo "Secret sentinel found in artifacts." >&2
  exit 1
fi

echo "No Gemini-shaped key or configured sentinel found in UI artifacts, logs, or DB dump."
