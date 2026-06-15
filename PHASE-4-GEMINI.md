# Phase 4 Gemini

## Implemented

- macOS Keychain storage through Rust `security-framework`.
- Native commands: `save_gemini_key`, `delete_gemini_key`,
  `test_gemini_key`, `list_gemini_models`, `generate_text`, and
  `generate_structured_json`.
- Frontend receives only credential metadata: `key_exists`, `status`,
  `last_tested`, and `available_models`.
- SQLite route rows for `gemini_text`, `gemini_structured_json`,
  `gemini_image`, and `veo_video`.
- Confirmed Gemini actions: `/adapt-script`, `/generate-prompts`,
  `/create-character-bible`, `/create-location-bible`, and
  `/run-qa-ai-review`.
- Dry-run (`--dry-run`) and manual prompt-only (`--manual`) modes.
- Strict schemas, validate-before-write transactions, bounded failed-response
  diagnostics, quota events, and command logs.
- Natural-language suggestions resolve to the same slash-command previews.

## Security

The raw key exists only in the password input during entry, Tauri IPC during
save, macOS Keychain, and the private Rust client during a request. It is never
returned to the frontend, stored in SQLite/localStorage, or included in logs and
errors. Keychain writes use the native API, not a shell command or process
argument.

The ignored local-secret patterns are in `.gitignore`. A development file
fallback is not enabled because native Keychain storage is implemented.

## Routes and fallback

`gemini_text` and `gemini_structured_json` are detected by listing models that
support `generateContent`. Missing keys and unsupported routes return a manual
prompt fallback. Image and Veo are deliberately `manual_fallback`; Phase 4 does
not queue or call them.

## Verification

```bash
cd src-tauri && cargo check && cd ..
npm run typecheck
npm run build
npm run test:e2e:trace
npm run smoke

sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT route,status,checked_at FROM api_route_status ORDER BY route;"
sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT command,level,msg FROM command_logs ORDER BY id DESC LIMIT 20;"
sqlite3 ~/CinemaOS/cinemaos.db \
  "SELECT action,error,length(response) FROM ai_debug_responses ORDER BY at DESC;"
```

Playwright artifacts live in `output/playwright/`. Use a non-secret sentinel
with `rg -a` to verify traces/logs contain no key material.

## Deferred

- Gemini image generation
- Veo generation and `/queue-veo`
- Google Drive OAuth
