#!/usr/bin/env bash
# scripts/live-capabilities.sh — Phase H: live Gemini capability discovery.
# Makes exactly ONE live API call: the model-list endpoint only.
# Classifies models into text/image/veo/embedding capability kinds.
# Prints a safe summary (no key, no tokens). Runs inspect:secrets after.
#
# Usage:
#   npm run live:capabilities -- --confirm
#
# SECURITY:
#   - Never prints the Gemini API key.
#   - Never calls generateContent, generateImage, or Veo.
#   - Never runs batch generation.
#   - Requires --confirm to proceed.

set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo ""
  echo "CinemaOS Live Capability Discovery — OPT-IN REQUIRED"
  echo ""
  echo "This script makes exactly ONE live Gemini API call:"
  echo "  1. GET /v1beta/models  (model-list only — no generation)"
  echo ""
  echo "It discovers:"
  echo "  - Available text/JSON generation models"
  echo "  - Available embedding models"
  echo "  - Whether image generation models exist for this key"
  echo "  - Whether Veo video models exist for this key"
  echo ""
  echo "Will NOT:"
  echo "  - log or print the raw API key"
  echo "  - call generateContent, generateImage, or Veo"
  echo "  - run batch generation"
  echo "  - upload anything"
  echo ""
  echo "Usage:"
  echo "  npm run live:capabilities -- --confirm"
  echo ""
  exit 1
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo ""
echo "=== CinemaOS Live Capability Discovery ==="
echo ""

# Load key from Keychain — never print it
KEY=$(security find-generic-password -s "com.cinemaos.native" -a "gemini-api-key" -w 2>/dev/null || true)
if [[ -z "$KEY" ]]; then
  echo "  ERROR: Gemini API key not found in Keychain."
  echo "  Save a key first: Command Center → Gemini key → Save"
  exit 1
fi

echo "  Key: present in Keychain (not printed)"
echo "  Calling: GET https://generativelanguage.googleapis.com/v1beta/models"
echo ""

# Fetch model list — key passed as header only, not in URL
RESPONSE=$(curl -s -f \
  -H "x-goog-api-key: $KEY" \
  "https://generativelanguage.googleapis.com/v1beta/models" || true)

unset KEY  # clear from memory immediately

if [[ -z "$RESPONSE" ]]; then
  echo "  ERROR: Empty response from Gemini models endpoint."
  exit 1
fi

TOTAL=$(echo "$RESPONSE" | python3 -c "
import sys, json
data = json.load(sys.stdin)
models = data.get('models', [])
print(len(models))
" 2>/dev/null || echo "0")

if [[ "$TOTAL" == "0" ]]; then
  echo "  WARN: No models returned. Check your API key and project billing."
  exit 1
fi

echo "  Total models returned: $TOTAL"
echo ""

# Classify and summarise — never print the key
python3 -c "
import sys, json

data = json.load(sys.stdin)
models = data.get('models', [])

text_gen, embedding, image_gen, veo, unknown = [], [], [], [], []

for m in models:
    name = m.get('name', '').replace('models/', '')
    actions = m.get('supportedGenerationMethods', [])
    nl = name.lower()
    if 'embed' in nl or 'embedContent' in actions:
        embedding.append(name)
    elif 'imagen' in nl or 'image-generation' in nl:
        image_gen.append(name)
    elif 'veo' in nl:
        veo.append(name)
    elif 'generateContent' in actions:
        text_gen.append(name)
    else:
        unknown.append(name)

print(f'  Text/JSON generation models  ({len(text_gen)}):')
for n in text_gen[:10]:
    print(f'    + {n}')
if len(text_gen) > 10:
    print(f'    ... and {len(text_gen) - 10} more')

print(f'')
print(f'  Embedding models             ({len(embedding)}):')
for n in embedding[:5]:
    print(f'    + {n}')

print(f'')
print(f'  Image generation models      ({len(image_gen)}):')
if image_gen:
    for n in image_gen[:5]:
        print(f'    + {n} [DISABLED — no generation called]')
else:
    print(f'    (none available for this key)')

print(f'')
print(f'  Veo video models             ({len(veo)}):')
if veo:
    for n in veo[:5]:
        print(f'    + {n} [DISABLED — no generation called]')
else:
    print(f'    (none available for this key)')

print(f'')
print(f'  Unknown / other models       ({len(unknown)})')
print(f'')
print(f'  Capability gate:')
print(f'    gemini_text           : {\"ENABLED\" if text_gen else \"DISABLED\"}')
print(f'    gemini_structured_json: {\"ENABLED\" if text_gen else \"DISABLED\"}')
print(f'    gemini_image          : {\"ENABLED\" if image_gen else \"DISABLED (no model)\"}')
print(f'    veo_video             : {\"ENABLED\" if veo else \"DISABLED (no model)\"}')
print(f'    gemini_embedding      : {\"ENABLED\" if embedding else \"DISABLED (no model)\"}')
" <<< "$RESPONSE"

echo ""
echo "  No key was printed. Running inspect:secrets..."
cd "$ROOT" && npm run inspect:secrets --silent
echo ""
echo "=== Capability Discovery Complete ==="
echo ""
echo "  Next: open Capability Center in the app and click"
echo "  'Discover Gemini Capabilities' to persist results to SQLite."
echo ""
