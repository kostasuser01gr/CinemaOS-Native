#!/usr/bin/env bash
# scripts/live-gemini.sh — opt-in live Gemini smoke test.
#
# NEVER runs automatically.  Pass --confirm explicitly.
# NEVER logs or prints the raw Gemini API key.
# Uses tiny/cheap prompts only (no batch generation, no Veo, no images).
#
# Usage:
#   npm run live:gemini -- --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  cat <<'EOF'
CinemaOS Live Gemini Smoke — OPT-IN REQUIRED

This script makes exactly TWO live Gemini API calls:
  1. generate_text smoke       (max 20 output tokens)
  2. generate_structured_json  (max 50 output tokens)

Estimated cost: < 0.001 credits.
Required:  Gemini API key saved in macOS Keychain.

Usage:
  npm run live:gemini -- --confirm

Will NOT:
  - log or print the raw API key
  - run batch generation
  - call Veo or image routes
  - upload anything
EOF
  exit 1
fi

echo "=== CinemaOS Live Gemini Smoke ==="
echo ""

# Load key from Keychain — never echo it.
GEMINI_KEY=$(security find-generic-password -s "com.cinemaos.native" -a "gemini-api-key" -w 2>/dev/null) || {
  echo "ERROR: Gemini key not found in macOS Keychain."
  echo "Save it first: npm run tauri:dev → Settings → Save API Key"
  exit 1
}

GEMINI_MODEL="gemini-2.0-flash"
BASE_URL="https://generativelanguage.googleapis.com/v1beta/models"

echo "Key loaded from Keychain. Running text smoke..."

# ── 1. Text smoke ────────────────────────────────────────────────────────────
TEXT_RESP=$(curl -sf -X POST \
  "${BASE_URL}/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "contents":[{"parts":[{"text":"Reply with exactly: CinemaOS Gemini live smoke OK"}]}],
    "generationConfig":{"maxOutputTokens":20}
  }') || {
  echo "FAILED: curl error — check network and key validity"
  unset GEMINI_KEY
  exit 1
}

TEXT_OUT=$(echo "$TEXT_RESP" | python3 -c "
import sys, json
d = json.load(sys.stdin)
if 'error' in d:
    print('ERROR:', d['error'].get('message', 'unknown'), file=sys.stderr)
    sys.exit(1)
print(d['candidates'][0]['content']['parts'][0]['text'].strip())
" 2>&1) || {
  echo "FAILED: $TEXT_OUT"
  unset GEMINI_KEY
  exit 1
}

if [[ "$TEXT_OUT" != "CinemaOS Gemini live smoke OK" ]]; then
  echo "FAILED: unexpected response: $TEXT_OUT"
  unset GEMINI_KEY
  exit 1
fi

echo "  Text smoke: PASSED"

# ── 2. Structured JSON smoke ──────────────────────────────────────────────────
echo "Running structured JSON smoke..."

STRUCT_RESP=$(curl -sf -X POST \
  "${BASE_URL}/${GEMINI_MODEL}:generateContent?key=${GEMINI_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "contents":[{"parts":[{"text":"Return this JSON object exactly: {\"status\":\"ok\",\"system\":\"CinemaOS\",\"test\":\"structured_json\"}"}]}],
    "generationConfig":{"maxOutputTokens":50,"responseMimeType":"application/json"}
  }') || {
  echo "FAILED: curl error on structured JSON smoke"
  unset GEMINI_KEY
  exit 1
}

python3 -c "
import sys, json
d = json.load(sys.stdin)
if 'error' in d:
    print('ERROR:', d['error'].get('message', 'unknown'), file=sys.stderr)
    sys.exit(1)
text = d['candidates'][0]['content']['parts'][0]['text']
parsed = json.loads(text)
assert parsed.get('status') == 'ok', f'status mismatch: {parsed}'
assert parsed.get('system') == 'CinemaOS', f'system mismatch: {parsed}'
assert parsed.get('test') == 'structured_json', f'test mismatch: {parsed}'
" <<< "$STRUCT_RESP" 2>&1 || {
  echo "FAILED: structured JSON response did not match expected shape"
  unset GEMINI_KEY
  exit 1
}

echo "  Structured JSON smoke: PASSED"

# ── Cleanup and secret scan ───────────────────────────────────────────────────
unset GEMINI_KEY

echo ""
echo "=== Live Gemini acceptance: ALL PASSED ==="
echo ""
echo "Running secret leak scan to confirm key did not appear in artifacts..."
npm run inspect:secrets
echo "Secret leak scan: PASSED"
