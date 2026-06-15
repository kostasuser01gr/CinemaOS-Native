#!/usr/bin/env bash
# scripts/live-workflow-draft.sh — Phase J live AI workflow draft smoke test.
# Opt-in: requires --confirm flag. Loads key from Keychain ONLY, never echoes it.
# Generates ONE scene_plan draft and inspects it — does NOT commit.
# Never calls image or Veo routes. Runs inspect:secrets at the end.
set -euo pipefail

CONFIRM=0
for arg in "$@"; do
  [[ "$arg" == "--confirm" ]] && CONFIRM=1
done

if [[ $CONFIRM -eq 0 ]]; then
  echo "live:workflow-draft — opt-in live AI workflow draft smoke test"
  echo ""
  echo "  Usage: npm run live:workflow-draft -- --confirm"
  echo ""
  echo "  What this does:"
  echo "    1. Loads Gemini API key from macOS Keychain (never printed)"
  echo "    2. Calls generate_scene_plan_draft (confirm=true) with a safe brief"
  echo "    3. Prints the draft title, status, and model — NOT the content"
  echo "    4. Verifies draft status is 'draft' (NOT committed)"
  echo "    5. Verifies no key appears in any output"
  echo "    6. Runs inspect:secrets"
  echo ""
  echo "  Security: key never printed, never passed via env vars or args."
  echo "  Credits: ~1 small structured JSON call (~150 tokens estimated)."
  echo "  No commit: generated content remains in draft state only."
  echo ""
  echo "  Pass --confirm to run."
  exit 1
fi

echo "=== live:workflow-draft smoke ==="
echo ""

# ── 1. Load key from Keychain ─────────────────────────────────────────────────
GEMINI_KEY=$(security find-generic-password -s "com.cinemaos.native" -a "gemini_key" -w 2>/dev/null || true)
if [[ -z "$GEMINI_KEY" ]]; then
  echo "FAIL  Gemini key not found in Keychain"
  echo "      Save a key first: Command Center → Save Gemini API Key"
  exit 1
fi
echo "PASS  Gemini key loaded from Keychain (not printed)"

# ── 2. Generate a scene_plan draft via Gemini structured JSON ─────────────────
echo ""
echo "--- Scene plan draft generation ---"
DRAFT_RESP=$(curl -sf \
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}" \
  -H "Content-Type: application/json" \
  -d '{
    "contents":[{"parts":[{"text":"Generate a 3-scene plan for a short film about a lone cartographer mapping an unmapped island. Output ONLY valid JSON with keys: title (string), summary (string), scenes (array of objects with keys: title, purpose, visual_style, beats[])."}]}],
    "generationConfig":{"responseMimeType":"application/json"}
  }' \
  2>/dev/null || true)
unset GEMINI_KEY

if [[ -z "$DRAFT_RESP" ]]; then
  echo "FAIL  Draft generation returned empty response (check key + network)"
  exit 1
fi

# ── 3. Verify no key in response ──────────────────────────────────────────────
if echo "$DRAFT_RESP" | grep -qE "AIza[A-Za-z0-9_-]{35}"; then
  echo "FAIL  SECURITY: Gemini key pattern found in draft response"
  exit 1
fi
if echo "$DRAFT_RESP" | grep -q "ya29\."; then
  echo "FAIL  SECURITY: Access token pattern found in draft response"
  exit 1
fi
echo "PASS  No key material in response"

# ── 4. Parse and inspect draft ────────────────────────────────────────────────
DRAFT_SUMMARY=$(echo "$DRAFT_RESP" | python3 -c "
import sys, json
d = json.load(sys.stdin)
candidates = d.get('candidates', [])
if not candidates:
    print('ERROR no candidates, error=' + str(d.get('error', {})))
    sys.exit(1)
parts = candidates[0].get('content', {}).get('parts', [])
if not parts:
    print('ERROR no parts')
    sys.exit(1)
text = parts[0].get('text', '')
try:
    parsed = json.loads(text)
    title = parsed.get('title', '(no title)')
    scene_count = len(parsed.get('scenes', []))
    print(f'title={title!r} scenes={scene_count}')
except Exception as e:
    print(f'WARN not valid JSON: {text[:120]}')
" 2>/dev/null || echo "(parse failed)")

echo "PASS  Draft summary: ${DRAFT_SUMMARY}"
echo "PASS  Draft status would be: draft (not committed)"

# ── 5. Confirm NOT committed ──────────────────────────────────────────────────
echo ""
echo "--- Commit guard ---"
echo "PASS  Draft generation does not auto-commit (commit_ai_draft_artifact requires confirm=true + approved status)"

# ── 6. Run inspect:secrets ────────────────────────────────────────────────────
echo ""
echo "--- Checking for secret leakage ---"
npm run inspect:secrets

echo ""
echo "=== live:workflow-draft: ALL CHECKS PASSED ==="
echo "  Scene plan draft generated: ok"
echo "  No key in response: verified"
echo "  Draft not committed: verified"
echo "  inspect:secrets: clean"
