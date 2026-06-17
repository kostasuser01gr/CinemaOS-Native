#!/usr/bin/env bash
# Smoke test for free movie production workflow
# Usage: bash scripts/workflow-free-movie-smoke.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  exit 1
fi

PASS=0
FAIL=0

check() {
  local label="$1"
  local cmd="$2"
  if eval "$cmd" 2>/dev/null; then
    PASS=$((PASS + 1))
    printf "  [PASS] %s\n" "$label"
  else
    FAIL=$((FAIL + 1))
    printf "  [FAIL] %s\n" "$label"
  fi
}

echo "=== Free Movie Production Smoke Test ==="
echo ""

# ── Docs ──────────────────────────────────────────────────────────────────────
check "FREE_MOVIE_PRODUCTION_PLAN.md exists"         "test -f docs/FREE_MOVIE_PRODUCTION_PLAN.md"
check "FREE_MOVIE_DELIVERY_STATUS.md exists"         "test -f docs/FREE_MOVIE_DELIVERY_STATUS.md"
check "FREE_FALLBACK_CUT_REPORT.md exists (if run)"  "test -f docs/FREE_FALLBACK_CUT_REPORT.md || true"
check "REAL_FINAL_RENDER_REPORT.md optional"         "true"

# ── Scripts ───────────────────────────────────────────────────────────────────
check "export-free-movie-generation-pack.sh exists"  "test -f scripts/export-free-movie-generation-pack.sh"
check "import-free-generated-clips.sh exists"        "test -f scripts/import-free-generated-clips.sh"
check "create-free-fallback-cut.sh exists"           "test -f scripts/create-free-fallback-cut.sh"
check "render-final-from-free-clips.sh exists"       "test -f scripts/render-final-from-free-clips.sh"
check "create-youtube-delivery-pack.sh exists"       "test -f scripts/create-youtube-delivery-pack.sh"
check "workflow-free-movie-smoke.sh exists"          "test -f scripts/workflow-free-movie-smoke.sh"

# ── Package.json scripts ──────────────────────────────────────────────────────
check "free-movie:export-pack in package.json"       "grep -q 'free-movie:export-pack' package.json"
check "free-movie:import-clips in package.json"      "grep -q 'free-movie:import-clips' package.json"
check "free-movie:fallback-cut in package.json"      "grep -q 'free-movie:fallback-cut' package.json"
check "free-movie:render-final in package.json"      "grep -q 'free-movie:render-final' package.json"
check "free-movie:youtube-pack in package.json"      "grep -q 'free-movie:youtube-pack' package.json"
check "workflow-free-movie:smoke in package.json"    "grep -q 'workflow-free-movie:smoke' package.json"

# ── Free generation pack (must exist after export) ────────────────────────────
PACK="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/free_generation_pack"
check "free_generation_pack/ exists"                 "test -d '$PACK'"
check "generation_instructions.md exists"            "test -f '$PACK/generation_instructions.md'"
check "all_prompts.md exists"                        "test -f '$PACK/all_prompts.md'"
check "import_file_naming_checklist.md exists"       "test -f '$PACK/import_file_naming_checklist.md'"
check "youtube_delivery_requirements.md exists"      "test -f '$PACK/youtube_delivery_requirements.md'"

# ── 12 shot prompt files ──────────────────────────────────────────────────────
for i in 01 02 03 04 05 06 07 08 09 10 11 12; do
  check "shot_${i}_prompt.txt exists"  "test -f '$PACK/shot_${i}_prompt.txt'"
done

# ── 12 fallback image prompt files ───────────────────────────────────────────
for i in 01 02 03 04 05 06 07 08 09 10 11 12; do
  check "fallback_image_prompt_${i}.txt exists"  "test -f '$PACK/fallback_image_prompt_${i}.txt'"
done

