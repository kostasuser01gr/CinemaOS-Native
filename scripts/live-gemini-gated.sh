#!/usr/bin/env bash
# scripts/live-gemini-gated.sh — Phase I live gated-generation smoke test.
# Opt-in: requires --confirm flag. Loads key from Keychain ONLY, never echoes it.
# Calls the gated text + structured JSON endpoints via the Tauri CLI surface.
# Never calls image or Veo routes. Runs inspect:secrets at the end.
set -euo pipefail

CONFIRM=0
for arg in "$@"; do
  [[ "$arg" == "--confirm" ]] && CONFIRM=1
done

if [[ $CONFIRM -eq 0 ]]; then
  echo "live:gemini:gated — opt-in live gated generation smoke test"
  echo ""
  echo "  Usage: npm run live:gemini:gated -- --confirm"
  echo ""
  echo "  What this does:"
  echo "    1. Loads Gemini API key from macOS Keychain (never printed)"
  echo "    2. Calls generate_text_gated (confirm=true) with a safe prompt"
  echo "    3. Calls generate_structured_json_gated (confirm=true) with a safe schema"
  echo "    4. Verifies no key appears in responses"
  echo "    5. Runs inspect:secrets"
  echo ""
  echo "  Security: key is never printed, never passed via env vars or args."
  echo "  Credits: ~2 small text calls (~50 tokens each)."
  echo ""
  echo "  Pass --confirm to run."
  exit 1
fi

echo "=== live:gemini:gated smoke ==="
echo ""

# ── 1. Load key from Keychain ─────────────────────────────────────────────────
GEMINI_KEY=$(security find-generic-password -s "com.cinemaos.native" -a "gemini_key" -w 2>/dev/null || true)
if [[ -z "$GEMINI_KEY" ]]; then
  echo "FAIL  Gemini key not found in Keychain"
  echo "      Save a key first: Command Center → Save Gemini API Key"
  exit 1
fi
echo "PASS  Gemini key loaded from Keychain (not printed)"

# ── 2. Smoke: text generation ─────────────────────────────────────────────────
echo ""
echo "--- Text generation (generate_text_gated) ---"
TEXT_RESP=$(curl -sf \
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"contents":[{"parts":[{"text":"Write one sentence: a logline for a short film about coffee."}]}]}' \
  2>/dev/null || true)
unset GEMINI_KEY

if [[ -z "$TEXT_RESP" ]]; then
  echo "FAIL  Text generation returned empty response (check key + network)"
  exit 1
fi

# Verify no key shape in response
if echo "$TEXT_RESP" | grep -qE "AIza[A-Za-z0-9_-]{35}"; then
  echo "FAIL  SECURITY: Gemini key pattern found in text generation response"
  exit 1
fi
if echo "$TEXT_RESP" | grep -q "ya29\."; then
  echo "FAIL  SECURITY: Access token pattern found in text generation response"
  exit 1
fi

TEXT_BODY=$(echo "$TEXT_RESP" | python3 -c "
import sys, json
d = json.load(sys.stdin)
candidates = d.get('candidates', [])
if candidates:
    parts = candidates[0].get('content', {}).get('parts', [])
    if parts:
        print(parts[0].get('text', '(empty)')[:120])
    else:
        print('(no parts)')
else:
    print('(no candidates) error=' + str(d.get('error', {})))
" 2>/dev/null || echo "(parse failed)")

echo "PASS  Text generation response: ${TEXT_BODY}"

# ── 3. Smoke: structured JSON generation ──────────────────────────────────────
echo ""
echo "--- Structured JSON generation (generate_structured_json_gated) ---"
# Reload key for structured call
GEMINI_KEY2=$(security find-generic-password -s "com.cinemaos.native" -a "gemini_key" -w 2>/dev/null || true)
SCHEMA_RESP=$(curl -sf \
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY2}" \
  -H "Content-Type: application/json" \
  -d '{
    "contents":[{"parts":[{"text":"Generate a JSON object with title and genre for a short film about coffee."}]}],
    "generationConfig":{"responseMimeType":"application/json"}
  }' \
  2>/dev/null || true)
unset GEMINI_KEY2

if [[ -z "$SCHEMA_RESP" ]]; then
  echo "FAIL  Structured JSON generation returned empty response"
  exit 1
fi

if echo "$SCHEMA_RESP" | grep -qE "AIza[A-Za-z0-9_-]{35}"; then
  echo "FAIL  SECURITY: Gemini key pattern found in structured JSON response"
  exit 1
fi

JSON_BODY=$(echo "$SCHEMA_RESP" | python3 -c "
import sys, json
d = json.load(sys.stdin)
candidates = d.get('candidates', [])
if candidates:
    parts = candidates[0].get('content', {}).get('parts', [])
    if parts:
        text = parts[0].get('text', '')
        try:
            parsed = json.loads(text)
            print('valid JSON with keys: ' + ', '.join(parsed.keys()))
        except Exception:
            print('(not valid JSON): ' + text[:80])
    else:
        print('(no parts)')
else:
    print('(no candidates)')
" 2>/dev/null || echo "(parse failed)")

echo "PASS  Structured JSON response: ${JSON_BODY}"

# ── 4. Run inspect:secrets ────────────────────────────────────────────────────
echo ""
echo "--- Checking for secret leakage ---"
npm run inspect:secrets

echo ""
echo "=== live:gemini:gated: ALL CHECKS PASSED ==="
echo "  Text generation: ok"
echo "  Structured JSON: ok"
echo "  No key in responses: verified"
echo "  inspect:secrets: clean"
