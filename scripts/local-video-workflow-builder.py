#!/usr/bin/env python3
"""
CinemaOS — ComfyUI Workflow Builder (ComfyUI 0.25.0 + ComfyUI-WanVideoWrapper)
Generates ComfyUI-compatible workflow JSON for Last Fare Episode 1 shots.

Usage:
  python3 scripts/local-video-workflow-builder.py --shot 01 --model wan
  python3 scripts/local-video-workflow-builder.py --test-clip
  python3 scripts/local-video-workflow-builder.py --shot 09 --model wan --ref-image ref.png

Node architecture (kijai WanVideoWrapper):
  Wan 2.1 T2V 1.3B:
    WanVideoModelLoader → WanVideoVAELoader → LoadWanVideoT5TextEncoder
    → WanVideoTextEncode → WanVideoEmptyEmbeds → WanVideoSampler
    → WanVideoDecode → VHS_VideoCombine (video/h264-mp4)
"""

import argparse
import json
import os
import sys

# ── Model filenames (in ComfyUI models/ directories) ─────────────────────────
WAN_UNET    = "Wan2_1-T2V-1_3B_bf16.safetensors"    # → models/diffusion_models/
WAN_ENCODER = "umt5-xxl-enc-fp8_e4m3fn.safetensors"  # → models/text_encoders/
WAN_VAE     = "Wan2_1_VAE_bf16.safetensors"           # → models/vae/
LTXV_UNET   = "ltx-video-2b-v0.9.5.safetensors"      # → models/diffusion_models/
LTXV_CLIP   = "t5xxl_fp16.safetensors"                # → models/text_encoders/
LTXV_VAE    = "ltx-video-vae.safetensors"             # → models/vae/
SVD_CKPT    = "svd_xt.safetensors"                    # → models/checkpoints/ (fallback)
MP4_FORMAT  = "video/h264-mp4"

