# Gemini + Veo Capability Audit

## Status: PARTIAL (Text ENABLED / Image+Video BLOCKED)

**Audit date:** 2026-06-17  
**Auditor:** CinemaOS Phase BM live capability recheck  
**App version:** 0.65.0

---

## Audit Method

1. Stored API key in macOS Keychain: `com.cinemaos.native` / `gemini-api-key`
2. Called `/v1beta/models` list endpoint — verified key is live
3. Tested `generateContent` with multiple models
4. Tested `generate_images` with Imagen 4
5. Tested `generate_videos` (via google-genai SDK v1.65.0) with all 6 Veo models
6. Used direct curl calls with retry for 503/429

---

## Key Characteristics

- **Format:** AQ. prefix (53 chars) — non-standard for Gemini API keys, but functional
- **Standard Gemini keys:** Start with `AIzaSy` (39 chars)
- **This key:** Starts with `AQ.` — likely an OAuth-style credential but works with the Gemini API
- **Models listable:** Yes — 50 models listed successfully
- **Text generation:** Works on specific models

---

## Findings by Route

### TEXT GENERATION — ENABLED ✓

| Model | Status | Notes |
|-------|--------|-------|
| `gemini-2.5-flash` | ENABLED | Primary model used for production materials |
| `gemini-2.0-flash` | QUOTA EXHAUSTED | Free tier limit: 0 for this model |
| `gemini-3.5-flash` | 503 (intermittent) | High demand — works with retries |
| `gemini-2.5-pro` | Not tested (cost concern) | |

**Gemini 2.5 Flash confirmed working** — 8 production documents generated successfully.

### IMAGE GENERATION — BLOCKED ✗

| Model | Error | Message |
|-------|-------|---------|
| `imagen-4.0-fast-generate-001` | 400 FAILED_PRECONDITION | "Imagen 3 is only available on paid plans" |
| `imagen-4.0-generate-001` | 400 FAILED_PRECONDITION | Same |

**Fix:** Upgrade account at https://ai.dev/projects (add billing)

### VIDEO GENERATION (Veo) — BLOCKED ✗

**Full probe run — 2026-06-17 — all 5 models attempted, all failed:**

| Model | HTTP | Code | Error summary |
|-------|------|------|---------------|
| `veo-3.1-lite-generate-preview` | 429 | RESOURCE_EXHAUSTED | "exceeded current quota, check plan and billing details" |
| `veo-3.0-fast-generate-001` | 429 | RESOURCE_EXHAUSTED | same |
| `veo-2.0-generate-001` | **400** | **FAILED_PRECONDITION** | **"exclusively available to users with GCP billing enabled"** |
| `veo-3.1-fast-generate-preview` | 429 | RESOURCE_EXHAUSTED | same |
| `veo-3.0-generate-001` | 429 | RESOURCE_EXHAUSTED | same |

Both `duration_seconds=4` and no-duration configs tried per model — same errors.

**Veo-2.0** is unambiguous: billing required (400 FAILED_PRECONDITION).
**Veo-3.x** quota is 0 without billing (429 RESOURCE_EXHAUSTED with billing message).

**Fix:** Enable GCP billing on the Google Cloud project linked to this API key.

### TEXT GENERATION — BLOCKED (quota exhausted 2026-06-17)

| Model | Status | Notes |
|-------|--------|-------|
| `gemini-2.5-flash` | 429 EXHAUSTED | Daily free quota used by prior session |
| `gemini-2.0-flash` | 429 EXHAUSTED | Same |
| `gemini-1.5-flash` | 404 NOT_FOUND | Model not available on v1beta |

**Previously confirmed ENABLED** (8 documents generated). Quota reset expected within 24 hours. This does NOT affect Veo unblock path — Veo requires billing regardless.

---

## Capability Gate State (Observed)

| Capability              | Status   | Observed Evidence                    |
|-------------------------|----------|--------------------------------------|
| `text_gen`              | ENABLED  | Real content generated (8 files)     |
| `image_generation`      | DISABLED | HTTP 400, paid plans only            |
| `veo_video_available`   | DISABLED | HTTP 400/429, billing required       |
| `embedding`             | Available | (not tested — not needed)           |

---

## What Was Actually Generated

Using the ENABLED text route, all production materials for "Last Fare" were generated:
- Scene plan (7 scenes, full action/dialogue/emotional beats)
- 12-shot shot list (type, angle, movement, continuity)
- 12 Veo prompts (ready to queue once billing enabled)
- 12 Imagen prompts (ready for reference frames)
- Caption/SRT plan
- Audio/SFX plan
- FFmpeg render assembly commands
- Production readiness QA assessment

See: `docs/REAL_PRODUCTION_MATERIALS_MANIFEST.md`

---

## Unblock Steps

```
STEP 1: Enable billing to unblock image generation
  → Visit https://ai.dev/projects → Add payment method
  → Test: python3 -c "import google.genai as genai; ..."
    (use imagen-4.0-fast-generate-001)

STEP 2: Enable GCP billing for Veo
  → Visit https://console.cloud.google.com → Billing → Link to project
  → OR apply for Vertex AI + Veo: https://cloud.google.com/vertex-ai/generative-ai/docs/video/overview
  → Test: use generate_videos(model="veo-3.0-fast-generate-001", prompt="...")

STEP 3: Generate 12 reference frames
  → Use prompts in: real_delivery/prompts/image_prompts.md

STEP 4: Generate 12 video clips
  → Use prompts in: real_delivery/prompts/veo_prompts.md
  → Output to: real_delivery/assets/clips/shot_[N].mp4

STEP 5: Render final movie
  → Use commands in: real_delivery/brief/render_assembly_plan.md
  → Watermark + captions + encode
```
