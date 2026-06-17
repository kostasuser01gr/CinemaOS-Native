# CinemaOS — Hybrid Ultra-Free Generation Plan
## Last Fare — Episode 1 | 12-Shot Production Strategy

**Status:** LOCAL_GENERATION_BLOCKED (models downloading)
**Node check:** NODE_READY (Wan 2.1 T2V + LTX-Video fully supported)
**ComfyUI:** Running at http://127.0.0.1:8188 (822 nodes)
**Updated:** 2026-06-17

---

## The Hybrid Strategy

All 12 shots use **free tools only** — zero paid APIs or credits:

| Track | Tool | Shots | Reason |
|-------|------|-------|--------|
| **A — Local ComfyUI** | Wan 2.1 T2V 1.3B | 02, 03, 04, 07, 08 | Environment, car, exterior — no face consistency needed |
| **B — Local ComfyUI** | Wan 2.1 T2V 1.3B | 09, 11, 12 | Object close-ups, macro shots |
| **C — Manual web** | Runway Gen-4 (free tier) | 01, 05, 06, 10 | Mara face shots — @Character feature for consistency |

All local generation runs via:
```bash
npm run local-video:generate-all
```

All face shots (01, 05, 06, 10) require manual generation with [Runway Gen-4](https://runwayml.com) using the Mara @Character reference. Prompts in `free_generation_pack/ultra_prompts/MASTER_COPY_PASTE_SHEET.md`.

---

## Local Generation Setup (Track A + B)

### Models Required

| File | Location | Size | Status |
|------|----------|------|--------|
| `Wan2_1-T2V-1_3B_bf16.safetensors` | `models/diffusion_models/` | 2.7 GB | Downloading |
| `Wan2_1_VAE_bf16.safetensors` | `models/vae/` | ~200 MB | Downloading |
| `umt5-xxl-enc-fp8_e4m3fn.safetensors` | `models/text_encoders/` | 6.4 GB | Downloading |

All sourced from `kijai/WanVideo_comfy` (Apache 2.0). No API key required.

### ComfyUI Workflow (0.25.0 compatible)

```
UNETLoader(Wan2_1-T2V-1_3B_bf16)
  └─ MODEL ──────────────────────────────────────────────────────┐
CLIPLoader(umt5-xxl-enc-fp8, type=wan)                          │
  └─ CLIP ──► CLIPTextEncode(positive) ──► CONDITIONING ──► WanImageToVideo
              CLIPTextEncode(negative) ──► CONDITIONING ──► WanImageToVideo
VAELoader(Wan2_1_VAE_bf16)                                      │
  └─ VAE ───────────────────────────────────────────────────────►┤
                                                                  ▼
                                              WanImageToVideo(576×1024, 65-97 frames)
                                                ├─ positive_cond ──► KSampler
                                                ├─ negative_cond ──► KSampler
                                                └─ initial_latent ─► KSampler ◄── MODEL
                                                                       │
                                                                    VAEDecode
                                                                       │
                                                                  VHS_VideoCombine
                                                                  (video/h264-mp4)
                                                                       │
                                                                  shot_XX.mp4 ✓
```

### Per-Shot Settings

| Shot | Frames | Duration | Notes |
|------|--------|----------|-------|
| 02 | 97 | 6s | Exterior approach |
| 03 | 81 | 5s | Car interior |
| 04 | 97 | 6s | Dashboard POV |
| 07 | 97 | 6s | Pier arrival |
| 08 | 97 | 6s | Dorne exits + duffel stays |
| 09 | 81 | 5s | Gloved hand over bag |
| 11 | 81 | 5s | Bare finger touch zipper |
| 12 | 49 | 3s | Zipper opens, darkness |

All at 576×1024 (9:16 vertical), 16fps, steps=20, cfg=6.0, sampler=dpmpp_2m.

---

## Manual Web Generation (Track C — Face Shots)

These 4 shots **must** be done manually on Runway Gen-4 to maintain Mara's face consistency:

| Shot | Name | Duration | Key Rule |
|------|------|----------|----------|
| 01 | Mara's Decision | 7s | Phone screen glow, slow push-in |
| 05 | Rearview Suspicion | 7s | Eyes only visible in mirror |
| 06 | Mara Reacts | 6s | Neon sweep across profile |
| 10 | Mara's Internal Battle | 7s | Moral calculation in eyes |

**Tool:** [Runway Gen-4](https://runwayml.com) — free tier, @Mara character reference
**Prompts:** `free_generation_pack/ultra_prompts/MASTER_COPY_PASTE_SHEET.md`
**QA guide:** `free_generation_pack/ultra_prompts/SHOT_QA_CHECKLIST.md`

---

## Generation Order

```
Step 1 — Wait for model downloads to complete (~9GB total)
Step 2 — Run test clip:
          npm run local-video:test
          → verify: h264, 576×1024, 2-15s, no watermark
Step 3 — Generate local shots (Tracks A + B):
          npm run local-video:generate-all
          → generates shots 02, 03, 04, 07, 08, 09, 11, 12
Step 4 — Generate face shots manually (Track C):
          Runway Gen-4 → shots 01, 05, 06, 10
          Rename and place in manual_imports/
Step 5 — Verify all 12 clips:
          npm run free-movie:check-readiness
Step 6 — Finalize:
          npm run free-movie:finalize-real-only -- --confirm
```

---

## Quality Gates (all shots must pass)

1. Format: h264 MP4
2. Resolution: width ≥ 576px, aspect ratio 9:16 (portrait)
3. Duration: 2–15 seconds
4. No watermarks, text, or logos burned in
5. SHA ≠ fallback_cut.mp4 checksum
6. Continuity rules from `src/lib/localVideoBrain.ts` getContinuityRulesForShot()

### Critical Continuity Rules

- **Shot 08:** Duffel bag STAYS on back seat — Dorne does NOT take it
- **Shot 09:** Hand is GLOVED — does NOT touch bag
- **Shot 11:** Hand is BARE (no glove) — just fingertip on zipper
- **Shot 12:** Bag contents INVISIBLE — pure shadow inside, cliffhanger
- **Dorne (shots 02, 03, 05, 08):** Face ALWAYS in shadow/silhouette

---

## Fallback Routing

If local generation fails for any shot due to RAM/MPS issues:
1. Use Kling AI free tier (same prompts)
2. Use Pika free tier (for close-up/macro shots)
3. Use Hailuo free tier (environment shots)

All prompts available in `free_generation_pack/ultra_prompts/MASTER_COPY_PASTE_SHEET.md`

---

## NPM Commands

```bash
npm run local-video:nodecheck     # Check ComfyUI node support
npm run local-video:health        # Full healthcheck
npm run local-video:start         # Start ComfyUI server
npm run local-video:test          # Generate test clip
npm run local-video:generate-all  # Generate all local shots
npm run free-movie:check-readiness # Check 12-shot readiness
npm run free-movie:finalize-real-only -- --confirm  # Render final.mp4
```
