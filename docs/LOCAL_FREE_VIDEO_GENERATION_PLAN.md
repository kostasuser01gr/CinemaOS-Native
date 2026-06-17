# CinemaOS — Local Free Video Generation Plan
## Last Fare — Episode 1 Production

**Status:** LOCAL_DRAFT_READY (ComfyUI installed, models pending)
**Real clips:** 0 / 12
**MPS:** AVAILABLE (Apple Silicon GPU acceleration)
**ComfyUI:** Installed at `/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI`

---

## The Two-Track Strategy

### Track A — Local Generation (ComfyUI + LTX-Video/SVD, ZERO cost)

For shots where character face consistency is not critical:
- Environment shots: 02, 03, 04, 07, 08
- Object close-ups: 09, 11, 12
- Dashboard POV: 04

Uses:
- **LTX-Video (LTXV)** — Apache 2.0, ~9GB, MPS-compatible text-to-video
- **SVD (Stable Video Diffusion)** — image-to-video for object consistency

### Track B — Manual Free Web Generation (required for face shots)

For shots where Mara's face must be consistent across sessions:
- Face shots: 01, 05, 06, 10

Uses (all free tier):
- **Runway Gen-4** — @Character feature maintains Mara face consistency
- **Kling AI** — fallback for face shots if Runway runs out
- **Pika** — for extreme close-up shots 11, 12

---

## Full Shot Routing

| Shot | Name | Duration | Track | Tool |
|------|------|----------|-------|------|
| 01 | Mara's Decision | 7s | B | Runway Gen-4 @Mara |
| 02 | Dorne Approaches | 7s | A | LTX-Video |
| 03 | Dorne Enters | 6s | A | LTX-Video |
| 04 | Dashboard Route | 8s | A | LTX-Video |
| 05 | Rearview Suspicion | 7s | B | Runway Gen-4 @Mara |
| 06 | Mara Reacts | 6s | B | Runway Gen-4 @Mara |
| 07 | Pier 9 Arrival | 9s | A | LTX-Video |
| 08 | Dorne Exits | 8s | A | LTX-Video |
| 09 | Duffel Alone | 6s | A | SVD (image-to-video) |
| 10 | Mara's Internal Battle | 7s | B | Runway Gen-4 @Mara |
| 11 | Zipper Touch | 6s | A | SVD (image-to-video) |
| 12 | Cliffhanger Glimpse | 4s | A | SVD (image-to-video) |

---

## ComfyUI Setup

**Location:** `/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI`
**venv:** `/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/.venv`
**Status:** Installed + venv ready

### Start server:
```bash
npm run local-video:start
```
Server: http://127.0.0.1:8188 (local only, never public)

### Install LTX-Video model:
```bash
source /Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/.venv/bin/activate
pip install huggingface_hub
python3 -c "
from huggingface_hub import hf_hub_download
hf_hub_download(
  repo_id='Lightricks/LTX-Video',
  filename='ltx-video-2b-v0.9.5.safetensors',
  local_dir='/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/models/video_models/'
)
print('DONE')
"
```

### Generate all 12 shots:
```bash
npm run local-video:generate-all
```

---

## Quality Gate

All generated clips must pass:
1. Duration: 2–15 seconds
2. Format: h264 MP4
3. Width: ≥ 576px (1080px preferred)
4. No watermarks
5. Vertical 9:16 orientation
6. SHA ≠ fallback_cut.mp4

---

## Finalization (only when all 12 real clips exist)

```bash
npm run free-movie:finalize-real-only -- --confirm
```

This gates through 5 checks before creating the final MP4.

---

## Current Blockers

1. **No video models installed** — install LTX-Video first (~9GB)
2. **ComfyUI server not started** — run `npm run local-video:start`
3. **Face shots require manual web generation** — use Runway Gen-4 for shots 01, 05, 06, 10

See: `docs/LOCAL_FREE_VIDEO_MODEL_MATRIX.md` for full model comparison.
