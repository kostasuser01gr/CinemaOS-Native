#!/usr/bin/env python3
"""
CinemaOS — ComfyUI Workflow Builder (ComfyUI 0.25.0 compatible)
Generates ComfyUI-compatible workflow JSON for Last Fare Episode 1 shots.

Usage:
  python3 scripts/local-video-workflow-builder.py --shot 01 --model wan
  python3 scripts/local-video-workflow-builder.py --shot 01 --model ltxv
  python3 scripts/local-video-workflow-builder.py --shot 09 --model wan --ref-image ref.png
  python3 scripts/local-video-workflow-builder.py --shot 01 --test-clip

Node architecture (ComfyUI 0.25.0):
  Wan 2.1 T2V: UNETLoader + CLIPLoader(wan) + CLIPTextEncode + WanImageToVideo + KSampler + VAEDecode
  LTX-Video:   UNETLoader + DualCLIPLoader(ltxv) + CLIPTextEncodeFlux + LTXVConditioning + EmptyLTXVLatentVideo + KSampler + VAEDecode
  Both output via VHS_VideoCombine (video/h264-mp4)
"""

import argparse
import json
import os
import sys

# ── Model filenames (in ComfyUI models/ directories) ─────────────────────────
WAN_UNET    = "Wan2_1-T2V-1_3B_bf16.safetensors"   # → models/diffusion_models/
WAN_CLIP    = "umt5-xxl-enc-fp8_e4m3fn.safetensors" # → models/text_encoders/
WAN_VAE     = "Wan2_1_VAE_bf16.safetensors"          # → models/vae/
LTXV_UNET   = "ltx-video-2b-v0.9.5.safetensors"     # → models/diffusion_models/
LTXV_CLIP   = "t5xxl_fp16.safetensors"               # → models/text_encoders/
LTXV_VAE    = "ltx-video-vae.safetensors"            # → models/vae/
SVD_CKPT    = "svd_xt.safetensors"                   # → models/checkpoints/ (fallback)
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