# ── Shot definitions ──────────────────────────────────────────────────────────
SHOT_PROMPTS = {
    "01": {
        "prompt": "Extreme close-up of a tired woman in her late 30s inside a dark car at night. Her face is lit from below by cold blue-white phone screen glow. Warm amber dashboard light at her jaw edge. Rain-streaked window behind her with blurred cyan streetlight. She hesitates, then her finger slowly taps the phone screen once. Very slow push-in. Weariness, resignation. Cinematic handheld micro-movement, film grain, underexposed, deep shadows, neo-noir, vertical 9:16.",
        "duration": 7, "preferred_model": "wan", "type": "t2v"
    },
    "02": {
        "prompt": "Interior of a black sedan at night — looking through rain-streaked passenger window toward dark street. A large male figure in a dark coat approaches from distance, carrying a worn dark duffel bag. Single harsh cold cyan-white streetlamp above him, wet asphalt reflecting amber neon. He walks slowly, face obscured by shadow and rain. Very slow handheld pan. Film grain, underexposed, neo-noir, vertical 9:16.",
        "duration": 7, "preferred_model": "wan", "type": "t2v"
    },
    "03": {
        "prompt": "From inside a dark car looking into the back seat. Rear car door opens — cold cyan exterior light floods briefly into dark interior. A large male figure in dark coat enters, carries a worn dark duffel bag which he places carefully on the seat beside him. Face in shadow. Door closes. Interior goes dark. Film grain, underexposed, neo-noir, vertical 9:16.",
        "duration": 6, "preferred_model": "wan", "type": "t2v"
    },
    "04": {
        "prompt": "Low-angle dashboard POV inside a moving black sedan at night. Camera at dashboard level looking forward through rain-streaked windshield. Woman's hands on steering wheel in foreground, dark jacket. Car moves through darkening urban streets into empty industrial roads. Cyan and amber neon reflections streak across rain-streaked glass. Dashboard amber glow reflects off windshield. Slow tense forward motion. Cinematic, underexposed neo-noir, vertical 9:16.",
        "duration": 8, "preferred_model": "wan", "type": "t2v"
    },
    "05": {
        "prompt": "Extreme close-up of rearview mirror inside dark moving car at night. Mirror centered in frame. In mirror: a woman's eyes — tired, alert, suspicious — glance upward, hold, then return forward. Behind her reflection: dark male silhouette in back seat, face in shadow, outline of duffel bag beside him. Tense, intimate, claustrophobic. Film grain, deeply underexposed, neo-noir, vertical 9:16.",
        "duration": 7, "preferred_model": "wan", "type": "t2v"
    },
    "06": {
        "prompt": "Close-up profile of a woman in her late 30s driving alone in a dark car at night. Passing neon reflections — cyan then amber — sweep across her face from the side as car moves. Her jaw tightens almost imperceptibly. Eyes narrow slightly. Controlled, interior, restrained. Background dark blurred interior. Shallow depth of field. Film grain, underexposed, neo-noir, cinematic handheld, vertical 9:16.",
        "duration": 6, "preferred_model": "wan", "type": "t2v"
    },
    "07": {
        "prompt": "Exterior low-angle tracking shot at night. A black sedan moves slowly along an industrial pier loading row, pulling beside a massive dilapidated warehouse. Camera at ground level, slightly behind and to the side. Wet concrete glistens. Single flickering sodium vapor streetlamp casts hard orange-yellow light and long dark shadows across crumbling warehouse facade. Car's red tail lights reflect off wet ground as it slows to a stop. No other vehicles, no people. Film grain, deeply underexposed, neo-noir, vertical 9:16.",
        "duration": 9, "preferred_model": "wan", "type": "t2v"
    },
    "08": {
        "prompt": "Interior of parked dark car at night — driver perspective looking into back seat. Rear door opens. Cold harsh industrial light floods briefly from outside. Large dark-coated male figure exits slowly — steps into exterior light but remains mostly silhouette, rim-lit from behind. He pauses, then steps into warehouse darkness. THE WORN DARK DUFFEL BAG REMAINS ON THE BACK SEAT — he does not take it. Door closes slowly. Interior goes dark. Abandoned duffel sits alone. Film grain, underexposed, neo-noir, vertical 9:16.",
        "duration": 8, "preferred_model": "wan", "type": "t2v"
    },
    "09": {
        "prompt": "Tight medium shot of worn dark duffel bag sitting alone on a car back seat at night. Bag in lower two-thirds of vertical frame. Faintly illuminated by cold exterior light. Very still. Then: a woman's dark-gloved hand enters slowly from the bottom of the frame and hovers above the bag — fingers slightly spread, NOT touching, suspended in deliberation. Hand barely trembles. Nothing else moves. Subtle handheld sway. Film grain, extremely underexposed, neo-noir, vertical 9:16.",
        "duration": 6, "preferred_model": "wan", "type": "t2v"
    },
    "10": {
        "prompt": "Close-up of a woman in her late 30s alone in a parked car at night. Her eyes move: upward toward mirror, then sideways toward back seat (off-camera), then forward. Fear held under control, moral calculation on her face. Lighting: faint amber dashboard below and cold phone-screen light from lap. Complete darkness outside. Very slow push-in on her face. Film grain, deeply underexposed, psychological, neo-noir, vertical 9:16.",
        "duration": 7, "preferred_model": "wan", "type": "t2v"
    },
    "11": {
        "prompt": "Extreme close-up of heavy metal zipper on worn dark duffel bag. Zipper fills most of vertical frame — individual metal teeth visible, worn leather pull tab. Dim cold cyan sliver of light on metal teeth only. Then: a bare female finger (no glove) enters frame slowly from the left and approaches the zipper pull. Finger slows as it approaches. Barely touches the zipper pull — just the tip resting on cold metal. Then stillness. Zipper does NOT open. Extremely shallow depth of field. Film grain, ultra-dark, maximum tension through stillness, vertical 9:16.",
        "duration": 6, "preferred_model": "wan", "type": "t2v"
    },
    "12": {
        "prompt": "Extreme close-up — bare hand slowly pulls zipper of worn dark duffel bag open. Zipper teeth separate. Interior of bag is revealed as pure shadow — completely dark, completely unidentifiable. Faint cold cyan light hits only the zipper opening itself, NOT the contents. Contents are NOT visible — just darkness. After 3 seconds, slight camera shake builds, then HARD CUT TO BLACK. Film grain, ultra-dark, vertical 9:16. 4 seconds total.",
        "duration": 4, "preferred_model": "wan", "type": "t2v"
    },
}

NEGATIVE_PROMPT = (
    "text, subtitles, captions, logos, watermarks, brand names, UI elements, "
    "bright daylight, sunlight, warm white lighting, comedy tone, fantasy elements, "
    "magic effects, cartoon, anime, illustrated look, glossy commercial lighting, "
    "studio fill lights, smiling characters, action movie explosions, blood, gore, "
    "visible weapons, police badges, crime scene tape, visible bag contents, "
    "distorted hands, extra fingers, warped faces, duplicated characters, "
    "inconsistent car color, duffel color changing, bystanders, crowds"
)

TEST_PROMPT = (
    "Interior of a dark car at night, rain-streaked window, wet asphalt reflecting neon, "
    "neo-noir atmosphere, film grain, underexposed, cinematic, vertical 9:16"
)


