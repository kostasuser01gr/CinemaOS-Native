# Real Movie Generation — Blockers Report

## Status: BLOCKED

The real AI-generated movie for "Last Fare" cannot be created at this time.
This document records each blocker precisely so an operator can resolve them.

---

## Blocker 1 — No Gemini API Key in Keychain

**Severity:** CRITICAL — nothing runs without this  
**Gate:** `scripts/live-capabilities.sh` line: `security find-generic-password -s "com.cinemaos.native" -a "gemini-api-key" -w`  
**Observed result:** `security: SecKeychainSearchCopyNext: The specified item could not be found.`  
**Full Keychain search:** No entries for "cinemaos" or "gemini" found anywhere in the login keychain.

**What this blocks:** All Gemini API calls — text generation, image generation, and Veo video generation are all routed through the single stored key. Without it, capability discovery returns empty; all generation gates stay `DISABLED`.

**How to fix:** Add a valid Gemini API key to the macOS Keychain:
```bash
security add-generic-password \
  -s "com.cinemaos.native" \
  -a "gemini-api-key" \
  -w "YOUR_GEMINI_API_KEY_HERE"
```
Then re-run `npm run live:capabilities` to confirm the key is live.

---

## Blocker 2 — Veo Access Not Available on Standard Gemini API

**Severity:** CRITICAL — required for all video clips  
**Gate:** `src/lib/capabilities.ts` — `canUseGeminiRoute()` checks `veo_video_available: true` in capability metadata  
**Observed result:** Veo is not listed in the standard Gemini model API response. It requires **Google Cloud Vertex AI** access with explicit Veo model allowlisting — a separate application process distinct from standard Gemini API access.

**What this blocks:** The `gen_queue_veo` Tauri command (`src-tauri/src/commands/gen.rs`) will receive a `RouteUnavailable` error even if a key is present. All 12 planned video clips cannot be generated.

**How to fix:**
1. Apply for Veo access via Google Cloud: https://cloud.google.com/vertex-ai/generative-ai/docs/video/overview
2. Provision a Vertex AI project with Veo enabled
3. Update `src/lib/capabilities.ts` capability detection to check the Vertex AI endpoint
4. Store Vertex AI credentials separately (service account JSON or access token) in the Keychain

Note: Standard Gemini API (`generativelanguage.googleapis.com`) does NOT provide Veo. Vertex AI (`aiplatform.googleapis.com`) is the correct endpoint.

---

## Blocker 3 — Existing final.mp4 is Not AI-Generated

**Severity:** INFORMATIONAL — already known, documented here for completeness  
**File:** `/Users/user/CinemaOS/projects/last_fare_ep1/renders/final/final.mp4`  
**Actual source:** FFmpeg concat of 12 local seeded placeholder clips from `scripts/seed-media.sh` — solid-colour MP4 fragments with embedded metadata, NOT real video content  
**SHA-256:** `84c7ac0fea7455ba31ded269c450af19c4d0d12f2f32b29ba34f9be2996dda3c`

The existing file satisfies the render pipeline format contract but contains no real footage. Once Blockers 1 and 2 are resolved, the `gen_queue_veo` flow will replace these placeholder clips with real Veo-generated video, after which `npm run render:smoke` will re-render a real `final.mp4`.

---

## Summary

| # | Blocker                             | Severity | Fix Owner   |
|---|-------------------------------------|----------|-------------|
| 1 | No Gemini key in macOS Keychain     | CRITICAL | Operator    |
| 2 | Veo requires Vertex AI — not in std API | CRITICAL | Google / Operator |
| 3 | Existing final.mp4 is seeded placeholder | Informational | Resolved by fixing 1+2 |

**Estimated operator effort to unblock:** 30–60 minutes (key add is instant; Veo access approval is days to weeks from Google).
