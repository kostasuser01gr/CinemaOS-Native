# Phase H — Gemini/Veo Route Discovery + Capability Gate

## Status: COMPLETE (2026-06-13)

---

## 1. What this phase does

Phase H discovers which Gemini models and routes are actually available for the
saved API key, persists safe metadata to SQLite, and adds a central capability
gate that enforces which routes may be called.

**No generation is triggered.** Discovery makes exactly one HTTP request:
`GET /v1beta/models` — the Gemini model-list endpoint. No `generateContent`,
no image generation, no Veo, no batch calls.

---

## 2. How capability discovery works

```bash
# In-app (recommended):
# Capability Center → Discover Gemini Capabilities

# Or opt-in CLI (one model-list call only):
npm run live:capabilities -- --confirm
```

Discovery flow:
1. Load Gemini key from macOS Keychain — never printed.
2. Call `GET https://generativelanguage.googleapis.com/v1beta/models` once.
3. Classify each model into a capability kind (see below).
4. Delete previous `gemini_capabilities` rows; insert fresh metadata.
5. Write one `command_logs` entry and one `quota_events` row (0 credits).
6. Return `GeminiCapabilitiesResult` — safe metadata only, no key content.

---

## 3. Capability classification

| Model name pattern | Capability kind |
|---|---|
| Contains `embed` or `embedContent` action | `embedding` |
| Contains `imagen` or `image-generation` | `image_generation` |
| Contains `veo` | `veo_video` |
| Has `generateContent` action | `text_generation` |
| None of the above | `unknown` |

Aggregate flags derived:
- `text_generation` — any `text_generation` model present
- `structured_json` — same as `text_generation` (uses `generateContent`)
- `image_generation_available` — any `image_generation` model present
- `veo_video_available` — any `veo_video` model present
- `embedding_available` — any `embedding` model present

---

## 4. What it costs

`GET /v1beta/models` is a free metadata call. It does not count toward
Gemini generation quotas. `quota_events` records it with `credits_estimated=0`
and `credits_confirmed=0`.

---

## 5. Why it does not generate media

- The command only calls `list_models_detailed()` — a single `GET` request.
- `generateContent`, `generateImage`, and Veo routes are never called.
- Image and Veo models in the list are classified and stored as metadata only.
- The capability gate defaults `gemini_image` and `veo_video` to **disabled**
  even when models are present, until a future phase implements them explicitly.

---

## 6. Capability gate

```typescript
import { canUseGeminiRoute } from "@lib/capabilities";

const gate = canUseGeminiRoute("gemini_text", capabilities);
// { allowed: true, reason: "Text generation models available" }

const imageGate = canUseGeminiRoute("gemini_image", capabilities);
// { allowed: false, reason: "Image generation not available for this key — disabled" }
```

Gate rules:
- `null` capabilities (no discovery run) → all routes return `allowed: false`
- `gemini_text` / `gemini_structured_json` → enabled if `text_generation=true`
- `gemini_image` → enabled only if `image_generation_available=true`
- `veo_video` → enabled only if `veo_video_available=true`
- `gemini_embedding` → enabled only if `embedding_available=true`
- Unknown routes → `allowed: false` always

---

## 7. How disabled routes are shown

The **Capability Center** panel (Production group) shows:
- Key present/missing
- Last discovery timestamp + model count
- Each route with a green/red dot and reason string
- Disabled routes section listing the route name and why it's blocked

---

## 8. How to verify no key leakage

```bash
npm run inspect:secrets
# → No Gemini-shaped key or configured sentinel found

# After live capability discovery:
npm run live:capabilities -- --confirm
# → runs inspect:secrets automatically at the end
```

The `live:capabilities` script calls `unset KEY` immediately after using it
in the `curl` header. The key never appears in process arguments, logs, SQLite,
or script output.

---

## 9. How to rerun discovery

- **In-app**: Capability Center → Discover Gemini Capabilities
- **CLI**: `npm run live:capabilities -- --confirm`
- **After key rotation**: rerun discovery; previous rows are cleared first

---

## 10. How this prepares for Veo/image generation

Phase H does not implement image or Veo generation. It:
1. Identifies which models are available.
2. Stores their token limits and supported actions.
3. Sets `image_generation_available` / `veo_video_available` flags in SQLite.
4. Exposes the capability gate helper for future commands to check before acting.

A future phase can call `canUseGeminiRoute("gemini_image", caps)` before
attempting any image generation, and will receive `allowed: false` with a
reason string if the key does not support it.

---

## 11. SQLite schema

Migration `0006_gemini_capabilities.sql`:

```sql
CREATE TABLE gemini_capabilities (
    id                   TEXT PRIMARY KEY,
    discovered_at        TEXT NOT NULL,
    model_name           TEXT NOT NULL,
    display_name         TEXT NOT NULL DEFAULT '',
    version              TEXT NOT NULL DEFAULT '',
    supported_actions_json TEXT NOT NULL DEFAULT '[]',
    input_token_limit    INTEGER NOT NULL DEFAULT 0,
    output_token_limit   INTEGER NOT NULL DEFAULT 0,
    capability_kind      TEXT NOT NULL DEFAULT 'unknown',
    available            INTEGER NOT NULL DEFAULT 1,
    notes                TEXT NOT NULL DEFAULT '',
    raw_redacted_json    TEXT
);
```

**No secrets stored.** `raw_redacted_json` is reserved for future use and is
always NULL in the current implementation.

---

## 12. Acceptance criteria

| Criterion | Status |
|---|---|
| `cargo fmt` passes | PASS |
| `cargo check` passes (0 errors) | PASS |
| `npm run typecheck` passes | PASS |
| `npm run build` passes | PASS |
| `npm run test:e2e:trace` → 88/88 | PASS |
| `npm run smoke` → clean | PASS |
| `npm run inspect:db` → invariants verified | PASS |
| `npm run inspect:secrets` → no tokens | PASS |
| `npm run package:check` → 29/29 | PASS |
| `discover_gemini_capabilities` refuses without `confirm=true` | PASS |
| Capability metadata contains no key/token content | PASS |
| `canUseGeminiRoute` disables unknown routes | PASS |
| Image route disabled when not in metadata | PASS |
| Veo route disabled when not in metadata | PASS |
| `live:capabilities` exists and refuses without `--confirm` | PASS |
| Capability Center panel renders | PASS |
| Discover button works in mock mode | PASS |
| No image/Veo generation triggered | PASS |
| No paid media generation triggered | PASS |
| All 76 prior tests still pass (now 88 total) | PASS |
