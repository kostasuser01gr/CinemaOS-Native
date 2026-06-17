#!/usr/bin/env bash
# CinemaOS — Local Free Video Model Discovery
# Usage: bash scripts/local-video-model-discovery.sh --confirm
# Detects machine capabilities and available local open-source video models.
# Does NOT download weights automatically.
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  echo ""
  echo "Detects local ComfyUI, installed models, MPS support, and disk."
  echo "Does NOT download models. Writes docs/LOCAL_FREE_VIDEO_MODEL_MATRIX.md."
  exit 1
fi

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
COMFYUI_ROOT="/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI"
MODEL_DIR="$COMFYUI_ROOT/models"
QA_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/qa"
MATRIX_DOC="$REPO_ROOT/docs/LOCAL_FREE_VIDEO_MODEL_MATRIX.md"

PASS=0
WARN=0
FAIL=0

mkdir -p "$QA_DIR"

echo "=== CinemaOS Local Video Model Discovery ==="
echo ""

# ── 1. Machine info ───────────────────────────────────────────────────────────
ARCH=$(uname -m)
MEM_BYTES=$(sysctl -n hw.memsize 2>/dev/null || echo 0)
MEM_GB=$(( MEM_BYTES / 1073741824 ))
OS_VER=$(sw_vers -productVersion 2>/dev/null || echo "unknown")
echo "Machine: $ARCH, macOS $OS_VER, ${MEM_GB}GB RAM"

# ── 2. ComfyUI ────────────────────────────────────────────────────────────────
echo ""
echo "── ComfyUI ──────────────────────────────────────────────────────────────"
COMFYUI_STATUS="NOT_FOUND"
if [[ -d "$COMFYUI_ROOT" ]]; then
  echo "  [OK] ComfyUI directory: $COMFYUI_ROOT"
  COMFYUI_STATUS="INSTALLED"
  PASS=$((PASS + 1))
else
  echo "  [WARN] ComfyUI not found at: $COMFYUI_ROOT"
  echo "  Run: git clone https://github.com/comfyanonymous/ComfyUI.git $COMFYUI_ROOT"
  COMFYUI_STATUS="NOT_INSTALLED"
  WARN=$((WARN + 1))
fi

VENV_STATUS="NOT_FOUND"
if [[ -d "$COMFYUI_ROOT/.venv" ]]; then
  echo "  [OK] venv: $COMFYUI_ROOT/.venv"
  VENV_STATUS="READY"
  PASS=$((PASS + 1))
else
  echo "  [WARN] venv not found — run local-video-start-comfyui.sh to create it"
  VENV_STATUS="NOT_CREATED"
  WARN=$((WARN + 1))
fi

COMFY_SERVER="NOT_RUNNING"
if curl -s --max-time 2 http://127.0.0.1:8188/system_stats >/dev/null 2>&1; then
  echo "  [OK] ComfyUI server: RUNNING at http://127.0.0.1:8188"
  COMFY_SERVER="RUNNING"
  PASS=$((PASS + 1))
else
  echo "  [INFO] ComfyUI server: not running (start with local-video:start)"
  COMFY_SERVER="STOPPED"
fi

# ── 3. Custom nodes ───────────────────────────────────────────────────────────
echo ""
echo "── Custom Nodes ─────────────────────────────────────────────────────────"
CUSTOM_NODES_DIR="$COMFYUI_ROOT/custom_nodes"
if [[ -d "$CUSTOM_NODES_DIR" ]]; then
  NODE_COUNT=$(ls "$CUSTOM_NODES_DIR" 2>/dev/null | wc -l | tr -d ' ')
  echo "  Custom nodes installed: $NODE_COUNT"
  ls "$CUSTOM_NODES_DIR" 2>/dev/null | while read -r n; do echo "    - $n"; done
else
  echo "  [INFO] No custom_nodes directory yet"
fi

# ── 4. Torch / MPS ───────────────────────────────────────────────────────────
echo ""
echo "── PyTorch / MPS ────────────────────────────────────────────────────────"
TORCH_VER="NOT_FOUND"
MPS_STATUS="UNKNOWN"

