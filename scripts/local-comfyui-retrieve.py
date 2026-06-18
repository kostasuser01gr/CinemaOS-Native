#!/usr/bin/env python3
"""
CinemaOS — ComfyUI Output Retrieval
Polls ComfyUI history for a known prompt_id and copies the output MP4 to a target directory.
Use this when the submit script has timed out but ComfyUI is still generating (or has finished).
Usage:
  python3 scripts/local-comfyui-retrieve.py --prompt-id <uuid> --output-dir <dir> [--timeout 14400]
"""

import argparse
import json
import os
import shutil
import sys
import time
import urllib.parse
import urllib.request

COMFYUI_BASE = "http://127.0.0.1:8188"
COMFYUI_OUTPUT_DIR = "/Volumes/CORSAIR/Workspace/AI_LOCAL_VIDEO/ComfyUI/output"


def api_get(path: str) -> dict:
    url = f"{COMFYUI_BASE}{path}"
    with urllib.request.urlopen(url, timeout=10) as r:
        return json.loads(r.read())


def check_server() -> bool:
    try:
        api_get("/system_stats")
        return True
    except Exception:
        return False


def poll_until_done(prompt_id: str, timeout: int) -> bool:
    deadline = time.time() + timeout
    last_step = -1
    dots = 0

    print(f"[retrieve] Waiting for prompt_id {prompt_id[:16]}... (timeout: {timeout}s)")
    while time.time() < deadline:
        try:
            history = api_get(f"/history/{prompt_id}")
            if prompt_id in history:
                outputs = history[prompt_id].get("outputs", {})
                if outputs:
                    print(f"\n[retrieve] Prompt completed — outputs available.")
                    return True
                status = history[prompt_id].get("status", {})
                if status.get("completed"):
                    print(f"\n[retrieve] Prompt completed (status.completed).")
                    return True
                if status.get("status_str") in ("error", "failed"):
                    print(f"\n[ERROR] Prompt failed: {status}", file=sys.stderr)
                    return False

            # Also check queue for progress hint
            queue = api_get("/queue")
            running = [p for p in queue.get("queue_running", []) if p[1] == prompt_id]
            pending = [p for p in queue.get("queue_pending", []) if p[1] == prompt_id]

            if running or pending:
                dots = (dots + 1) % 60
                if dots == 1:
                    elapsed = int(time.time() - (deadline - timeout))
                    print(f"  [RUNNING] elapsed {elapsed//60}m{elapsed%60}s ...", flush=True)
            else:
                # Not in queue and not in history — may be loading or between states
                pass

        except Exception as e:
            print(f"  [poll error] {e}", file=sys.stderr)

        time.sleep(30)

    print(f"\n[ERROR] Timeout after {timeout}s — prompt {prompt_id[:16]} not completed", file=sys.stderr)
    return False


def get_output_files(prompt_id: str) -> list[str]:
    """Return list of output filenames from ComfyUI history."""
    try:
        history = api_get(f"/history/{prompt_id}")
    except Exception as e:
        print(f"[ERROR] Could not fetch history: {e}", file=sys.stderr)
        return []

    if prompt_id not in history:
        return []

    found = []
    outputs = history[prompt_id].get("outputs", {})
    for node_id, node_out in outputs.items():
        for key, media_list in node_out.items():
            if not isinstance(media_list, list):
                continue
            for item in media_list:
                if isinstance(item, dict) and item.get("filename"):
                    found.append((item["filename"], item.get("subfolder", "")))
    return found


def copy_outputs(prompt_id: str, output_dir: str) -> list[str]:
    file_tuples = get_output_files(prompt_id)
    if not file_tuples:
        print("[WARN] No output files found in ComfyUI history", file=sys.stderr)
        return []

    os.makedirs(output_dir, exist_ok=True)
    copied = []

    for fname, subfolder in file_tuples:
        # Try disk path first (faster than HTTP)
        if subfolder:
            disk_src = os.path.join(COMFYUI_OUTPUT_DIR, subfolder, fname)
        else:
            disk_src = os.path.join(COMFYUI_OUTPUT_DIR, fname)

        dst = os.path.join(output_dir, fname)

        if os.path.isfile(disk_src):
            shutil.copy2(disk_src, dst)
            size = os.path.getsize(dst)
            print(f"  [COPIED] {dst}  ({size//1024}KB)")
            copied.append(dst)
        else:
            # Fall back to HTTP download
            path_param = urllib.parse.urlencode({"filename": fname, "subfolder": subfolder, "type": "output"})
            url = f"{COMFYUI_BASE}/view?{path_param}"
            try:
                with urllib.request.urlopen(url, timeout=60) as r:
                    with open(dst, "wb") as f:
                        f.write(r.read())
                size = os.path.getsize(dst)
                print(f"  [DOWNLOADED] {dst}  ({size//1024}KB)")
                copied.append(dst)
            except Exception as e:
                print(f"  [ERROR] Could not retrieve {fname}: {e}", file=sys.stderr)

    return copied


def main():
    parser = argparse.ArgumentParser(description="Retrieve ComfyUI output for a completed (or pending) prompt")
    parser.add_argument("--prompt-id", required=True, help="ComfyUI prompt_id UUID")
    parser.add_argument("--output-dir", required=True, help="Directory to save output files")
    parser.add_argument("--timeout", type=int, default=14400,
                        help="Max seconds to wait for completion (default: 14400 = 4h)")
    parser.add_argument("--no-wait", action="store_true",
                        help="Do not wait — only retrieve if already complete")
    args = parser.parse_args()

    if not check_server():
        print("[ERROR] ComfyUI not running at http://127.0.0.1:8188", file=sys.stderr)
        sys.exit(1)

    # Check if already complete first
    file_tuples = get_output_files(args.prompt_id)
    if file_tuples:
        print(f"[retrieve] Already complete — found {len(file_tuples)} output(s)")
        copied = copy_outputs(args.prompt_id, args.output_dir)
        print(f"[retrieve] Done — {len(copied)} file(s) retrieved")
        sys.exit(0 if copied else 1)

    if args.no_wait:
        print(f"[retrieve] Not yet complete and --no-wait set", file=sys.stderr)
        sys.exit(2)

    # Wait until done
    ok = poll_until_done(args.prompt_id, args.timeout)
    if not ok:
        sys.exit(1)

    copied = copy_outputs(args.prompt_id, args.output_dir)
    if not copied:
        print("[ERROR] Retrieval failed — no files copied", file=sys.stderr)
        sys.exit(1)

    print(f"[retrieve] Success — {len(copied)} file(s) saved to {args.output_dir}")


if __name__ == "__main__":
    main()
