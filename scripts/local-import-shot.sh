#!/usr/bin/env bash
# CinemaOS — Import a locally generated shot clip into manual_imports after verification.
# Usage: bash scripts/local-import-shot.sh --shot 02 --source /path/to/cinemaos_shot_02_00001.mp4
# Runs ffprobe acceptance gate, SHA check against fallback, then copies to both:
#   local_generated/shot_XX.mp4
#   manual_imports/shot_XX.mp4
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCAL_GEN="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/local_generated"
MANUAL_IMPORTS="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports"
REJECTED_DIR="$LOCAL_GEN/rejected"
FALLBACK="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/fallback_free/fallback_cut.mp4"

SHOT=""
SOURCE=""

for arg in "$@"; do
  case "$arg" in
    --shot) NEXT_IS_SHOT=1 ;;
    --source) NEXT_IS_SOURCE=1 ;;
    *)
      if [[ "${NEXT_IS_SHOT:-0}" == "1" ]]; then SHOT="$arg"; NEXT_IS_SHOT=0
      elif [[ "${NEXT_IS_SOURCE:-0}" == "1" ]]; then SOURCE="$arg"; NEXT_IS_SOURCE=0
      fi
    ;;
  esac
done

if [[ -z "$SHOT" || -z "$SOURCE" ]]; then
  echo "Usage: $0 --shot <NN> --source <path-to-generated-mp4>"
  exit 1
fi

SHOT_PADDED=$(printf "%02d" "$SHOT" 2>/dev/null || echo "$SHOT")
echo "=== CinemaOS Shot Import: shot_${SHOT_PADDED} ==="
echo "Source: $SOURCE"

# ── Source file check ─────────────────────────────────────────────────────────
if [[ ! -f "$SOURCE" ]]; then
  echo "[FAIL] Source file not found: $SOURCE"
  exit 1
fi
if [[ ! -s "$SOURCE" ]]; then
  echo "[FAIL] Source file is empty: $SOURCE"
  exit 1
fi
SIZE=$(stat -f%z "$SOURCE" 2>/dev/null || stat -c%s "$SOURCE" 2>/dev/null)
echo "[OK] Source exists: ${SIZE} bytes"

# ── ffprobe acceptance gate ───────────────────────────────────────────────────
echo ""
echo "── ffprobe ──────────────────────────────────────────────────────────────────"
PROBE=$(ffprobe -v error \
  -show_entries format=duration,size:stream=codec_name,width,height \
  -of default=noprint_wrappers=1 "$SOURCE" 2>/dev/null || echo "PROBE_FAILED")

if [[ "$PROBE" == "PROBE_FAILED" ]]; then
  echo "[FAIL] ffprobe could not read: $SOURCE"
  exit 1
fi

CODEC=$(echo "$PROBE" | grep "^codec_name=" | head -1 | cut -d= -f2)
WIDTH=$(echo "$PROBE" | grep "^width=" | head -1 | cut -d= -f2)
HEIGHT=$(echo "$PROBE" | grep "^height=" | head -1 | cut -d= -f2)
DURATION=$(echo "$PROBE" | grep "^duration=" | head -1 | cut -d= -f2)
FSIZE=$(echo "$PROBE" | grep "^size=" | head -1 | cut -d= -f2)

echo "  codec:    ${CODEC}"
echo "  size:     ${WIDTH}x${HEIGHT}"
echo "  duration: ${DURATION}s"
echo "  filesize: ${FSIZE} bytes"

DURATION_INT=$(echo "$DURATION" | cut -d. -f1)

FAIL=0
[[ "$CODEC" != "h264" ]] && echo "[FAIL] codec must be h264, got: $CODEC" && FAIL=1
[[ "${WIDTH:-0}" -lt 400 ]] && echo "[FAIL] width ${WIDTH} < 400" && FAIL=1
[[ "${DURATION_INT:-0}" -lt 2 ]] && echo "[FAIL] duration ${DURATION}s < 2s minimum" && FAIL=1
[[ "${DURATION_INT:-0}" -gt 15 ]] && echo "[FAIL] duration ${DURATION}s > 15s maximum" && FAIL=1

if [[ "$FAIL" == "1" ]]; then
  echo ""
  echo "[REJECTED] Shot does not meet acceptance criteria"
  mkdir -p "$REJECTED_DIR"
  REJECT_NAME="shot_${SHOT_PADDED}_rejected_$(date '+%Y%m%d_%H%M%S').mp4"
  cp "$SOURCE" "$REJECTED_DIR/$REJECT_NAME"
  echo "  Quarantined: $REJECTED_DIR/$REJECT_NAME"
  exit 1
fi
echo "[OK] ffprobe passed: h264, ${WIDTH}x${HEIGHT}, ${DURATION}s"

# ── SHA check against fallback ────────────────────────────────────────────────
echo ""
echo "── SHA check ────────────────────────────────────────────────────────────────"
SRC_SHA=$(shasum -a 256 "$SOURCE" | cut -d' ' -f1)
echo "  source SHA256: $SRC_SHA"

if [[ -f "$FALLBACK" ]]; then
  FALLBACK_SHA=$(shasum -a 256 "$FALLBACK" | cut -d' ' -f1)
  echo "  fallback SHA256: $FALLBACK_SHA"
  if [[ "$SRC_SHA" == "$FALLBACK_SHA" ]]; then
    echo "[FAIL] Source SHA matches fallback_cut.mp4 — this is a fake clip"
    exit 1
  fi
  echo "[OK] SHA does not match fallback"
else
  echo "  [SKIP] No fallback file found — SHA check skipped"
fi

# ── Destination check — do not overwrite valid shots ─────────────────────────
echo ""
echo "── Destination check ────────────────────────────────────────────────────────"
DEST_GEN="$LOCAL_GEN/shot_${SHOT_PADDED}.mp4"
DEST_IMP="$MANUAL_IMPORTS/shot_${SHOT_PADDED}.mp4"

for DEST in "$DEST_GEN" "$DEST_IMP"; do
  if [[ -f "$DEST" ]]; then
    EXISTING_SHA=$(shasum -a 256 "$DEST" | cut -d' ' -f1)
    if [[ "$EXISTING_SHA" == "$SRC_SHA" ]]; then
      echo "  [SKIP] Already imported (same SHA): $DEST"
    else
      BACKUP="${DEST%.mp4}_backup_$(date '+%Y%m%d_%H%M%S').mp4"
      cp "$DEST" "$BACKUP"
      echo "  [BACKUP] Previous file backed up: $BACKUP"
    fi
  fi
done

# ── Copy ──────────────────────────────────────────────────────────────────────
echo ""
echo "── Copying ──────────────────────────────────────────────────────────────────"
mkdir -p "$LOCAL_GEN" "$MANUAL_IMPORTS"
cp "$SOURCE" "$DEST_GEN"
cp "$SOURCE" "$DEST_IMP"
echo "[OK] Copied to: $DEST_GEN"
echo "[OK] Copied to: $DEST_IMP"

# ── Final summary ─────────────────────────────────────────────────────────────
echo ""
echo "── Summary ──────────────────────────────────────────────────────────────────"
echo "STATUS: SHOT_IMPORTED"
echo "  shot_${SHOT_PADDED}.mp4 → local_generated + manual_imports"
echo "  codec=${CODEC}, ${WIDTH}x${HEIGHT}, ${DURATION}s, SHA=${SRC_SHA:0:16}..."
echo ""
echo "Next: run readiness check"
echo "  npm run free-movie:check-readiness"
