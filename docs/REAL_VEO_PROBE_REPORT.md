# Real Veo Probe Report — "Last Fare" Episode 1

## Decision: STOP

**Probe date:** 2026-06-17  
**Probe attempts:** 10 (5 models × 2 duration configs each)  
**Probe result:** FAILED — no operation started on any model  
**probe_01.mp4:** DOES NOT EXIST (zero bytes written)

---

## Probe Configuration

| Field | Value |
|-------|-------|
| Prompt | EXT. CITY STREET - NIGHT. A black rideshare sedan idles at the kerb in heavy rain. Wet asphalt reflects cyan and amber neon. Vertical 9:16 handheld close-up. Slow push toward the driver door. Practical street-light illumination only. Cold underexposed neo-noir thriller aesthetic. No text, no logos, no watermarks. |
| Aspect ratio | 9:16 |
| Number of videos | 1 |
| Duration configs tried | duration_seconds=4, duration_seconds=5, no duration |
| Output path | /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/clips/probe_01.mp4 |

---

## Error Log — All 10 Attempts

| # | Model | Duration config | HTTP | Code | Error |
|---|-------|-----------------|------|------|-------|
| 1 | veo-3.1-lite-generate-preview | duration_seconds=4 | 429 | RESOURCE_EXHAUSTED | "exceeded current quota, check plan and billing details" |
| 2 | veo-3.1-lite-generate-preview | no duration | 429 | RESOURCE_EXHAUSTED | same |
| 3 | veo-3.0-fast-generate-001 | duration_seconds=4 | 429 | RESOURCE_EXHAUSTED | same |
| 4 | veo-3.0-fast-generate-001 | no duration | 429 | RESOURCE_EXHAUSTED | same |
| 5 | veo-3.1-fast-generate-preview | duration_seconds=4 | 429 | RESOURCE_EXHAUSTED | same |
| 6 | veo-3.1-fast-generate-preview | no duration | 429 | RESOURCE_EXHAUSTED | same |
| 7 | veo-2.0-generate-001 | duration_seconds=5 | **400** | **FAILED_PRECONDITION** | **"exclusively available to users with GCP billing enabled"** |
| 8 | veo-2.0-generate-001 | no duration | **400** | **FAILED_PRECONDITION** | same |
| 9 | veo-3.0-generate-001 | duration_seconds=4 | 429 | RESOURCE_EXHAUSTED | same |
| 10 | veo-3.0-generate-001 | no duration | 429 | RESOURCE_EXHAUSTED | same |

---

## Probe File Verification

| Check | Result |
|-------|--------|
| File exists | NO |
| File size | N/A — never written |
| ffprobe | N/A |
| Duration | N/A |
| Codec | N/A |
| Resolution | N/A |
| Aspect ratio | N/A |
| SHA-256 | N/A |
| Playable | NO |
| Quality verdict | N/A |

---

## Cost Estimate

| Item | Value |
|------|-------|
| Probe cost | €0.00 (probe never started — no credits spent) |
| Estimated cost per clip | UNKNOWN (requires successful probe) |
| Estimated 12-clip total | UNKNOWN |
| Under €50 budget | UNKNOWN — cannot estimate without successful probe |

---

## Root Cause

**Singular blocker: GCP billing not enabled.**

- Veo 2.0: HTTP 400 FAILED_PRECONDITION — explicit message: "The model models/veo-2.0-generate-001 is exclusively available to users with Google Cloud Platform billing enabled."
- Veo 3.x (all 5 variants): HTTP 429 RESOURCE_EXHAUSTED — billing-gated quota (quota=0 without billing)
- Text models: HTTP 429 RESOURCE_EXHAUSTED — daily free-tier quota exhausted from prior session (irrelevant to Veo block; will reset within 24h)

This is not a rate limit, not a temporary error, not a configuration issue. No parameter change, model switch, duration tweak, or SDK configuration can bypass this. The only fix is enabling GCP billing.

---

## Under €50: UNKNOWN

Budget gate cannot be evaluated without a successful probe. Once billing is enabled and a probe succeeds, the cost can be estimated and the €50 gate can be properly evaluated.

Historical Veo 2.0 public pricing: ~$0.35/second. At 7s avg per clip × 12 clips = 84 seconds × $0.35 = ~$29.40 (~€27). This is well under €50, but this estimate has MEDIUM confidence and cannot be confirmed without a live probe.

---

## Decision: STOP

Full generation: **NOT ALLOWED**  
Render: **NOT STARTED**  
final_real/final.mp4: **DOES NOT EXIST**

---

## Next Action — Required

1. Enable GCP billing:
   - Visit: https://console.cloud.google.com/billing
   - Link a billing account to the Google Cloud project that owns this API key
   - Verify the API key (AQ. format, stored in Keychain) is associated with that project

2. Re-run the probe:
   ```bash
   python3 scripts/veo-probe-budget-gate.py --confirm
   ```

3. If probe passes: verify quality, confirm cost under €50, then proceed to full generation.

4. Do NOT run full generation before probe passes.

---

## What EXISTS on Disk (Not Video — Text Only)

All 8 text production materials generated in prior session via Gemini 2.5 Flash:

```
/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/
  brief/scene_plan.md              8,275 bytes  — Gemini 2.5 Flash
  brief/audio_plan.md             11,570 bytes  — Gemini 2.5 Flash
  brief/render_assembly_plan.md   12,508 bytes  — Gemini 2.5 Flash
  shots/shot_list.md              16,305 bytes  — Gemini 2.5 Flash
  prompts/veo_prompts.md          10,870 bytes  — Gemini 2.5 Flash
  prompts/image_prompts.md         9,221 bytes  — Gemini 2.5 Flash
  captions/caption_plan.srt        2,662 bytes  — Gemini 2.5 Flash
  qa/production_readiness.md      10,520 bytes  — Gemini 2.5 Flash
  qa/veo_probe_result.json           584 bytes  — probe result (FAILED)

  assets/clips/                   — 0 video files (probe never started)
  renders/final_real/             — EMPTY (no clips to render)
```
