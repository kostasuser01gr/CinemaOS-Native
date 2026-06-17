#!/usr/bin/env python3
"""
veo-probe-budget-gate.py — One-clip Veo probe with hard €50 budget gate.

Usage:
    python3 scripts/veo-probe-budget-gate.py --confirm

Rules:
- Reads API key from macOS Keychain only. Never prints key.
- Tries cheapest/fastest Veo model first.
- Generates exactly ONE probe clip.
- Hard stops on billing/quota/quality failures.
- Hard stops if estimated total for 12 clips exceeds €50.
- Writes result to veo_probe_result.json (never commits this file).
- Updates docs/REAL_MOVIE_BUDGET_GATE.md with outcome.
"""

import sys
import os
import subprocess
import json
import re
import time
import hashlib
import datetime

# ── Confirm flag ───────────────────────────────────────────────────────────────
if "--confirm" not in sys.argv:
    print("Usage: python3 scripts/veo-probe-budget-gate.py --confirm")
    print("  --confirm is required to prevent accidental Veo credit spend.")
    sys.exit(1)

# ── Paths ──────────────────────────────────────────────────────────────────────
SCRIPT_DIR  = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT   = os.path.dirname(SCRIPT_DIR)
OUT_DIR     = "/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/clips"
QA_DIR      = "/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/qa"
PROBE_OUT   = os.path.join(OUT_DIR, "probe_01.mp4")
RESULT_JSON = os.path.join(QA_DIR, "veo_probe_result.json")
GATE_DOC    = os.path.join(REPO_ROOT, "docs", "REAL_MOVIE_BUDGET_GATE.md")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(QA_DIR, exist_ok=True)

# ── Pricing table (last verified 2026-06-17) ───────────────────────────────────
# Source: ai.google.dev/pricing (Veo 2), estimates for Veo 3
PRICING = {
    "veo-2.0-generate-001":           {"usd_per_sec": 0.35, "confidence": "MEDIUM"},
    "veo-3.0-fast-generate-001":      {"usd_per_sec": 0.40, "confidence": "LOW"},
    "veo-3.0-generate-001":           {"usd_per_sec": 0.50, "confidence": "LOW"},
    "veo-3.1-lite-generate-preview":  {"usd_per_sec": 0.35, "confidence": "LOW"},
    "veo-3.1-fast-generate-preview":  {"usd_per_sec": 0.40, "confidence": "LOW"},
    "veo-3.1-generate-preview":       {"usd_per_sec": 0.50, "confidence": "LOW"},
}

EUR_PER_USD = 0.92   # approximate exchange rate
BUDGET_EUR  = 50.0
TOTAL_CLIPS = 12
AVG_CLIP_SEC = 7     # average final clip duration in seconds

# ── Model priority (cheapest/fastest first) ────────────────────────────────────
MODEL_PRIORITY = [
    "veo-3.1-lite-generate-preview",
    "veo-3.0-fast-generate-001",
    "veo-2.0-generate-001",
]

# ── Probe prompt ───────────────────────────────────────────────────────────────
PROBE_PROMPT = (
    "EXT. CITY STREET - NIGHT. A black rideshare sedan idles at the kerb in heavy rain. "
    "Wet asphalt reflects neon signs in cyan and amber. Vertical 9:16 handheld close-up, "
    "slow push toward the driver's door, practical street-light illumination, "
    "cold underexposed neo-noir."
)
PROBE_DUR   = 4       # minimum allowed by Veo 3.x
PROBE_RATIO = "9:16"

# ── Helpers ────────────────────────────────────────────────────────────────────
def redact(s: str) -> str:
    s = re.sub(r'AIzaSy[A-Za-z0-9_\-]+', 'AIzaSy_REDACTED', s)
    s = re.sub(r'AQ\.[A-Za-z0-9_\-]+', 'AQ._REDACTED', s)
    s = re.sub(r'sk-[A-Za-z0-9]{20,}', 'sk-REDACTED', s)
    return s