if python3 -c "import torch" 2>/dev/null; then
  TORCH_VER=$(python3 -c "import torch; print(torch.__version__)" 2>/dev/null || echo "unknown")
  MPS_AVAIL=$(python3 -c "import torch; print(torch.backends.mps.is_available())" 2>/dev/null || echo "False")
  MPS_BUILT=$(python3 -c "import torch; print(torch.backends.mps.is_built())" 2>/dev/null || echo "False")
  echo "  torch: $TORCH_VER"
  echo "  mps_available: $MPS_AVAIL"
  echo "  mps_built: $MPS_BUILT"
  if [[ "$MPS_AVAIL" == "True" ]]; then
    MPS_STATUS="AVAILABLE"
    echo "  [OK] MPS (Metal Performance Shaders) available — Apple Silicon GPU acceleration enabled"
    PASS=$((PASS + 1))
  else
    MPS_STATUS="UNAVAILABLE"
    echo "  [WARN] MPS not available — will use CPU only (slow)"
    WARN=$((WARN + 1))
  fi
else
  echo "  [WARN] torch not installed system-wide"
  echo "  Install inside ComfyUI venv: pip install torch torchvision torchaudio"
  TORCH_VER="NOT_INSTALLED"
  MPS_STATUS="UNKNOWN"
  WARN=$((WARN + 1))
fi

# ── 5. ffmpeg ─────────────────────────────────────────────────────────────────
echo ""
echo "── FFmpeg ───────────────────────────────────────────────────────────────"
if which ffmpeg >/dev/null 2>&1; then
  FFMPEG_VER=$(ffmpeg -version 2>&1 | head -1 | awk '{print $3}')
  echo "  [OK] ffmpeg: $FFMPEG_VER"
  PASS=$((PASS + 1))
else
  echo "  [FAIL] ffmpeg not found — required for MP4 assembly"
  FAIL=$((FAIL + 1))
fi

# ── 6. Disk ───────────────────────────────────────────────────────────────────
echo ""
echo "── Disk Space ───────────────────────────────────────────────────────────"
DISK_AVAIL_GB=$(df -g /Volumes/CORSAIR 2>/dev/null | awk 'NR==2{print $4}' || df -g / | awk 'NR==2{print $4}')
echo "  Available on CORSAIR: ${DISK_AVAIL_GB}GB"
if [[ "${DISK_AVAIL_GB:-0}" -gt 50 ]]; then
  echo "  [OK] Sufficient disk for model downloads"
  PASS=$((PASS + 1))
else
  echo "  [WARN] Low disk — some large models may not fit"
  WARN=$((WARN + 1))
fi

# ── 7. Model directories ──────────────────────────────────────────────────────
echo ""
echo "── Model Directories ────────────────────────────────────────────────────"
for subdir in video_models checkpoints unet loras vae text_encoders; do
  d="$MODEL_DIR/$subdir"
  if [[ -d "$d" ]]; then
    cnt=$(ls "$d" 2>/dev/null | wc -l | tr -d ' ')
    echo "  $subdir/: $cnt files"
  else
    echo "  $subdir/: NOT FOUND (will be created when ComfyUI starts)"
  fi
done

# ── 8. Generation pack ────────────────────────────────────────────────────────
echo ""
echo "── CinemaOS Paths ───────────────────────────────────────────────────────"
FREE_PACK="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/free_generation_pack"
MANUAL_IMPORTS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports"
LOCAL_GENERATED="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/local_generated"

[[ -d "$FREE_PACK" ]] && echo "  [OK] free_generation_pack: $FREE_PACK" || echo "  [WARN] free_generation_pack: NOT FOUND"
[[ -d "$MANUAL_IMPORTS" ]] && echo "  [OK] manual_imports: $MANUAL_IMPORTS" || echo "  [WARN] manual_imports: NOT FOUND"
[[ -d "$LOCAL_GENERATED" ]] && echo "  [OK] local_generated: $LOCAL_GENERATED" || echo "  [INFO] local_generated: not yet created (will be auto-created)"

REAL_CLIP_COUNT=$(find "$MANUAL_IMPORTS" -maxdepth 1 -name 'shot_*.mp4' -type f 2>/dev/null | wc -l | tr -d ' ')
echo "  Real clips in manual_imports: $REAL_CLIP_COUNT / 12"

# ── 9. Write matrix doc ───────────────────────────────────────────────────────
echo ""
echo "── Writing Model Matrix ─────────────────────────────────────────────────"

cat > "$MATRIX_DOC" <<MATRIX_EOF
# LOCAL FREE VIDEO MODEL MATRIX
## CinemaOS — Last Fare Episode 1 Production
Generated: $(date '+%Y-%m-%d %H:%M:%S')

Machine: $ARCH, macOS $OS_VER, ${MEM_GB}GB RAM
Torch: $TORCH_VER | MPS: $MPS_STATUS | Disk: ${DISK_AVAIL_GB:-?}GB available
ComfyUI: $COMFYUI_STATUS | venv: $VENV_STATUS | Server: $COMFY_SERVER

