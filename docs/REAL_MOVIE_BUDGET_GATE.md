# Real Movie Budget Gate — "Last Fare" Episode 1

## Budget Cap: €50

---

## Current Status: STOP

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
| Veo video route | PROBE_PENDING |
| Probe model | veo-3.1-lite-generate-preview (cheapest first) |
| Probe duration | minimum allowed by model (4s) |
| Probe output path | /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/clips/probe_01.mp4 |
| Probe result | STOP |
| Probe cost estimate | PENDING |
| Cost per final clip (7s avg) | PENDING |
| Estimated total (12 clips) | PENDING |
| Under €50 budget | PENDING |
| Decision | **STOP** — Model veo-3.1-lite-generate-preview requires GCP billing: You exceeded your current quota, please check your plan and billing details. For more information on this error, head to: https://ai.google.dev/gemini-api/docs/rate-limits. To monitor your current usa |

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

To run the probe:
```
python3 scripts/veo-probe-budget-gate.py --confirm
```

To check results:
```
bash scripts/workflow-veo-probe-budget-gate-smoke.sh --confirm
```