def get_key() -> str:
    result = subprocess.run(
        ["security", "find-generic-password",
         "-s", "com.cinemaos.native", "-a", "gemini-api-key", "-w"],
        capture_output=True, text=True
    )
    if result.returncode != 0:
        hard_stop("KEYCHAIN_MISSING", "No key found at com.cinemaos.native / gemini-api-key")
    return result.stdout.strip()

def write_result(data: dict):
    data["timestamp"] = datetime.datetime.utcnow().isoformat() + "Z"
    with open(RESULT_JSON, "w") as f:
        json.dump(data, f, indent=2)

def update_gate_doc(status: str, decision: str, reason: str, extras: dict = None):
    """Rewrite the Status block in REAL_MOVIE_BUDGET_GATE.md."""
    try:
        with open(GATE_DOC, "r") as f:
            content = f.read()
        # Update Status line
        content = re.sub(
            r'## Current Status: .*',
            f'## Current Status: {status}',
            content
        )
        # Update Decision row
        content = re.sub(
            r'\| Decision \| .*\|',
            f'| Decision | **{decision}** — {reason} |',
            content
        )
        # Update Probe result row
        probe_result_val = f"{status}"
        if extras and extras.get("probe_cost_eur"):
            probe_result_val += f" (€{extras['probe_cost_eur']:.2f})"
        content = re.sub(
            r'\| Probe result \| .*\|',
            f'| Probe result | {probe_result_val} |',
            content
        )
        if extras:
            if "model" in extras:
                content = re.sub(
                    r'\| Probe model \| .*\|',
                    f'| Probe model | {extras["model"]} |',
                    content
                )
            if "probe_cost_eur" in extras:
                content = re.sub(
                    r'\| Probe cost estimate \| .*\|',
                    f'| Probe cost estimate | €{extras["probe_cost_eur"]:.2f} (~${extras.get("probe_cost_usd", 0):.2f}) |',
                    content
                )
            if "total_eur" in extras:
                content = re.sub(
                    r'\| Estimated total \(12 clips\) \| .*\|',
                    f'| Estimated total (12 clips) | €{extras["total_eur"]:.2f} (~${extras.get("total_usd", 0):.2f}) |',
                    content
                )
            if "under_budget" in extras:
                content = re.sub(
                    r'\| Under €50 budget \| .*\|',
                    f'| Under €50 budget | {"YES ✓" if extras["under_budget"] else "NO — HARD STOP"} |',
                    content
                )
            if "veo_status" in extras:
                content = re.sub(
                    r'\| Veo video route \| .*\|',
                    f'| Veo video route | {extras["veo_status"]} |',
                    content
                )
        with open(GATE_DOC, "w") as f:
            f.write(content)
    except Exception as e:
        print(f"  [warn] Could not update gate doc: {e}")

def hard_stop(code: str, message: str, data: dict = None):
    print(f"\n{'='*60}")
    print(f"HARD STOP — {code}")
    print(f"  {message}")
    print(f"{'='*60}")
    result = {
        "status": "FAILED",
        "stop_code": code,
        "message": redact(message),
        "probe_file": PROBE_OUT,
        "probe_exists": os.path.exists(PROBE_OUT),
    }
    if data:
        result.update(data)
    write_result(result)
    update_gate_doc("STOP", "STOP", redact(message))
    sys.exit(1)

# ── Step 0: Check key ──────────────────────────────────────────────────────────
print("=== Veo Probe Budget Gate ===")
print(f"Budget cap: €{BUDGET_EUR}")
print(f"Output: {PROBE_OUT}")
print()

key = get_key()
print("Key: PRESENT (not printed)")
write_result({"status": "PROBE_PENDING", "probe_file": PROBE_OUT})

# ── Step 1: Import SDK ─────────────────────────────────────────────────────────
try:
    import google.genai as genai
    import google.genai.types as gt
except ImportError:
    hard_stop("SDK_MISSING", "google-genai not installed. Run: pip3 install google-genai")

client = genai.Client(api_key=key)

# ── Step 2: Try each model until one starts ────────────────────────────────────
print("Trying Veo models (cheapest first)...")
selected_model = None
op = None
last_error = None