def build_wan_t2v_workflow(shot_id: str, output_prefix: str, seed: int = 42) -> dict:
    """
    Wan 2.1 T2V 1.3B workflow for ComfyUI 0.25.0.
    Pipeline: UNETLoader → CLIPLoader(wan) → CLIPTextEncode ×2
              → WanImageToVideo → KSampler → VAEDecode → VHS_VideoCombine
    """
    shot = SHOT_PROMPTS[shot_id]
    width, height = 576, 1024  # 9:16 vertical
    # Wan 2.1 runs at 16fps; use multiples of 4+1 (e.g. 33, 65, 81, 97)
    target_frames = shot["duration"] * 16
    # Clamp and round to nearest valid length (4n+1)
    clamped = max(17, min(target_frames, 97))
    frames = ((clamped - 1) // 4) * 4 + 1  # ensure 4n+1 format

    return {
        # 1. Load Wan 2.1 T2V 1.3B UNet
        "1": {
            "class_type": "UNETLoader",
            "inputs": {
                "unet_name": WAN_UNET,
                "weight_dtype": "default"
            }
        },
        # 2. Load UMT5 text encoder for Wan
        "2": {
            "class_type": "CLIPLoader",
            "inputs": {
                "clip_name": WAN_CLIP,
                "type": "wan",
                "device": "default"
            }
        },
        # 3. Load Wan VAE
        "3": {
            "class_type": "VAELoader",
            "inputs": {
                "vae_name": WAN_VAE
            }
        },
        # 4. Encode positive prompt
        "4": {
            "class_type": "CLIPTextEncode",
            "inputs": {
                "clip": ["2", 0],
                "text": shot["prompt"]
            }
        },
        # 5. Encode negative prompt
        "5": {
            "class_type": "CLIPTextEncode",
            "inputs": {
                "clip": ["2", 0],
                "text": NEGATIVE_PROMPT
            }
        },
        # 6. WanImageToVideo: conditions the latent for T2V (no start_image = pure T2V)
        # Outputs: positive_cond, negative_cond, initial_latent
        "6": {
            "class_type": "WanImageToVideo",
            "inputs": {
                "positive": ["4", 0],
                "negative": ["5", 0],
                "vae": ["3", 0],
                "width": width,
                "height": height,
                "length": frames,
                "batch_size": 1
            }
        },
        # 7. KSampler: denoise the conditioned latent
        "7": {
            "class_type": "KSampler",
            "inputs": {
                "model": ["1", 0],
                "positive": ["6", 0],
                "negative": ["6", 1],
                "latent_image": ["6", 2],
                "seed": seed,
                "steps": 20,
                "cfg": 6.0,
                "sampler_name": "dpmpp_2m",
                "scheduler": "simple",
                "denoise": 1.0
            }
        },
        # 8. VAEDecode: decode latent to image frames
        "8": {
            "class_type": "VAEDecode",
            "inputs": {
                "samples": ["7", 0],
                "vae": ["3", 0]
            }
        },
        # 9. VHS_VideoCombine: export as h264 MP4
        "9": {
            "class_type": "VHS_VideoCombine",
            "inputs": {
                "images": ["8", 0],
                "frame_rate": 16,
                "loop_count": 0,
                "filename_prefix": output_prefix,
                "format": MP4_FORMAT,
                "save_output": True
            }
        }
    }


def build_wan_test_clip_workflow(output_prefix: str = "cinemaos_test_clip") -> dict:
    """Minimal test clip: 33 frames (~2s) at 576×1024 with a simple neo-noir prompt."""
    # Directly build with test prompt bypassing shot lookup
    width, height = 576, 1024
    frames = 33  # 33 = 4×8+1, ~2s at 16fps

    return {
        "1": {
            "class_type": "UNETLoader",
            "inputs": {"unet_name": WAN_UNET, "weight_dtype": "default"}
        },
        "2": {
            "class_type": "CLIPLoader",
            "inputs": {"clip_name": WAN_CLIP, "type": "wan", "device": "default"}
        },
        "3": {
            "class_type": "VAELoader",
            "inputs": {"vae_name": WAN_VAE}
        },
        "4": {
            "class_type": "CLIPTextEncode",
            "inputs": {"clip": ["2", 0], "text": TEST_PROMPT}
        },
        "5": {
            "class_type": "CLIPTextEncode",
            "inputs": {"clip": ["2", 0], "text": "text, watermark, distortion, blur, bright"}
        },
        "6": {
            "class_type": "WanImageToVideo",
            "inputs": {
                "positive": ["4", 0],
                "negative": ["5", 0],
                "vae": ["3", 0],
                "width": width,
                "height": height,
                "length": frames,
                "batch_size": 1
            }
        },
        "7": {
            "class_type": "KSampler",
            "inputs": {
                "model": ["1", 0],
                "positive": ["6", 0],
                "negative": ["6", 1],
                "latent_image": ["6", 2],
                "seed": 12345,
                "steps": 15,
                "cfg": 6.0,
                "sampler_name": "dpmpp_2m",
                "scheduler": "simple",
                "denoise": 1.0
            }
        },
        "8": {
            "class_type": "VAEDecode",
            "inputs": {"samples": ["7", 0], "vae": ["3", 0]}
        },
        "9": {
            "class_type": "VHS_VideoCombine",
            "inputs": {
                "images": ["8", 0],
                "frame_rate": 16,
                "loop_count": 0,
                "filename_prefix": output_prefix,
                "format": MP4_FORMAT,
                "save_output": True
            }
        }
    }


def build_ltxv_workflow(shot_id: str, output_prefix: str, seed: int = 42) -> dict:
    """
    LTX-Video 2B workflow for ComfyUI 0.25.0.
    Pipeline: UNETLoader + DualCLIPLoader(ltxv) + CLIPTextEncodeFlux ×2
              + LTXVConditioning + EmptyLTXVLatentVideo + KSampler + VAELoader + VAEDecode
    """
    shot = SHOT_PROMPTS[shot_id]
    width, height = 576, 1024
    # LTX-Video runs at 24fps, max 193 frames
    frames = min(shot["duration"] * 24, 193)

    return {
        # 1. Load LTX-Video 2B UNet
        "1": {
            "class_type": "UNETLoader",
            "inputs": {
                "unet_name": LTXV_UNET,
                "weight_dtype": "default"
            }
        },
        # 2. Load T5 text encoder for LTX-Video
        "2": {
            "class_type": "DualCLIPLoader",
            "inputs": {
                "clip_name1": LTXV_CLIP,
                "clip_name2": "",
                "type": "ltxv",
                "device": "default"
            }
        },
        # 3. Load LTX-Video VAE
        "3": {
            "class_type": "VAELoader",
            "inputs": {
                "vae_name": LTXV_VAE
            }
        },
        # 4. Encode positive prompt (Flux-style: clip_l + t5xxl)
        "4": {
            "class_type": "CLIPTextEncodeFlux",
            "inputs": {
                "clip": ["2", 0],
                "clip_l": shot["prompt"],
                "t5xxl": shot["prompt"],
                "guidance": 3.5
            }
        },
        # 5. Encode negative prompt
        "5": {
            "class_type": "CLIPTextEncodeFlux",
            "inputs": {
                "clip": ["2", 0],
                "clip_l": NEGATIVE_PROMPT,
                "t5xxl": NEGATIVE_PROMPT,
                "guidance": 3.5
            }
        },
        # 6. LTXVConditioning: adjusts conditioning for LTX video format
        "6": {
            "class_type": "LTXVConditioning",
            "inputs": {
                "positive": ["4", 0],
                "negative": ["5", 0],
                "frame_rate": 24,
                "length": frames,
                "batch_size": 1
            }
        },
        # 7. Create empty latent video tensor
        "7": {
            "class_type": "EmptyLTXVLatentVideo",
            "inputs": {
                "width": width,
                "height": height,
                "length": frames,
                "batch_size": 1
            }
        },
        # 8. KSampler: denoise
        "8": {
            "class_type": "KSampler",
            "inputs": {
                "model": ["1", 0],
                "positive": ["6", 0],
                "negative": ["6", 1],
                "latent_image": ["7", 0],
                "seed": seed,
                "steps": 25,
                "cfg": 3.5,
                "sampler_name": "euler",
                "scheduler": "beta",
                "denoise": 1.0
            }
        },
        # 9. VAEDecode: decode to image frames
        "9": {
            "class_type": "VAEDecode",
            "inputs": {
                "samples": ["8", 0],
                "vae": ["3", 0]
            }
        },
        # 10. VHS_VideoCombine: export as h264 MP4
        "10": {
            "class_type": "VHS_VideoCombine",
            "inputs": {
                "images": ["9", 0],
                "frame_rate": 24,
                "loop_count": 0,
                "filename_prefix": output_prefix,
                "format": MP4_FORMAT,
                "save_output": True
            }
        }
    }


def build_svd_workflow(shot_id: str, output_prefix: str, ref_image_path: str) -> dict:
    """SVD image-to-video fallback workflow (unchanged, uses CheckpointLoaderSimple)."""
    shot = SHOT_PROMPTS[shot_id]
    frames = min(shot["duration"] * 8, 25)  # SVD ~8fps, max 25 frames

    return {
        "1": {
            "class_type": "CheckpointLoaderSimple",
            "inputs": {"ckpt_name": SVD_CKPT}
        },
        "2": {
            "class_type": "LoadImage",
            "inputs": {"image": ref_image_path}
        },
        "3": {
            "class_type": "SVD_img2vid_Conditioning",
            "inputs": {
                "clip_vision": ["1", 1],
                "init_image": ["2", 0],
                "vae": ["1", 2],
                "width": 576,
                "height": 1024,
                "video_frames": frames,
                "motion_bucket_id": 127,
                "fps": 8,
                "augmentation_level": 0.0
            }
        },
        "4": {
            "class_type": "KSampler",
            "inputs": {
                "model": ["1", 0],
                "positive": ["3", 0],
                "negative": ["3", 1],
                "latent_image": ["3", 2],
                "seed": 42,
                "steps": 20,
                "cfg": 2.5,
                "sampler_name": "euler",
                "scheduler": "karras",
                "denoise": 1.0
            }
        },
        "5": {
            "class_type": "VAEDecode",
            "inputs": {"samples": ["4", 0], "vae": ["1", 2]}
        },
        "6": {
            "class_type": "VHS_VideoCombine",
            "inputs": {
                "images": ["5", 0],
                "frame_rate": 8,
                "loop_count": 0,
                "filename_prefix": output_prefix,
                "format": MP4_FORMAT,
                "save_output": True
            }
        }
    }


def _resolve_model(model: str, shot: dict, ref_image: str | None) -> str:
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
    prefix = f"cinemaos_shot_{shot_id}"
    print(f"Building workflow: shot {shot_id} ({shot['type']}) model={model}", file=sys.stderr)
    if model == "svd":
        return build_svd_workflow(shot_id, prefix, args.ref_image)
    if model == "ltxv":
        return build_ltxv_workflow(shot_id, prefix, seed=args.seed)
    return build_wan_t2v_workflow(shot_id, prefix, seed=args.seed)


def _write_output(workflow_json: str, output_path: str | None) -> None:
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
    parser = argparse.ArgumentParser(description="Build ComfyUI 0.25.0 workflow for Last Fare shots")
    parser.add_argument("--shot", help="Shot number (01–12)")
    parser.add_argument("--model", default="auto", choices=["wan", "ltxv", "svd", "auto"],
                        help="Model: wan=Wan2.1 T2V 1.3B (default), ltxv=LTX-Video 2B, svd=fallback i2v")
    parser.add_argument("--ref-image", help="Reference image path (for SVD i2v shots)")
    parser.add_argument("--test-clip", action="store_true",
                        help="Generate a short 2s test clip workflow (no --shot required)")
    parser.add_argument("--seed", type=int, default=42, help="RNG seed (default: 42)")
    parser.add_argument("--output", default=None, help="Output JSON path (default: stdout)")
    args = parser.parse_args()

    if args.test_clip:
        print("Building test clip workflow (Wan 2.1 T2V 1.3B, 33 frames @ 576×1024)...", file=sys.stderr)
        workflow = build_wan_test_clip_workflow("cinemaos_test_clip")
    else:
        workflow = _build_shot_workflow(args)

    _write_output(json.dumps(workflow, indent=2), args.output)


if __name__ == "__main__":
    main()
