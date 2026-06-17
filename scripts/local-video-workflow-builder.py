#!/usr/bin/env python3
"""
CinemaOS — ComfyUI Workflow Builder
Generates ComfyUI-compatible workflow JSON for Last Fare Episode 1 shots.
Usage: python3 scripts/local-video-workflow-builder.py --shot 01 --model ltxv [--output workflow.json]
       python3 scripts/local-video-workflow-builder.py --shot 01 --model svd --ref-image ref.png
"""

import argparse
import json
import os
import sys

# ── Shot definitions ──────────────────────────────────────────────────────────
SHOT_PROMPTS = {
    "01": {
        "prompt": "Extreme close-up of a tired woman in her late 30s inside a dark car at night. Her face is lit from below by cold blue-white phone screen glow. Warm amber dashboard light at her jaw edge. Rain-streaked window behind her with blurred cyan streetlight. She hesitates, then her finger slowly taps the phone screen once. Very slow push-in. Weariness, resignation. Cinematic handheld micro-movement, film grain, underexposed, deep shadows, neo-noir, vertical 9:16.",
        "duration": 7, "preferred_model": "ltxv", "type": "t2v"
    },
    "02": {
        "prompt": "Interior of a black sedan at night — looking through rain-streaked passenger window toward dark street. A large male figure in a dark coat approaches from distance, carrying a worn dark duffel bag. Single harsh cold cyan-white streetlamp above him, wet asphalt reflecting amber neon. He walks slowly, face obscured by shadow and rain. Very slow handheld pan. Film grain, underexposed, neo-noir, vertical 9:16.",
        "duration": 7, "preferred_model": "ltxv", "type": "t2v"
    },
    "03": {
        "prompt": "From inside a dark car looking into the back seat. Rear car door opens — cold cyan exterior light floods briefly into dark interior. A large male figure in dark coat enters, carries a worn dark duffel bag which he places carefully on the seat beside him. Face in shadow. Door closes. Interior goes dark. Film grain, underexposed, neo-noir, vertical 9:16.",
        "duration": 6, "preferred_model": "ltxv", "type": "t2v"
    },
    "04": {
        "prompt": "Low-angle dashboard POV inside a moving black sedan at night. Camera at dashboard level looking forward through rain-streaked windshield. Woman's hands on steering wheel in foreground, dark jacket. Car moves through darkening urban streets into empty industrial roads. Cyan and amber neon reflections streak across rain-streaked glass. Dashboard amber glow reflects off windshield. Slow tense forward motion. Cinematic, underexposed neo-noir, vertical 9:16.",
        "duration": 8, "preferred_model": "ltxv", "type": "t2v"
    },
    "05": {
        "prompt": "Extreme close-up of rearview mirror inside dark moving car at night. Mirror centered in frame. In mirror: a woman's eyes — tired, alert, suspicious — glance upward, hold, then return forward. Behind her reflection: dark male silhouette in back seat, face in shadow, outline of duffel bag beside him. Tense, intimate, claustrophobic. Film grain, deeply underexposed, neo-noir, vertical 9:16.",
        "duration": 7, "preferred_model": "ltxv", "type": "t2v"
    },
    "06": {
        "prompt": "Close-up profile of a woman in her late 30s driving alone in a dark car at night. Passing neon reflections — cyan then amber — sweep across her face from the side as car moves. Her jaw tightens almost imperceptibly. Eyes narrow slightly. Controlled, interior, restrained. Background dark blurred interior. Shallow depth of field. Film grain, underexposed, neo-noir, cinematic handheld, vertical 9:16.",
        "duration": 6, "preferred_model": "ltxv", "type": "t2v"
    },
    "07": {
        "prompt": "Exterior low-angle tracking shot at night. A black sedan moves slowly along an industrial pier loading row, pulling beside a massive dilapidated warehouse. Camera at ground level, slightly behind and to the side. Wet concrete glistens. Single flickering sodium vapor streetlamp casts hard orange-yellow light and long dark shadows across crumbling warehouse facade. Car's red tail lights reflect off wet ground as it slows to a stop. No other vehicles, no people. Film grain, deeply underexposed, neo-noir, vertical 9:16.",
        "duration": 9, "preferred_model": "ltxv", "type": "t2v"
    },
    "08": {
        "prompt": "Interior of parked dark car at night — driver perspective looking into back seat. Rear door opens. Cold harsh industrial light floods briefly from outside. Large dark-coated male figure exits slowly — steps into exterior light but remains mostly silhouette, rim-lit from behind. He pauses, then steps into warehouse darkness. THE WORN DARK DUFFEL BAG REMAINS ON THE BACK SEAT — he does not take it. Door closes slowly. Interior goes dark. Abandoned duffel sits alone. Film grain, underexposed, neo-noir, vertical 9:16.",
        "duration": 8, "preferred_model": "ltxv", "type": "t2v"
    },
    "09": {
        "prompt": "Tight medium shot of worn dark duffel bag sitting alone on a car back seat at night. Bag in lower two-thirds of vertical frame. Faintly illuminated by cold exterior light. Very still. Then: a woman's dark-gloved hand enters slowly from the bottom of the frame and hovers above the bag — fingers slightly spread, NOT touching, suspended in deliberation. Hand barely trembles. Nothing else moves. Subtle handheld sway. Film grain, extremely underexposed, neo-noir, vertical 9:16.",
        "duration": 6, "preferred_model": "svd", "type": "i2v"
    },
    "10": {
        "prompt": "Close-up of a woman in her late 30s alone in a parked car at night. Her eyes move: upward toward mirror, then sideways toward back seat (off-camera), then forward. Fear held under control, moral calculation on her face. Lighting: faint amber dashboard below and cold phone-screen light from lap. Complete darkness outside. Very slow push-in on her face. Film grain, deeply underexposed, psychological, neo-noir, vertical 9:16.",
        "duration": 7, "preferred_model": "ltxv", "type": "t2v"
    },
    "11": {
        "prompt": "Extreme close-up of heavy metal zipper on worn dark duffel bag. Zipper fills most of vertical frame — individual metal teeth visible, worn leather pull tab. Dim cold cyan sliver of light on metal teeth only. Then: a bare female finger (no glove) enters frame slowly from the left and approaches the zipper pull. Finger slows as it approaches. Barely touches the zipper pull — just the tip resting on cold metal. Then stillness. Zipper does NOT open. Extremely shallow depth of field. Film grain, ultra-dark, maximum tension through stillness, vertical 9:16.",
        "duration": 6, "preferred_model": "svd", "type": "i2v"
    },
    "12": {
        "prompt": "Extreme close-up — bare hand slowly pulls zipper of worn dark duffel bag open. Zipper teeth separate. Interior of bag is revealed as pure shadow — completely dark, completely unidentifiable. Faint cold cyan light hits only the zipper opening itself, NOT the contents. Contents are NOT visible — just darkness. After 3 seconds, slight camera shake builds, then HARD CUT TO BLACK. Film grain, ultra-dark, vertical 9:16. 4 seconds total.",
        "duration": 4, "preferred_model": "svd", "type": "i2v"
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


def build_ltxv_workflow(shot_id: str, output_prefix: str) -> dict:
    """Build a minimal LTX-Video text-to-video ComfyUI workflow."""
    shot = SHOT_PROMPTS[shot_id]
    width, height = 576, 1024  # 9:16 vertical
    frames = min(shot["duration"] * 24, 193)  # LTX max frames

    return {
        "1": {
            "class_type": "LTXVLoader",
            "inputs": {
                "ckpt_name": "ltx-video-2b-v0.9.5.safetensors",
                "dtype": "bfloat16"
            }
        },
        "2": {
            "class_type": "CLIPTextEncodeFlux",
            "inputs": {
                "clip": ["1", 1],
                "clip_l": shot["prompt"],
                "t5xxl": shot["prompt"],
                "guidance": 3.5
            }
        },
        "3": {
            "class_type": "CLIPTextEncodeFlux",
            "inputs": {
                "clip": ["1", 1],
                "clip_l": NEGATIVE_PROMPT,
                "t5xxl": NEGATIVE_PROMPT,
                "guidance": 3.5
            }
        },
        "4": {
            "class_type": "LTXVConditioning",
            "inputs": {
                "positive": ["2", 0],
                "negative": ["3", 0],
                "frame_rate": 24,
                "length": frames,
                "batch_size": 1
            }
        },
        "5": {
            "class_type": "EmptyLTXVLatentVideo",
            "inputs": {
                "width": width,
                "height": height,
                "length": frames,
                "batch_size": 1
            }
        },
        "6": {
            "class_type": "KSampler",
            "inputs": {
                "model": ["1", 0],
                "positive": ["4", 0],
                "negative": ["4", 1],
                "latent_image": ["5", 0],
                "seed": 42,
                "steps": 25,
                "cfg": 3.5,
                "sampler_name": "euler",
                "scheduler": "beta",
                "denoise": 1.0
            }
        },
        "7": {
            "class_type": "LTXVDecoder",
            "inputs": {
                "vae": ["1", 2],
                "samples": ["6", 0],
                "enable_vae_tiling": True
            }
        },
        "8": {
            "class_type": "VHS_VideoCombine",
            "inputs": {
                "images": ["7", 0],
                "frame_rate": 24,
                "loop_count": 0,
                "filename_prefix": output_prefix,
                "format": "video/h264-mp4",
                "save_output": True
            }
        }
    }


def build_svd_workflow(shot_id: str, output_prefix: str, ref_image_path: str) -> dict:
    """Build a minimal SVD image-to-video ComfyUI workflow."""
    shot = SHOT_PROMPTS[shot_id]
    frames = min(shot["duration"] * 8, 25)  # SVD runs at ~8fps, max 25 frames

    return {
        "1": {
            "class_type": "CheckpointLoaderSimple",
            "inputs": {"ckpt_name": "svd_xt.safetensors"}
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
                "format": "video/h264-mp4",
                "save_output": True
            }
        }
    }


def main():
    parser = argparse.ArgumentParser(description="Build ComfyUI workflow for Last Fare shots")
    parser.add_argument("--shot", required=True, help="Shot number (01–12)")
    parser.add_argument("--model", default="auto", choices=["ltxv", "svd", "auto"],
                        help="Model to use (auto selects based on shot type)")
    parser.add_argument("--ref-image", help="Reference image path (required for SVD/i2v shots)")
    parser.add_argument("--output", default=None, help="Output JSON path (default: stdout)")
    args = parser.parse_args()

    shot_id = args.shot.zfill(2)
    if shot_id not in SHOT_PROMPTS:
        print(f"[ERROR] Unknown shot: {args.shot} (valid: 01–12)", file=sys.stderr)
        sys.exit(1)

    shot = SHOT_PROMPTS[shot_id]
    model = args.model
    if model == "auto":
        model = shot["preferred_model"]

    output_prefix = f"cinemaos_shot_{shot_id}"

    print(f"Building workflow for shot {shot_id} ({shot['type']}) with model {model}", file=sys.stderr)

    if model == "svd":
        if not args.ref_image:
            print(f"[WARN] SVD is image-to-video — provide --ref-image for best results", file=sys.stderr)
            print(f"  Falling back to LTXV text-to-video", file=sys.stderr)
            model = "ltxv"
        else:
            workflow = build_svd_workflow(shot_id, output_prefix, args.ref_image)

    if model == "ltxv":
        workflow = build_ltxv_workflow(shot_id, output_prefix)

    workflow_json = json.dumps(workflow, indent=2)

    if args.output:
        os.makedirs(os.path.dirname(args.output) if os.path.dirname(args.output) else ".", exist_ok=True)
        with open(args.output, "w") as f:
            f.write(workflow_json)
        print(f"[OK] Workflow written to: {args.output}", file=sys.stderr)
    else:
        print(workflow_json)


if __name__ == "__main__":
    main()