for model in MODEL_PRIORITY:
    dur = PROBE_DUR
    try:
        print(f"  → {model} (dur={dur}s)...", end=" ", flush=True)
        op = client.models.generate_videos(
            model=model,
            prompt=PROBE_PROMPT,
            config=gt.GenerateVideosConfig(
                aspect_ratio=PROBE_RATIO,
                duration_seconds=dur,
                number_of_videos=1,
            )
        )
        selected_model = model
        print(f"STARTED")
        print(f"  Operation: {str(op.name)[:70] if op.name else 'no name'}")
        break
    except Exception as e:
        err = redact(str(e))
        code_m = re.search(r"'code': (\d+)", err)
        msg_m  = re.search(r"'message': '([^']{0,250})'", err)
        http_code = code_m.group(1) if code_m else "?"
        msg_text  = msg_m.group(1) if msg_m else err[:200]
        last_error = f"HTTP {http_code}: {msg_text}"
        print(f"FAILED — {last_error[:100]}")

        # Classify error
        is_billing = any(x in err for x in [
            "billing", "GCP billing", "paid plan", "upgrade",
            "FAILED_PRECONDITION", "payment"
        ])
        is_quota = "RESOURCE_EXHAUSTED" in err or "quota" in err.lower()

        if is_billing:
            # Explicit billing gate — no point trying cheaper models below this
            hard_stop(
                "BILLING_REQUIRED",
                f"Model {model} requires GCP billing: {msg_text[:200]}",
                {"model_attempted": model, "http_code": http_code}
            )
        # 429 quota — try next model
        if is_quota:
            continue
        # Unknown error — try next
        continue

if selected_model is None:
    hard_stop(
        "ALL_MODELS_FAILED",
        f"All Veo models returned errors. Last: {last_error}",
        {"models_tried": MODEL_PRIORITY, "last_error": redact(last_error or "unknown")}
    )

# ── Step 3: Poll for completion ────────────────────────────────────────────────
print()
print(f"Polling (model={selected_model}, max=10min)...")
MAX_SEC = 600
elapsed = 0
INTERVAL = 10

while not op.done and elapsed < MAX_SEC:
    time.sleep(INTERVAL)
    elapsed += INTERVAL
    try:
        op = client.operations.get(op)
    except Exception as e:
        print(f"  [{elapsed}s] poll error: {redact(str(e))[:80]}")
        continue
    print(f"  [{elapsed:3d}s] {'DONE' if op.done else 'running...'}", flush=True)

if not op.done:
    hard_stop("TIMEOUT", f"Timed out after {MAX_SEC}s waiting for operation",
              {"model": selected_model, "elapsed": elapsed})

if op.error and op.error.code:
    hard_stop("OPERATION_ERROR",
              f"code={op.error.code} {redact(op.error.message)[:200]}",
              {"model": selected_model})

# ── Step 4: Extract video ──────────────────────────────────────────────────────
print("\nExtracting video from response...")
try:
    resp = op.response
    vids = resp.generated_videos if resp and hasattr(resp, "generated_videos") else []
    print(f"  Videos in response: {len(vids) if vids else 0}")
    if not vids:
        hard_stop("NO_VIDEO", "generated_videos list is empty in response",
                  {"model": selected_model, "response": redact(str(resp)[:300])})

    vid = vids[0]
    video_obj = vid.video if hasattr(vid, "video") else None
    if not video_obj:
        hard_stop("NO_VIDEO_OBJECT", "No video object in generated_videos[0]",
                  {"model": selected_model})

    if video_obj.video_bytes:
        with open(PROBE_OUT, "wb") as f:
            f.write(video_obj.video_bytes)
        print(f"  Saved from video_bytes → {PROBE_OUT}")
    elif video_obj.uri:
        print(f"  Downloading from URI...")
        dl = subprocess.run(
            ["/usr/bin/curl", "-sS", "-L", "-o", PROBE_OUT, video_obj.uri],
            capture_output=True
        )
        if dl.returncode != 0:
            hard_stop("DOWNLOAD_FAILED",
                      f"curl exit {dl.returncode}: {dl.stderr.decode()[:200]}",
                      {"model": selected_model})
        print(f"  Downloaded → {PROBE_OUT}")
    else:
        hard_stop("NO_VIDEO_DATA", "Neither video_bytes nor uri in Video object",
                  {"model": selected_model, "video_obj": redact(str(video_obj)[:200])})