def _wan_frames(duration_seconds: int, max_frames: int = 97) -> int:
    """Convert duration to Wan 2.1 compatible frame count (must be 4n+1).
    max_frames=33 is the safe default for 16GB MPS (fits in 2h submit timeout).
    max_frames=97 allows full 6s clips but takes ~4h per shot.
    """
    target = duration_seconds * 16  # 16fps
    clamped = max(17, min(target, max_frames))
    return ((clamped - 1) // 4) * 4 + 1


def build_wan_t2v_workflow(shot_id: str, output_prefix: str, seed: int = 42, max_frames: int = 33) -> dict:
    """
    Wan 2.1 T2V 1.3B workflow using ComfyUI-WanVideoWrapper nodes.
    Pipeline:
      WanVideoModelLoader + LoadWanVideoT5TextEncoder + WanVideoVAELoader
      → WanVideoTextEncode + WanVideoEmptyEmbeds
      → WanVideoSampler → WanVideoDecode → VHS_VideoCombine
    """
    shot = SHOT_PROMPTS[shot_id]
    width, height = 480, 848   # 9:16 vertical, max feasible on 16GB MPS
    frames = _wan_frames(shot["duration"], max_frames=max_frames)

    return {
        # 1. Load Wan 2.1 T2V 1.3B model
        # attention_mode=comfy: uses ComfyUI's chunked memory-efficient attention
        # (MPS doesn't support large SDPA buffer allocations at 1024p resolution)
        "1": {
            "class_type": "WanVideoModelLoader",
            "inputs": {
                "model": WAN_UNET,
                "base_precision": "bf16",
                "quantization": "disabled",
                "load_device": "offload_device",
                "attention_mode": "comfy"
            }
        },
        # 2. Load UMT5-XXL text encoder (kijai fp8 format)
        "2": {
            "class_type": "LoadWanVideoT5TextEncoder",
            "inputs": {
                "model_name": WAN_ENCODER,
                "precision": "bf16",
                "load_device": "offload_device",
                "quantization": "fp8_e4m3fn"
            }
        },
        # 3. Load Wan VAE
        "3": {
            "class_type": "WanVideoVAELoader",
            "inputs": {
                "model_name": WAN_VAE,
                "precision": "bf16"
            }
        },
        # 4. Encode positive + negative prompts
        "4": {
            "class_type": "WanVideoTextEncode",
            "inputs": {
                "positive_prompt": shot["prompt"],
                "negative_prompt": NEGATIVE_PROMPT,
                "t5": ["2", 0],
                "force_offload": True
            }
        },
        # 5. Empty image embeds for T2V (no start image)
        "5": {
            "class_type": "WanVideoEmptyEmbeds",
            "inputs": {
                "width": width,
                "height": height,
                "num_frames": frames
            }
        },
        # 6. Sample: flow-matching denoising
        "6": {
            "class_type": "WanVideoSampler",
            "inputs": {
                "model": ["1", 0],
                "image_embeds": ["5", 0],
                "text_embeds": ["4", 0],
                "steps": 15,
                "cfg": 6.0,
                "shift": 5.0,
                "seed": seed,
                "force_offload": True,
                "scheduler": "unipc",
                "riflex_freq_index": 0
            }
        },
        # 7. Decode latent to image frames (tiling required for 16GB MPS)
        "7": {
            "class_type": "WanVideoDecode",
            "inputs": {
                "vae": ["3", 0],
                "samples": ["6", 0],
                "enable_vae_tiling": True,
                "tile_x": 272,
                "tile_y": 272,
                "tile_stride_x": 144,
                "tile_stride_y": 128
            }
        },
        # 8. Export as h264 MP4
        "8": {
            "class_type": "VHS_VideoCombine",
            "inputs": {
                "images": ["7", 0],
                "frame_rate": 16,
                "loop_count": 0,
                "filename_prefix": output_prefix,
                "format": MP4_FORMAT,
                "pingpong": False,
                "save_output": True
            }
        }
    }


def build_wan_test_clip_workflow(output_prefix: str = "cinemaos_test_clip") -> dict:
    """Minimal test clip via WanVideoWrapper to verify the stack end-to-end."""
    # 480×848 @ 17 frames: feasible on 16GB MPS (seq_len ~13k vs ~83k at 1080p)
    width, height = 480, 848
    frames = 17   # 4×4+1, ~1s at 16fps

    return {
        "1": {
            "class_type": "WanVideoModelLoader",
            "inputs": {
                "model": WAN_UNET,
                "base_precision": "bf16",
                "quantization": "disabled",
                "load_device": "offload_device",
                "attention_mode": "comfy"
            }
        },
        "2": {
            "class_type": "LoadWanVideoT5TextEncoder",
            "inputs": {
                "model_name": WAN_ENCODER,
                "precision": "bf16",
                "load_device": "offload_device",
                "quantization": "fp8_e4m3fn"
            }
        },
        "3": {
            "class_type": "WanVideoVAELoader",
            "inputs": {
                "model_name": WAN_VAE,
                "precision": "bf16"
            }
        },
        "4": {
            "class_type": "WanVideoTextEncode",
            "inputs": {
                "positive_prompt": TEST_PROMPT,
                "negative_prompt": "text, watermark, distortion, blur, bright daylight",
                "t5": ["2", 0],
                "force_offload": True
            }
        },
        "5": {
            "class_type": "WanVideoEmptyEmbeds",
            "inputs": {
                "width": width,
                "height": height,
                "num_frames": frames
            }
        },
        "6": {
            "class_type": "WanVideoSampler",
            "inputs": {
                "model": ["1", 0],
                "image_embeds": ["5", 0],
                "text_embeds": ["4", 0],
                "steps": 15,
                "cfg": 6.0,
                "shift": 5.0,
                "seed": 12345,
                "force_offload": True,
                "scheduler": "unipc",
                "riflex_freq_index": 0
            }
        },
        "7": {
            "class_type": "WanVideoDecode",
            "inputs": {
                "vae": ["3", 0],
                "samples": ["6", 0],
                "enable_vae_tiling": False,
                "tile_x": 272,
                "tile_y": 272,
                "tile_stride_x": 144,
                "tile_stride_y": 128
            }
        },
        "8": {
            "class_type": "VHS_VideoCombine",
            "inputs": {
                "images": ["7", 0],
                "frame_rate": 16,
                "loop_count": 0,
                "filename_prefix": output_prefix,
                "format": MP4_FORMAT,
                "pingpong": False,
                "save_output": True
            }
        }
    }


def build_ltxv_workflow(shot_id: str, output_prefix: str, seed: int = 42) -> dict:
    """
    LTX-Video 2B workflow for ComfyUI 0.25.0 (stock nodes, unchanged).
    Pipeline: UNETLoader + DualCLIPLoader(ltxv) + CLIPTextEncodeFlux ×2
              + LTXVConditioning + EmptyLTXVLatentVideo + KSampler + VAEDecode
    """
    shot = SHOT_PROMPTS[shot_id]
    width, height = 576, 1024
    frames = min(shot["duration"] * 24, 193)

    return {
        "1": {
            "class_type": "UNETLoader",
            "inputs": {"unet_name": LTXV_UNET, "weight_dtype": "default"}
        },
        "2": {
            "class_type": "DualCLIPLoader",
            "inputs": {"clip_name1": LTXV_CLIP, "clip_name2": "", "type": "ltxv", "device": "default"}
        },
        "3": {
            "class_type": "VAELoader",
            "inputs": {"vae_name": LTXV_VAE}
        },
        "4": {
            "class_type": "CLIPTextEncodeFlux",
            "inputs": {"clip": ["2", 0], "clip_l": shot["prompt"], "t5xxl": shot["prompt"], "guidance": 3.5}
        },
        "5": {
            "class_type": "CLIPTextEncodeFlux",
            "inputs": {"clip": ["2", 0], "clip_l": NEGATIVE_PROMPT, "t5xxl": NEGATIVE_PROMPT, "guidance": 3.5}
        },
        "6": {
            "class_type": "LTXVConditioning",
            "inputs": {"positive": ["4", 0], "negative": ["5", 0], "frame_rate": 24, "length": frames, "batch_size": 1}
        },
        "7": {
            "class_type": "EmptyLTXVLatentVideo",
            "inputs": {"width": width, "height": height, "length": frames, "batch_size": 1}
        },
        "8": {
            "class_type": "KSampler",
            "inputs": {
                "model": ["1", 0], "positive": ["6", 0], "negative": ["6", 1], "latent_image": ["7", 0],
                "seed": seed, "steps": 25, "cfg": 3.5, "sampler_name": "euler",
                "scheduler": "beta", "denoise": 1.0
            }
        },
        "9": {
            "class_type": "VAEDecode",
            "inputs": {"samples": ["8", 0], "vae": ["3", 0]}
        },
        "10": {
            "class_type": "VHS_VideoCombine",
            "inputs": {
                "images": ["9", 0], "frame_rate": 24, "loop_count": 0,
                "filename_prefix": output_prefix, "format": MP4_FORMAT,
                "pingpong": False, "save_output": True
            }
        }
    }


def build_svd_workflow(shot_id: str, output_prefix: str, ref_image_path: str) -> dict:
    """SVD image-to-video fallback workflow (stock nodes, unchanged)."""
    shot = SHOT_PROMPTS[shot_id]
    frames = min(shot["duration"] * 8, 25)

    return {
        "1": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": SVD_CKPT}},
        "2": {"class_type": "LoadImage", "inputs": {"image": ref_image_path}},
        "3": {
            "class_type": "SVD_img2vid_Conditioning",
            "inputs": {
                "clip_vision": ["1", 1], "init_image": ["2", 0], "vae": ["1", 2],
                "width": 576, "height": 1024, "video_frames": frames,
                "motion_bucket_id": 127, "fps": 8, "augmentation_level": 0.0
            }
        },
        "4": {
            "class_type": "KSampler",
            "inputs": {
                "model": ["1", 0], "positive": ["3", 0], "negative": ["3", 1], "latent_image": ["3", 2],
                "seed": 42, "steps": 20, "cfg": 2.5, "sampler_name": "euler",
                "scheduler": "karras", "denoise": 1.0
            }
        },
        "5": {"class_type": "VAEDecode", "inputs": {"samples": ["4", 0], "vae": ["1", 2]}},
        "6": {
            "class_type": "VHS_VideoCombine",
            "inputs": {
                "images": ["5", 0], "frame_rate": 8, "loop_count": 0,
                "filename_prefix": output_prefix, "format": MP4_FORMAT,
                "pingpong": False, "save_output": True
            }
        }
    }


def _resolve_model(model: str, shot: dict, ref_image) -> str:
    if model == "auto":
        model = shot["preferred_model"]
    if model == "svd" and not ref_image:
        print("[WARN] SVD needs --ref-image — falling back to wan", file=sys.stderr)
        return "wan"
    return model


def _build_shot_workflow(args) -> dict:
    if not args.shot:
        print("[ERROR] --shot is required unless --test-clip is specified", file=sys.stderr)
        sys.exit(1)
    shot_id = args.shot.zfill(2)
    if shot_id not in SHOT_PROMPTS:
        print(f"[ERROR] Unknown shot: {args.shot} (valid: 01–12)", file=sys.stderr)
        sys.exit(1)
    shot = SHOT_PROMPTS[shot_id]
    model = _resolve_model(args.model, shot, args.ref_image)
    max_frames = getattr(args, "max_frames", 33)
    prefix = f"cinemaos_shot_{shot_id}"
    print(f"Building workflow: shot {shot_id} ({shot['type']}) model={model} @ 480×848 comfy-attn (max_frames={max_frames})", file=sys.stderr)
    if model == "svd":
        return build_svd_workflow(shot_id, prefix, args.ref_image)
    if model == "ltxv":
        return build_ltxv_workflow(shot_id, prefix, seed=args.seed)
    return build_wan_t2v_workflow(shot_id, prefix, seed=args.seed, max_frames=max_frames)


def _write_output(workflow_json: str, output_path) -> None:
    if output_path:
        out_dir = os.path.dirname(output_path)
        if out_dir:
            os.makedirs(out_dir, exist_ok=True)
        with open(output_path, "w") as f:
            f.write(workflow_json)
        print(f"[OK] Workflow written to: {output_path}", file=sys.stderr)
    else:
        print(workflow_json)


def main():
    parser = argparse.ArgumentParser(description="Build ComfyUI workflow (WanVideoWrapper) for Last Fare shots")
    parser.add_argument("--shot", help="Shot number (01–12)")
    parser.add_argument("--model", default="auto", choices=["wan", "ltxv", "svd", "auto"])
    parser.add_argument("--ref-image", help="Reference image path (for SVD i2v shots)")
    parser.add_argument("--test-clip", action="store_true",
                        help="Generate a short 2s test clip workflow (no --shot required)")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--max-frames", type=int, default=33,
                        help="Cap Wan frame count (default: 33 = ~2s, safe for 16GB MPS 2h timeout; use 97 for full-length)")
    parser.add_argument("--output", default=None, help="Output JSON path (default: stdout)")
    args = parser.parse_args()

    if args.test_clip:
        print("Building test clip workflow (Wan 2.1 T2V 1.3B via WanVideoWrapper, 17 frames @ 480×848, comfy attn)...",
              file=sys.stderr)
        workflow = build_wan_test_clip_workflow("cinemaos_test_clip")
    else:
        workflow = _build_shot_workflow(args)

    _write_output(json.dumps(workflow, indent=2), args.output)


if __name__ == "__main__":
    main()
