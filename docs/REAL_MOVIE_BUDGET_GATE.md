# Real Movie Budget Gate — "Last Fare" Episode 1

## Budget Cap: €50

---

## Current Status: STOP — GCP BILLING REQUIRED

**Full probe run 2026-06-17 — all 5 Veo models exhausted. probe_01.mp4 does NOT exist.**

This document is updated automatically by `scripts/veo-probe-budget-gate.py`.
Do not edit the status fields manually — they are overwritten on each probe run.

---

## Gate Checklist

| Item | Status |
|------|--------|
| Budget cap | €50 hard limit |
| API key presence | PRESENT (Keychain: com.cinemaos.native / gemini-api-key) |
| Text generation route | ENABLED (gemini-2.5-flash — verified 2026-06-17) |
| Image generation route | BLOCKED (paid plan required) |
| Veo video route | BLOCKED — GCP billing required (all 5 models) |
| Probe model | All tried: veo-3.1-lite, veo-3.0-fast, veo-2.0, veo-3.1-fast, veo-3.0 |
| Probe duration | 4s and no-duration configs both tried |
| Probe output path | /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/clips/probe_01.mp4 |
| Probe result | FAILED — probe_01.mp4 does NOT exist (0 bytes written) |
| Probe cost estimate | N/A — probe never started |
| Cost per final clip (7s avg) | PENDING (requires billing to determine) |
| Estimated total (12 clips) | PENDING |
| Under €50 budget | UNKNOWN — cannot estimate without a successful probe |
| Decision | **STOP** — GCP billing not enabled. Veo-2.0: explicit billing error. Veo-3.x: quota=0 (billing gate). |

---

## Probe Configuration

```
Model priority:
  1. veo-3.1-lite-generate-preview   (cheapest/fastest Veo 3)
  2. veo-3.0-fast-generate-001       (fallback Veo 3)
  3. veo-2.0-generate-001            (Veo 2 — billing required explicitly)

Prompt: EXT. CITY STREET - NIGHT. A black rideshare sedan idles at the kerb in
  heavy rain. Wet asphalt reflects neon signs in cyan and amber. Vertical 9:16
  handheld close-up, slow push toward the driver's door, practical street-light
  illumination, cold underexposed neo-noir.

Duration: minimum allowed (4s for Veo 3.x)
Aspect ratio: 9:16
Number of videos: 1
```

---

## Pricing Table (as of 2026-06-17)

| Model | Price/sec | Source | Confidence |
|-------|-----------|--------|------------|
| veo-2.0-generate-001 | $0.35 | ai.google.dev/pricing | MEDIUM |
| veo-3.0-fast-generate-001 | $0.40 | estimated | LOW |
| veo-3.1-lite-generate-preview | $0.35 | estimated | LOW |
| veo-3.0-generate-001 | $0.50 | estimated | LOW |

> **Note:** Veo 3 pricing not officially published as of this date.
> If confidence is LOW, the script flags cost estimate as uncertain and requires manual confirmation before batch generation.

---

## Hard Stop Rules

1. API returns billing/quota error for ALL models → STOP
2. Probe clip file size = 0 → STOP
3. ffprobe fails to read clip → STOP
4. Clip duration < 3s or > 15s (sanity) → STOP
5. Estimated total (12 clips × avg duration × price/sec) > €50 → STOP
6. Cost estimate confidence = LOW and no manual override → flag WARNING (do not STOP, but require manual confirmation)
7. No `--confirm` flag → STOP (safety)

---

## Result (Updated by probe script)

```json
See: /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/qa/veo_probe_result.json
```

---

## Next Action

### REQUIRED: Enable GCP Billing

1. Visit https://console.cloud.google.com/billing
2. Link billing account to the Google Cloud project for this API key
3. Re-run the probe:

```bash
python3 scripts/veo-probe-budget-gate.py --confirm
```

4. If probe passes, run smoke and proceed to full generation:

```bash
bash scripts/workflow-veo-probe-budget-gate-smoke.sh --confirm
```

### Error detail from 2026-06-17 probe run

```
veo-3.1-lite-generate-preview  → 429 RESOURCE_EXHAUSTED (billing gate)
veo-3.0-fast-generate-001      → 429 RESOURCE_EXHAUSTED (billing gate)
veo-2.0-generate-001           → 400 FAILED_PRECONDITION (explicit: GCP billing required)
veo-3.1-fast-generate-preview  → 429 RESOURCE_EXHAUSTED (billing gate)
veo-3.0-generate-001           → 429 RESOURCE_EXHAUSTED (billing gate)
```
