# LOCAL FREE VIDEO MODEL MATRIX
## CinemaOS — Last Fare Episode 1 Production
Generated: 2026-06-17 19:33:42

Machine: arm64, macOS 26.3.1, 16GB RAM
Torch: 2.10.0 | MPS: AVAILABLE | Disk: 1322GB available
ComfyUI: INSTALLED | venv: READY | Server: STOPPED

---

## Summary

| Check | Status |
|-------|--------|
| ComfyUI installed | INSTALLED |
| venv ready | READY |
| ComfyUI server | STOPPED |
| MPS (GPU) | AVAILABLE |
| ffmpeg | OK |
| Disk (GB) | 1322 |
| Real clips | 0 / 12 |

---

## Model Matrix

### PRIORITY A — Best Local Open-Source (Apple Silicon / MPS)

| Model | Size | License | MPS | ComfyUI | MP4 | Recommendation | Status |
|-------|------|---------|-----|---------|-----|----------------|--------|
| **LTX-Video (LTXV)** | ~9GB | Apache 2.0 | Yes | Yes | Yes | Best free t2v on MPS; good quality for 9:16 shorts | INSTALLABLE |
| **Wan 2.1 1.3B** | ~5GB | Apache 2.0 | Partial (MPS risk) | Yes | Yes | Lightweight; may have quality tradeoffs on MPS | MPS_RISK |
| **Stable Video Diffusion (SVD)** | ~10GB | Stability AI | Yes | Yes | Yes | Image-to-video; excellent for obj/environment consistency | INSTALLABLE |
| **AnimateDiff** | ~4GB (motion) | Apache 2.0 | Yes | Yes | Yes | Text-to-video via SDXL; good for atmosphere, less for faces | INSTALLABLE |
| **ModelScope T2V** | ~7GB | Apache 2.0 | Partial | Via custom node | Yes | Decent t2v baseline; limited style control | MPS_RISK |
| **CogVideoX-5B** | ~20GB | Apache 2.0 | No (CUDA only) | Via custom node | Yes | Too large; CUDA-only; skip on Apple Silicon | BLOCKED |
| **Open-Sora** | ~8GB | Apache 2.0 | Partial | Community | Yes | Research quality; limited style control | MPS_RISK |

### PRIORITY B — Free Web UI (Manual Generation Required)

| Tool | Best For | Free Tier | Limits | API Needed |
|------|----------|-----------|--------|-----------|
| **Runway Gen-4** | Mara face shots + @Character | Yes (limited credits) | ~5 free videos | NO (web only) |
| **Kling AI** | Interiors, environments, entry shots | Yes (daily credits) | ~4 clips/day | NO (web only) |
| **Hailuo / MiniMax** | Face + emotion shots | Yes (limited) | ~3-5 clips/day | NO (web only) |
| **Pika** | Macro/close-up: zipper, hands | Yes (monthly credits) | ~15 clips/mo | NO (web only) |
| **Luma Dream Machine** | Exterior environment | Yes (limited) | ~5 clips/mo | NO (web only) |

---

## Local Model Download Commands

**DO NOT RUN AUTOMATICALLY** — verify disk space and confirm before each download.

### LTX-Video (LTXV) — RECOMMENDED FIRST INSTALL (~9GB)
```bash
mkdir -p /Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/models/video_models
# Download from Hugging Face (free, Apache 2.0)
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
Disk: ~9GB | ComfyUI workflow: LTX-Video | 9:16 support: Yes

### Stable Video Diffusion (SVD) — Image-to-Video (~10GB)
```bash
mkdir -p /Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/models/checkpoints
python3 -c "
from huggingface_hub import hf_hub_download
hf_hub_download(
  repo_id='stabilityai/stable-video-diffusion-img2vid-xt',
  filename='svd_xt.safetensors',
  local_dir='/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/models/checkpoints/'
)
print('DONE')
"
```
Disk: ~10GB | ComfyUI workflow: SVD | Image-to-Video: Yes

### AnimateDiff Motion Module (~4GB)
```bash
mkdir -p /Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/models/animatediff_models
# Using community mirror (Apache 2.0)
curl -L -o "/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/models/animatediff_models/mm_sd_v15_v2.ckpt" \
  "https://huggingface.co/guoyww/animatediff/resolve/main/mm_sd_v15_v2.ckpt"
```
Disk: ~4GB + SDXL base (~7GB) | Image-to-Video: Via AnimateDiff + ControlNet

### Wan 2.1 1.3B (~5GB, MPS risk)
```bash
mkdir -p /Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/models/wan
python3 -c "
from huggingface_hub import snapshot_download
snapshot_download(
  repo_id='Wan-AI/Wan2.1-T2V-1.3B',
  local_dir='/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/models/wan/Wan2.1-T2V-1.3B'
)
print('DONE')
"
```
Disk: ~5GB | MPS: Partial (test first with test clip)

---

## Best Strategy for Last Fare Episode 1

Given 16GB RAM, Apple Silicon, MPS available:

1. **Install LTX-Video first** — Apache 2.0, ~9GB, MPS-compatible, text-to-video + image-conditioned
2. **Use SVD for close-ups** — image-to-video for duffel bag, zipper, car interior shots
3. **Use AnimateDiff as fallback** — if LTX quality insufficient
4. **Manual web generation for face shots** (shots 01, 05, 06, 10) — Runway Gen-4 @Character gives best face consistency

### Shot-to-Model Routing

| Shots | Type | Local Model | Web Fallback |
|-------|------|------------|--------------|
| 01, 05, 06, 10 | Face (Mara) | AnimateDiff+ControlNet or SVD+face ref | Runway Gen-4 @Mara |
| 02, 03, 07, 08 | Environment/Entry | LTX-Video | Kling |
| 04 | POV Dashboard | LTX-Video | Kling / Hailuo |
| 09, 11, 12 | Macro close-up | SVD (image-to-video) | Pika |

---

## Status: LOCAL_DRAFT_READY (install models to generate)