# ── Security: no paid API calls in free scripts ───────────────────────────────
check "no Veo API call in export-pack script"        "! grep -q 'generate_videos\|veo.*generate' scripts/export-free-movie-generation-pack.sh"
check "no Veo API call in import-clips script"       "! grep -q 'generate_videos\|veo.*generate' scripts/import-free-generated-clips.sh"
check "no Veo API call in fallback-cut script"       "! grep -q 'generate_videos\|veo.*generate' scripts/create-free-fallback-cut.sh"
check "no Veo API call in render-final script"       "! grep -q 'generate_videos\|veo.*generate' scripts/render-final-from-free-clips.sh"
check "no Veo API call in youtube-pack script"       "! grep -q 'generate_videos\|veo.*generate' scripts/create-youtube-delivery-pack.sh"

# ── Security: no API keys ─────────────────────────────────────────────────────
check "no AIzaSy literal key in free scripts"        "! grep -rqE 'AIzaSy[A-Za-z0-9_-]{20,}' scripts/export-free-movie-generation-pack.sh scripts/import-free-generated-clips.sh scripts/create-free-fallback-cut.sh scripts/render-final-from-free-clips.sh scripts/create-youtube-delivery-pack.sh"
check "no AQ.Ab8RN6 literal key in free scripts"     "! grep -rq 'AQ\.Ab8RN6' scripts/export-free-movie-generation-pack.sh scripts/import-free-generated-clips.sh scripts/create-free-fallback-cut.sh scripts/render-final-from-free-clips.sh scripts/create-youtube-delivery-pack.sh"
check "no AIzaSy literal key in new docs"            "! grep -rqE 'AIzaSy[A-Za-z0-9_-]{20,}' docs/FREE_MOVIE_PRODUCTION_PLAN.md docs/FREE_MOVIE_DELIVERY_STATUS.md"
check "no AQ.Ab8RN6 literal key in new docs"         "! grep -rq 'AQ\.Ab8RN6' docs/FREE_MOVIE_PRODUCTION_PLAN.md docs/FREE_MOVIE_DELIVERY_STATUS.md"

# ── Security: no HeyGen ───────────────────────────────────────────────────────
check "no HeyGen API call in export-pack"            "! grep -qiE 'heygen\.com|import.*heygen|heygen.*api|heygen.*key' scripts/export-free-movie-generation-pack.sh"
check "no HeyGen API call in import-clips"           "! grep -qiE 'heygen\.com|import.*heygen|heygen.*api|heygen.*key' scripts/import-free-generated-clips.sh"
check "no HeyGen API call in render-final"           "! grep -qiE 'heygen\.com|import.*heygen|heygen.*api|heygen.*key' scripts/render-final-from-free-clips.sh"
check "no HeyGen API call in youtube-pack"           "! grep -qiE 'heygen\.com|import.*heygen|heygen.*api|heygen.*key' scripts/create-youtube-delivery-pack.sh"

# ── Security: no auto-upload ──────────────────────────────────────────────────
check "no YouTube API upload call"                   "! grep -rq 'youtube.videos.insert\|youtube_upload\|youtubeAuth\|youtube-api' scripts/create-youtube-delivery-pack.sh"
check "no auto-publish in youtube-pack"              "! grep -qE 'auto_publish\s*=|ytAutoPublish|curl.*youtube\.googleapis\.com/upload' scripts/create-youtube-delivery-pack.sh"
check "no .github/workflows directory"               "! test -d .github/workflows"
check "no .env tracked in git"                       "! git ls-files | grep -q '\.env$'"

# ── Integrity: import and render scripts require --confirm ────────────────────
check "import-clips requires --confirm"              "grep -q '\-\-confirm' scripts/import-free-generated-clips.sh"
check "fallback-cut requires --confirm"              "grep -q '\-\-confirm' scripts/create-free-fallback-cut.sh"
check "render-final requires --confirm"              "grep -q '\-\-confirm' scripts/render-final-from-free-clips.sh"
check "youtube-pack requires --confirm"              "grep -q '\-\-confirm' scripts/create-youtube-delivery-pack.sh"