except AttributeError as e:
    hard_stop("PARSE_ERROR", f"Response parsing: {e}",
              {"model": selected_model})

# ── Step 5: Verify file ────────────────────────────────────────────────────────
print("\nVerifying output file...")
if not os.path.exists(PROBE_OUT):
    hard_stop("FILE_MISSING", f"Output file not found: {PROBE_OUT}", {"model": selected_model})

size_bytes = os.path.getsize(PROBE_OUT)
print(f"  Size: {size_bytes:,} bytes ({size_bytes/1024/1024:.2f} MB)")
if size_bytes == 0:
    hard_stop("EMPTY_FILE", "probe_01.mp4 is 0 bytes", {"model": selected_model})

# SHA-256
sha = hashlib.sha256()
with open(PROBE_OUT, "rb") as f:
    for chunk in iter(lambda: f.read(65536), b""):
        sha.update(chunk)
sha256 = sha.hexdigest()
print(f"  SHA-256: {sha256}")

# ffprobe
fp = subprocess.run(
    ["ffprobe", "-v", "error",
     "-show_entries", "format=duration,size:stream=codec_name,width,height,r_frame_rate,codec_type",
     "-of", "json", PROBE_OUT],
    capture_output=True, text=True
)
if fp.returncode != 0:
    hard_stop("FFPROBE_FAILED", f"ffprobe error: {fp.stderr[:200]}",
              {"model": selected_model, "size_bytes": size_bytes})

try:
    fp_data = json.loads(fp.stdout)
except Exception as e:
    hard_stop("FFPROBE_PARSE", f"ffprobe JSON parse error: {e}", {"model": selected_model})

duration_sec = float(fp_data.get("format", {}).get("duration", 0))
streams = fp_data.get("streams", [])
video_stream = next((s for s in streams if s.get("codec_type") == "video"), None)

codec    = video_stream.get("codec_name", "?") if video_stream else "?"
width    = video_stream.get("width", 0) if video_stream else 0
height   = video_stream.get("height", 0) if video_stream else 0
fps_raw  = video_stream.get("r_frame_rate", "?") if video_stream else "?"

print(f"  Duration: {duration_sec:.2f}s")
print(f"  Codec:    {codec}")
print(f"  Size:     {width}x{height}")
print(f"  FPS:      {fps_raw}")

# Sanity checks
if duration_sec < 3:
    hard_stop("DURATION_TOO_SHORT", f"Clip is only {duration_sec:.1f}s (minimum 3s)",
              {"model": selected_model, "duration": duration_sec})
if duration_sec > 15:
    hard_stop("DURATION_TOO_LONG", f"Clip is {duration_sec:.1f}s (max sanity 15s)",
              {"model": selected_model, "duration": duration_sec})
if height > 0 and width > 0:
    ar = height / width
    if not (1.6 < ar < 2.1):
        hard_stop("WRONG_ASPECT", f"Aspect ratio {width}x{height} is not 9:16",
                  {"model": selected_model, "width": width, "height": height})

# ── Step 6: Cost estimate ──────────────────────────────────────────────────────
print("\n=== Cost Estimate ===")
pricing = PRICING.get(selected_model, {"usd_per_sec": 0.40, "confidence": "LOW"})
price_per_sec   = pricing["usd_per_sec"]
confidence      = pricing["confidence"]

probe_cost_usd  = duration_sec * price_per_sec
probe_cost_eur  = probe_cost_usd * EUR_PER_USD
clip_cost_usd   = AVG_CLIP_SEC * price_per_sec
clip_cost_eur   = clip_cost_usd * EUR_PER_USD
total_cost_usd  = TOTAL_CLIPS * clip_cost_usd
total_cost_eur  = total_cost_usd * EUR_PER_USD
under_budget    = total_cost_eur < BUDGET_EUR

