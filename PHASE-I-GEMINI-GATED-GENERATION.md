# Phase I — Production Gemini Text + Structured JSON Pipeline

## Summary

Phase I adds the gated Gemini generation pipeline: `generate_text_gated` and
`generate_structured_json_gated` Rust commands with full security gates, a
GeminiProductionPanel UI component, the `live:gemini:gated` CLI script, and 15
new Playwright tests (89–103).

## Security Invariants (enforced throughout)

- Gemini API key loaded from macOS Keychain only — never logged, never returned
  to frontend, never passed via environment variables or command arguments
- All generation requires `confirm=true` — returns `AppError::ConfirmRequired`
  if missing
- Capability gate checked server-side (DB query on `gemini_capabilities` table)
  before every generation call
- Model validated against discovered capabilities before use
- Full audit trail written to `gemini_gated_events` table per call
- Key-shaped strings redacted from all error messages before logging
- No image generation — no Veo generation — no batch calls
- Playwright traces do not contain key material (`inspect:secrets` clean)

## New Rust Files

### `src-tauri/migrations/0007_gated_generation.sql`
- 7 `ALTER TABLE ADD COLUMN` on `quota_events`: model, action, prompt_tokens_est,
  output_tokens_limit, credits_estimated, credits_confirmed, confirmation_source
- New table `gemini_gated_events`: per-call audit with route, action, model,
  confirmation_source, token estimates, credits, status, validation_errors,
  error_redacted, retry_suggested

### `src-tauri/src/commands/gen_gated.rs`
- `generate_text_gated(confirm, prompt, model?, system?, action?)` →
  `GatedTextResult { ok, text, model, route, tokens_estimated, retry_suggested }`
- `generate_structured_json_gated(confirm, prompt, schema, model?, system?, action?)` →
  `GatedStructuredResult { ok, value, model, route, tokens_estimated, validation_errors, retry_suggested }`
- Inline JSON schema validator: type/required/enum/properties, max 10 errors
- `redact_key(s, key)` helper: replaces key + `AIza`/`ya29.`/`access_token`/
  `refresh_token` patterns in error strings before logging or returning
- Both commands write to `gemini_gated_events` + `api_route_status` on success/failure

## New TypeScript

### `src/commands/types.ts`
- `GatedTextResult`, `GatedStructuredResult` interfaces

### `src/commands/index.ts`
- `genGated` namespace: `generateText(confirm, prompt, model?, system?, action?)`
  and `generateStructuredJson(confirm, prompt, schema, model?, system?, action?)`

### `src/store/mockBackend.ts`
- `generate_text_gated`: rejects without `confirm`, returns mock text response
- `generate_structured_json_gated`: rejects without `confirm`, returns object
  with keys matching schema properties

### `src/store/index.ts`
- `ModuleKey` extended with `'gemini_prod'`
- State: `gatedTextResult: GatedTextResult | null`, `gatedStructuredResult: GatedStructuredResult | null`
- Actions: `generateTextGated(prompt, model?, system?)`,
  `generateStructuredJsonGated(prompt, schema, model?, system?)`

### `src/components/GeminiProductionPanel.tsx`
- Text generation smoke button (`btn-generate-text-gated`)
- Structured JSON smoke button (`btn-generate-structured-json-gated`)
- Result panels with status, model, route, tokens, validation errors
- Security invariants list (read-only)
- `data-testid="gemini-production-panel"`

### Nav
- "Gemini Production" added to Production group in `App.tsx`

## New Script

### `scripts/live-gemini-gated.sh` → `npm run live:gemini:gated`
- Exits 1 without `--confirm`
- Loads key from Keychain via `security find-generic-password`
- Calls `generateContent` (text), then `generateContent` with
  `responseMimeType: application/json` (structured)
- Unsets key variable immediately after each curl call
- Verifies no `AIza`/`ya29.` pattern in responses
- Runs `npm run inspect:secrets` at the end

## New Tests

`tests/e2e/phase-i.spec.ts` — tests 89–103:

| # | Test |
|---|------|
| 89 | `generate_text_gated` refuses without confirm |
| 90 | `generate_text_gated` returns text result in mock mode |
| 91 | `generate_text_gated` result contains no raw API key |
| 92 | `generate_structured_json_gated` refuses without confirm |
| 93 | `generate_structured_json_gated` returns structured result |
| 94 | `generate_structured_json_gated` result contains no raw API key |
| 95 | Gemini Production panel renders via nav |
| 96 | Text button triggers mock and shows result |
| 97 | Structured JSON button triggers mock and shows result |
| 98 | No image/Veo generation called |
| 99 | `tokens_estimated` is a positive integer |
| 100 | Mock returns object with schema keys |
| 101 | `live-gemini-gated.sh` guard mirrors mock guard |
| 102 | Store `generateTextGated` updates `gatedTextResult` slice |
| 103 | Store `generateStructuredJsonGated` updates `gatedStructuredResult` slice |

## Acceptance Criteria

| Check | Result |
|-------|--------|
| `cargo fmt` | ✓ clean |
| `cargo check` | ✓ 0 errors, 39 warnings (pre-existing) |
| `npm run typecheck` | ✓ clean |
| `npm run test:e2e` | ✓ 103/103 |
| `npm run package:check` | ✓ 35/35 |
| Migration 0007 present | ✓ |
| `live:gemini:gated` exits 1 without `--confirm` | ✓ |
| No Gemini key in mock responses | ✓ (tests 91, 94) |
| No image/Veo generation | ✓ (test 98, spec-level review) |
| Capability gate enforced server-side | ✓ (DB query before every call) |
| Audit trail in `gemini_gated_events` | ✓ |