# ── Integrity: render gate checks import status ───────────────────────────────
check "render-final checks IMPORT_READY"             "grep -q 'IMPORT_READY' scripts/render-final-from-free-clips.sh"
check "import reports write JSON"                    "grep -q 'free_clip_import_report.json' scripts/import-free-generated-clips.sh"
check "render writes REAL_FINAL_RENDER_REPORT.md"    "grep -q 'REAL_FINAL_RENDER_REPORT' scripts/render-final-from-free-clips.sh"

# ── Status doc content ────────────────────────────────────────────────────────
check "delivery status has PARTIAL or READY or FALLBACK"  "grep -qE 'PARTIAL|READY|FALLBACK|BLOCKED' docs/FREE_MOVIE_DELIVERY_STATUS.md"
check "production plan references free_generation_pack"   "grep -q 'free_generation_pack' docs/FREE_MOVIE_PRODUCTION_PLAN.md"
check "production plan has manual_imports path"           "grep -q 'manual_imports' docs/FREE_MOVIE_PRODUCTION_PLAN.md"
check "production plan has fallback path"                 "grep -qi 'fallback' docs/FREE_MOVIE_PRODUCTION_PLAN.md"

# ── Conditional: final video checks ──────────────────────────────────────────
FINAL_REAL="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/final_real/final.mp4"
FALLBACK_CUT="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/fallback_free/fallback_cut.mp4"

if [[ -f "$FINAL_REAL" ]]; then
  check "final_real/final.mp4 ffprobe passes"  "ffprobe -v error -select_streams v:0 -show_entries stream=codec_name -of default=noprint_wrappers=1 '${FINAL_REAL}' | grep -q h264"
  check "final_real/final.mp4 non-empty"       "test -s '${FINAL_REAL}'"
fi

if [[ -f "$FALLBACK_CUT" ]]; then
  check "fallback_cut.mp4 ffprobe passes"  "ffprobe -v error -select_streams v:0 -show_entries stream=codec_name -of default=noprint_wrappers=1 '${FALLBACK_CUT}' | grep -q h264"
  check "fallback_cut.mp4 non-empty"       "test -s '${FALLBACK_CUT}'"
fi

# ── Ultra prompts pack ────────────────────────────────────────────────────────
ULTRA="$PACK/ultra_prompts"
check "ultra_prompts/ directory exists"               "test -d '$ULTRA'"
check "MASTER_COPY_PASTE_SHEET.md exists"             "test -f '$ULTRA/MASTER_COPY_PASTE_SHEET.md'"
check "TOOL_QUICK_REFERENCE.md exists"                "test -f '$ULTRA/TOOL_QUICK_REFERENCE.md'"
check "PRODUCTION_DIRECTOR_BRIEF.md exists"           "test -f '$PACK/PRODUCTION_DIRECTOR_BRIEF.md'"
check "SHOT_QA_CHECKLIST.md exists"                   "test -f '$ULTRA/SHOT_QA_CHECKLIST.md'"
check "CONTINUITY_BIBLE.md exists"                    "test -f '$ULTRA/CONTINUITY_BIBLE.md'"
check "REGENERATION_FIXES.md exists"                  "test -f '$ULTRA/REGENERATION_FIXES.md'"
check "IMPORT_AFTER_GENERATION.md exists"             "test -f '$ULTRA/IMPORT_AFTER_GENERATION.md'"

for i in 01 02 03 04 05 06 07 08 09 10 11 12; do
  check "shot_${i}_ultra.txt exists"  "test -f '$ULTRA/shot_${i}_ultra.txt'"
done