print(f"  Model:             {selected_model}")
print(f"  Price/sec:         ${price_per_sec:.2f} (confidence: {confidence})")
print(f"  Probe ({duration_sec:.1f}s):    ${probe_cost_usd:.2f} (~€{probe_cost_eur:.2f})")
print(f"  Per final clip ({AVG_CLIP_SEC}s): ${clip_cost_usd:.2f} (~€{clip_cost_eur:.2f})")
print(f"  12 clips total:    ${total_cost_usd:.2f} (~€{total_cost_eur:.2f})")
print(f"  Under €50:         {'YES ✓' if under_budget else 'NO — HARD STOP'}")
print(f"  Cost confidence:   {confidence}")

if confidence == "LOW":
    print(f"  [WARNING] Pricing is estimated, not officially published for {selected_model}.")
    print(f"            Actual cost may vary. Manual confirmation required before batch generation.")

if not under_budget:
    hard_stop(
        "BUDGET_EXCEEDED",
        f"Estimated total €{total_cost_eur:.2f} exceeds €{BUDGET_EUR} budget cap",
        {"model": selected_model, "total_eur": total_cost_eur, "budget_eur": BUDGET_EUR}
    )

# ── Step 7: Write result ───────────────────────────────────────────────────────
result = {
    "status":                "PASSED",
    "probe_file":            PROBE_OUT,
    "model":                 selected_model,
    "prompt":                PROBE_PROMPT,
    "duration_sec":          round(duration_sec, 2),
    "codec":                 codec,
    "width":                 width,
    "height":                height,
    "fps":                   fps_raw,
    "size_bytes":            size_bytes,
    "sha256":                sha256,
    "price_per_sec_usd":     price_per_sec,
    "price_confidence":      confidence,
    "probe_cost_usd":        round(probe_cost_usd, 4),
    "probe_cost_eur":        round(probe_cost_eur, 4),
    "avg_clip_sec":          AVG_CLIP_SEC,
    "clip_cost_usd":         round(clip_cost_usd, 4),
    "clip_cost_eur":         round(clip_cost_eur, 4),
    "total_clips":           TOTAL_CLIPS,
    "estimated_total_usd":   round(total_cost_usd, 2),
    "estimated_total_eur":   round(total_cost_eur, 2),
    "budget_cap_eur":        BUDGET_EUR,
    "under_budget":          under_budget,
    "decision":              "PROCEED" if under_budget else "STOP",
}
write_result(result)

# ── Step 8: Update gate doc ────────────────────────────────────────────────────
update_gate_doc(
    "PROBE_PASSED",
    "PROCEED",
    f"Probe succeeded. Est. total €{total_cost_eur:.2f} < €{BUDGET_EUR}",
    {
        "model":             selected_model,
        "probe_cost_usd":    probe_cost_usd,
        "probe_cost_eur":    probe_cost_eur,
        "total_usd":         total_cost_usd,
        "total_eur":         total_cost_eur,
        "under_budget":      under_budget,
        "veo_status":        f"ENABLED ({selected_model})",
    }
)

# ── Done ───────────────────────────────────────────────────────────────────────
print()
print("="*60)
print("PROBE PASSED")
print(f"  File:      {PROBE_OUT}")
print(f"  Size:      {size_bytes:,} bytes")
print(f"  Duration:  {duration_sec:.2f}s")
print(f"  SHA-256:   {sha256[:16]}...")
print(f"  Cost:      ~€{probe_cost_eur:.2f}")
print(f"  12-clip:   ~€{total_cost_eur:.2f} (under €{BUDGET_EUR}: {'YES' if under_budget else 'NO'})")
if confidence == "LOW":
    print(f"  [WARNING]  Pricing confidence LOW — manual confirm before batch")
print(f"  Decision:  PROCEED")
print(f"  Result:    {RESULT_JSON}")
print("="*60)