---

## Summary

| Check | Status |
|-------|--------|
| ComfyUI installed | $COMFYUI_STATUS |
| venv ready | $VENV_STATUS |
| ComfyUI server | $COMFY_SERVER |
| MPS (GPU) | $MPS_STATUS |
| ffmpeg | $(which ffmpeg >/dev/null 2>&1 && echo "OK" || echo "MISSING") |
| Disk (GB) | ${DISK_AVAIL_GB:-?} |
| Real clips | $REAL_CLIP_COUNT / 12 |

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
\`\`\`bash
mkdir -p $MODEL_DIR/video_models
# Download from Hugging Face (free, Apache 2.0)
python3 -c "
from huggingface_hub import hf_hub_download
hf_hub_download(
  repo_id='Lightricks/LTX-Video',
  filename='ltx-video-2b-v0.9.5.safetensors',
  local_dir='$MODEL_DIR/video_models/'
)
print('DONE')
"
\`\`\`
Disk: ~9GB | ComfyUI workflow: LTX-Video | 9:16 support: Yes

### Stable Video Diffusion (SVD) — Image-to-Video (~10GB)
\`\`\`bash
mkdir -p $MODEL_DIR/checkpoints
python3 -c "
from huggingface_hub import hf_hub_download
hf_hub_download(
  repo_id='stabilityai/stable-video-diffusion-img2vid-xt',
  filename='svd_xt.safetensors',
  local_dir='$MODEL_DIR/checkpoints/'
)
print('DONE')
"
\`\`\`
Disk: ~10GB | ComfyUI workflow: SVD | Image-to-Video: Yes

### AnimateDiff Motion Module (~4GB)
\`\`\`bash
mkdir -p $MODEL_DIR/animatediff_models
# Using community mirror (Apache 2.0)
curl -L -o "$MODEL_DIR/animatediff_models/mm_sd_v15_v2.ckpt" \\
  "https://huggingface.co/guoyww/animatediff/resolve/main/mm_sd_v15_v2.ckpt"
\`\`\`
Disk: ~4GB + SDXL base (~7GB) | Image-to-Video: Via AnimateDiff + ControlNet

### Wan 2.1 1.3B (~5GB, MPS risk)
\`\`\`bash
mkdir -p $MODEL_DIR/wan
python3 -c "
from huggingface_hub import snapshot_download
snapshot_download(
  repo_id='Wan-AI/Wan2.1-T2V-1.3B',
  local_dir='$MODEL_DIR/wan/Wan2.1-T2V-1.3B'
)
print('DONE')
"
\`\`\`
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

## Status: $(if [[ "$COMFYUI_STATUS" == "INSTALLED" && "$MPS_STATUS" == "AVAILABLE" ]]; then echo "LOCAL_DRAFT_READY (install models to generate)"; elif [[ "$MPS_STATUS" == "AVAILABLE" ]]; then echo "LOCAL_GENERATION_BLOCKED (ComfyUI not installed yet)"; else echo "LOCAL_GENERATION_BLOCKED (MPS unavailable)"; fi)
MATRIX_EOF

echo "  [OK] Written: $MATRIX_DOC"
PASS=$((PASS + 1))

echo ""
echo "=== Discovery Complete: $PASS passed, $WARN warned, $FAIL failed ==="
echo ""

if [[ "$COMFYUI_STATUS" == "NOT_INSTALLED" ]]; then
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo ""
  echo "ComfyUI not yet installed. It may still be cloning in the background."
  echo "Check: ls /Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/"
  echo "Then run: npm run local-video:start"
elif [[ "$MPS_STATUS" != "AVAILABLE" ]]; then
  echo "STATUS: LOCAL_GENERATION_BLOCKED"
  echo "MPS unavailable — cannot use GPU acceleration on this machine."
elif [[ "$COMFY_SERVER" == "RUNNING" ]]; then
  echo "STATUS: LOCAL_DRAFT_READY (install a model to start generating)"
else
  echo "STATUS: LOCAL_DRAFT_READY (ComfyUI installed, start server and install a model)"
  echo ""
  echo "Next steps:"
  echo "  1. npm run local-video:start        — start ComfyUI"
  echo "  2. npm run local-video:test         — test clip generation"
  echo "  3. npm run local-video:generate-all — generate all 12 shots"
fi

echo ""
echo "Model matrix written to: $MATRIX_DOC"
