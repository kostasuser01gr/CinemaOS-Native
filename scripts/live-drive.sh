#!/usr/bin/env bash
# scripts/live-drive.sh — opt-in live Google Drive smoke test.
#
# NEVER runs automatically.  Pass --confirm explicitly.
# NEVER logs or prints raw OAuth tokens (access_token, refresh_token).
# Uploads a tiny (< 200 B) text file, then deletes it — no user media involved.
#
# Usage:
#   npm run live:drive -- --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  cat <<'EOF'
CinemaOS Live Drive Smoke — OPT-IN REQUIRED

This script performs a minimal live Google Drive test:
  1. Checks for a Drive refresh token in macOS Keychain
  2. Exchanges it for an access token (never printed)
  3. Creates a temporary test folder in your Drive
  4. Uploads a < 200 B plain-text test file
  5. Verifies the upload exists
  6. Deletes the test folder and file (cleanup)
  7. Runs the secret leak scan

Prerequisites:
  • Connect Drive in the app first:
      npm run tauri:dev → Delivery Center → Connect Drive
  • DRIVE_CLIENT_ID must have been set at build time

Usage:
  npm run live:drive -- --confirm

For a full delivery upload flow use the Delivery Center UI:
  Build Pack → Upload to Drive → Verify Upload

Will NOT:
  - print access_token or refresh_token
  - store tokens in SQLite
  - upload user media
  - run without explicit --confirm
EOF
  exit 1
fi

echo "=== CinemaOS Live Drive Smoke ==="
echo ""

# ── Check Keychain for refresh token ─────────────────────────────────────────
RT=$(security find-generic-password -s "com.cinemaos.native" -a "drive-refresh-token" -w 2>/dev/null) || RT=""

if [[ -z "$RT" ]]; then
  echo "Drive refresh token not found in Keychain."
  echo ""
  echo "To connect Drive:"
  echo "  1. Run: npm run tauri:dev"
  echo "  2. Navigate to Delivery Center → Google Drive → Connect Drive"
  echo "  3. Complete OAuth flow in your browser"
  echo "  4. Re-run: npm run live:drive -- --confirm"
  echo ""
  echo "Drive smoke: SKIPPED (not connected — expected without prior OAuth)"
  exit 0
fi

CLIENT_ID="${DRIVE_CLIENT_ID:-}"
if [[ -z "$CLIENT_ID" ]]; then
  echo "DRIVE_CLIENT_ID env var not set."
  echo "Set it at build time: DRIVE_CLIENT_ID=<your-id> npm run tauri:build"
  echo "Drive smoke: SKIPPED (DRIVE_CLIENT_ID not set)"
  unset RT
  exit 0
fi

# ── Refresh access token (never print it) ────────────────────────────────────
echo "Refreshing access token..."
TOKEN_RESP=$(curl -sf -X POST "https://oauth2.googleapis.com/token" \
  --data-urlencode "client_id=${CLIENT_ID}" \
  --data-urlencode "refresh_token=${RT}" \
  --data-urlencode "grant_type=refresh_token") || {
  echo "FAILED: token refresh network error"
  unset RT
  exit 1
}

AT=$(echo "$TOKEN_RESP" | python3 -c "
import sys, json
d = json.load(sys.stdin)
if 'error' in d:
    print('ERROR:', d['error'].get('message','unknown'), file=sys.stderr)
    sys.exit(1)
print(d['access_token'])
" 2>&1) || {
  echo "FAILED: could not parse access_token: $AT"
  unset RT
  exit 1
}

echo "  Token refreshed (not printed)"

# ── Create a temporary test folder ───────────────────────────────────────────
echo "Creating test folder..."
FOLDER_RESP=$(curl -sf -X POST "https://www.googleapis.com/drive/v3/files" \
  -H "Authorization: Bearer ${AT}" \
  -H "Content-Type: application/json" \
  -d '{"name":"CinemaOS-DriveSmoke-DeleteMe","mimeType":"application/vnd.google-apps.folder"}') || {
  echo "FAILED: create folder request error"
  unset RT AT
  exit 1
}

FOLDER_ID=$(echo "$FOLDER_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])" 2>/dev/null) || {
  echo "FAILED: could not parse folder id"
  unset RT AT
  exit 1
}

echo "  Test folder created [id redacted]"

# ── Upload a tiny test file ───────────────────────────────────────────────────
echo "Uploading test file (< 200 B)..."
TEST_CONTENT="CinemaOS Drive smoke OK"
UPLOAD_RESP=$(curl -sf -X POST \
  "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id" \
  -H "Authorization: Bearer ${AT}" \
  -F "metadata={\"name\":\"cinemaos-drive-smoke.txt\",\"parents\":[\"${FOLDER_ID}\"]};type=application/json;charset=UTF-8" \
  -F "file=${TEST_CONTENT};type=text/plain") || {
  echo "FAILED: upload request error"
  curl -sf -X DELETE "https://www.googleapis.com/drive/v3/files/${FOLDER_ID}" \
    -H "Authorization: Bearer ${AT}" >/dev/null 2>&1 || true
  unset RT AT FOLDER_ID
  exit 1
}

FILE_ID=$(echo "$UPLOAD_RESP" | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])" 2>/dev/null) || {
  echo "FAILED: could not parse uploaded file id"
  unset RT AT FOLDER_ID
  exit 1
}

echo "  Upload: PASSED [id redacted]"

# ── Verify file exists ────────────────────────────────────────────────────────
echo "Verifying upload..."
VERIFY_RESP=$(curl -sf \
  "https://www.googleapis.com/drive/v3/files?q=%27${FOLDER_ID}%27+in+parents&fields=files(name)" \
  -H "Authorization: Bearer ${AT}") || {
  echo "FAILED: verification request error"
  unset RT AT FOLDER_ID FILE_ID
  exit 1
}

FILE_COUNT=$(echo "$VERIFY_RESP" | python3 -c "import sys,json; print(len(json.load(sys.stdin)['files']))" 2>/dev/null) || FILE_COUNT=0

if [[ "$FILE_COUNT" -lt 1 ]]; then
  echo "FAILED: uploaded file not found in folder"
  unset RT AT FOLDER_ID FILE_ID
  exit 1
fi

echo "  Verify: PASSED (${FILE_COUNT} file(s) found)"

# ── Cleanup: delete test folder (and its contents) ───────────────────────────
echo "Cleaning up test folder..."
curl -sf -X DELETE "https://www.googleapis.com/drive/v3/files/${FOLDER_ID}" \
  -H "Authorization: Bearer ${AT}" >/dev/null 2>&1 && echo "  Cleanup: done" || echo "  Cleanup: failed (delete manually)"

unset RT AT FOLDER_ID FILE_ID

echo ""
echo "=== Live Drive acceptance: ALL PASSED ==="
echo ""
echo "Running secret leak scan..."
npm run inspect:secrets
echo "Secret leak scan: PASSED"
