#!/usr/bin/env python3
"""
CinemaOS — ComfyUI Workflow Submit
Submits a workflow JSON to the local ComfyUI server and polls for completion.
Usage: python3 scripts/local-comfyui-submit.py --workflow <path.json> [--output-dir <dir>] [--timeout 300]
"""

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

COMFYUI_BASE = "http://127.0.0.1:8188"


def api_get(path: str) -> dict:
    url = f"{COMFYUI_BASE}{path}"
    with urllib.request.urlopen(url, timeout=10) as r:
        return json.loads(r.read())


def api_post(path: str, data: dict) -> dict:
    url = f"{COMFYUI_BASE}{path}"
    payload = json.dumps(data).encode("utf-8")
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read())


def check_server() -> bool:
    try:
        api_get("/system_stats")
        return True
    except Exception:
        return False


def submit_workflow(workflow: dict, client_id: str) -> str:
    payload = {"prompt": workflow, "client_id": client_id}
    result = api_post("/prompt", payload)
    return result.get("prompt_id", "")


def poll_queue(prompt_id: str, timeout: int) -> bool:
    deadline = time.time() + timeout
    last_progress = 0

    while time.time() < deadline:
        try:
            history = api_get(f"/history/{prompt_id}")
            if prompt_id in history:
                outputs = history[prompt_id].get("outputs", {})
                if outputs:
                    return True
                status = history[prompt_id].get("status", {})
                if status.get("completed"):
                    return True
                if status.get("status_str") in ("error", "failed"):
                    print(f"[ERROR] Workflow failed: {status}", file=sys.stderr)
                    return False

            queue = api_get("/queue")
            running = [p for p in queue.get("queue_running", []) if p[1] == prompt_id]
            pending = [p for p in queue.get("queue_pending", []) if p[1] == prompt_id]
            pos = len(pending) if pending else (0 if running else -1)

            if pos != last_progress:
                if running:
                    print(f"  [RUNNING] workflow {prompt_id[:8]}...")
                elif pending:
                    print(f"  [QUEUE] position {pos}")
                last_progress = pos

        except Exception as e:
            print(f"  [poll error] {e}", file=sys.stderr)

        time.sleep(3)

    print(f"[ERROR] Timeout after {timeout}s waiting for {prompt_id}", file=sys.stderr)
    return False


def get_outputs(prompt_id: str, output_dir: str) -> list[str]:
    history = api_get(f"/history/{prompt_id}")
    saved = []

    if prompt_id not in history:
        return saved

    outputs = history[prompt_id].get("outputs", {})
    for node_id, node_out in outputs.items():
        for media_list in node_out.values():
            if not isinstance(media_list, list):
                continue
            for item in media_list:
                if not isinstance(item, dict):
                    continue
                fname = item.get("filename", "")
                subfolder = item.get("subfolder", "")
                if not fname:
                    continue

                # Download from ComfyUI output
                path_param = urllib.parse.urlencode({"filename": fname, "subfolder": subfolder, "type": "output"})
                url = f"{COMFYUI_BASE}/view?{path_param}"
                out_path = os.path.join(output_dir, fname)
                os.makedirs(output_dir, exist_ok=True)

                try:
                    with urllib.request.urlopen(url, timeout=30) as r:
                        with open(out_path, "wb") as f:
                            f.write(r.read())
                    print(f"  [SAVED] {out_path}")
                    saved.append(out_path)
                except Exception as e:
                    print(f"  [WARN] Could not download {fname}: {e}", file=sys.stderr)

    return saved


def main():
    parser = argparse.ArgumentParser(description="Submit a ComfyUI workflow and save output")
    parser.add_argument("--workflow", required=True, help="Path to workflow JSON file")
    parser.add_argument("--output-dir", default="/tmp/comfyui_output", help="Where to save output files")
    parser.add_argument("--timeout", type=int, default=7200, help="Max seconds to wait (default: 7200 = 2h for long video jobs)")
    args = parser.parse_args()

    if not os.path.exists(args.workflow):
        print(f"[ERROR] Workflow file not found: {args.workflow}", file=sys.stderr)
        sys.exit(1)

    with open(args.workflow) as f:
        workflow = json.load(f)

    print(f"=== ComfyUI Submit ===")
    print(f"Workflow: {args.workflow}")
    print(f"Output:   {args.output_dir}")
    print()

    if not check_server():
        print("[ERROR] ComfyUI server not running at http://127.0.0.1:8188", file=sys.stderr)
        print("Start it with: npm run local-video:start", file=sys.stderr)
        sys.exit(1)

    client_id = str(uuid.uuid4())
    print(f"Submitting workflow (client_id={client_id[:8]}) ...")
    prompt_id = submit_workflow(workflow, client_id)

    if not prompt_id:
        print("[ERROR] Failed to get prompt_id from ComfyUI", file=sys.stderr)
        sys.exit(1)

    print(f"  prompt_id: {prompt_id}")
    print("  Polling for completion ...")
    print()

    success = poll_queue(prompt_id, args.timeout)
    if not success:
        print("[FAIL] Workflow did not complete successfully", file=sys.stderr)
        sys.exit(1)

    print()
    print("Retrieving outputs ...")
    saved = get_outputs(prompt_id, args.output_dir)

    if not saved:
        print("[WARN] No output files found in history", file=sys.stderr)
        print("  Check ComfyUI UI at http://127.0.0.1:8188 for manual output")
        sys.exit(1)

    print()
    print(f"[OK] {len(saved)} file(s) saved to {args.output_dir}")
    for p in saved:
        print(f"  {p}")


if __name__ == "__main__":
    main()