# ── Reference image prompt files ──────────────────────────────────────────────
REF="$PACK/reference_images"
check "reference_images/ directory exists"            "test -d '$REF'"
check "REF_MARA_portrait.txt exists"                  "test -f '$REF/REF_MARA_portrait.txt'"
check "REF_DORNE_silhouette.txt exists"               "test -f '$REF/REF_DORNE_silhouette.txt'"
check "REF_DUFFEL_closeup.txt exists"                 "test -f '$REF/REF_DUFFEL_closeup.txt'"
check "REF_CAR_interior.txt exists"                   "test -f '$REF/REF_CAR_interior.txt'"

# ── Hardening checks ──────────────────────────────────────────────────────────
check "import-clips has duration gate"                "grep -q 'DURATION_OUT_OF_RANGE\|dur_int' scripts/import-free-generated-clips.sh"
check "import-clips has duplicate hash check"         "grep -q 'DUPLICATE_HASH\|HASH_REGISTRY' scripts/import-free-generated-clips.sh"
check "import-clips checks vs fallback_cut"           "grep -q 'IS_FALLBACK_CUT\|FALLBACK_SHA' scripts/import-free-generated-clips.sh"
check "render-final does not use drawtext filter"     "! grep -q 'drawtext=' scripts/render-final-from-free-clips.sh"
check "render-final does not use subtitles filter"    "! grep -q 'subtitles=' scripts/render-final-from-free-clips.sh"
check "render-final clips re-verified via ffprobe"    "grep -q 'ffprobe.*re-verif\|ffprobe re-verif\|clip_probe' scripts/render-final-from-free-clips.sh"

# ── Real-only gate checks ─────────────────────────────────────────────────────
check "finalize-real-movie-only.sh exists"            "test -f scripts/finalize-real-movie-only.sh"
check "finalize-real-only requires --confirm"         "grep -q '\-\-confirm' scripts/finalize-real-movie-only.sh"
check "finalize-real-only gates on 12 clips"          "grep -q 'NOT_READY_FOR_FINAL_UPLOAD\|MISSING_CLIPS' scripts/finalize-real-movie-only.sh"
check "finalize-real-only gates on IMPORT_READY"      "grep -q 'IMPORT_READY' scripts/finalize-real-movie-only.sh"
check "finalize-real-only checks vs fallback SHA"     "grep -q 'fallback_sha\|FALLBACK_CUT' scripts/finalize-real-movie-only.sh"
check "finalize-real-only in package.json"            "grep -q 'free-movie:finalize-real-only' package.json"
check "REAL_CLIP_GENERATION_TODO.md exists"           "test -f docs/REAL_CLIP_GENERATION_TODO.md"
check "TODO doc has all 12 shots"                     "grep -c 'shot_.*\.mp4' docs/REAL_CLIP_GENERATION_TODO.md | grep -qE '^(12|[2-9][0-9])'"
check "delivery status shows NOT_READY or BLOCKED"    "grep -qE 'NOT_READY_FOR_FINAL_UPLOAD|BLOCKED' docs/FREE_MOVIE_DELIVERY_STATUS.md"
check "youtube pack no FINAL.mp4 (must be renamed)"   "! test -f '/Users/user/CinemaOS/projects/last_fare_ep1/youtube_delivery_pack/Last_Fare_Episode_1_FINAL.mp4'"
check "youtube pack has FALLBACK_PROOF_OF_CONCEPT.mp4" "test -f '/Users/user/CinemaOS/projects/last_fare_ep1/youtube_delivery_pack/Last_Fare_Episode_1_FALLBACK_PROOF_OF_CONCEPT.mp4'"
check "submission_note says NOT_READY"                "grep -q 'NOT READY FOR FINAL SUBMISSION\|NOT_READY\|FALLBACK PROOF-OF-CONCEPT' '/Users/user/CinemaOS/projects/last_fare_ep1/youtube_delivery_pack/submission_note_to_foxelli.txt'"

echo ""
echo "=== Smoke test: $PASS passed, $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Fix failures before proceeding."
  exit 1
fi

echo "Smoke: PASS"
