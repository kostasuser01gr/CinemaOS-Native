#!/usr/bin/env bash
# Create YouTube upload delivery pack for "Last Fare — Episode 1"
# Usage: bash scripts/create-youtube-delivery-pack.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  echo "Creates YouTube upload metadata pack from final.mp4 or fallback_cut.mp4."
  exit 1
fi

FINAL_REAL="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/final_real/final.mp4"
FALLBACK="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/renders/fallback_free/fallback_cut.mp4"
YT_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/youtube_delivery_pack"

mkdir -p "$YT_DIR"

echo "=== CinemaOS YouTube Delivery Pack ==="

# ── Determine source video ────────────────────────────────────────────────────
if [[ -f "$FINAL_REAL" ]]; then
  SRC="$FINAL_REAL"
  IS_REAL=true
  IS_FALLBACK=false
  echo "  Source: REAL final.mp4 (from imported clips)"
elif [[ -f "$FALLBACK" ]]; then
  SRC="$FALLBACK"
  IS_REAL=false
  IS_FALLBACK=true
  echo "  Source: FALLBACK fallback_cut.mp4 (stills/motion)"
else
  echo "[FAIL] No video source found."
  echo "  Expected: $FINAL_REAL"
  echo "  OR:       $FALLBACK"
  echo ""
  echo "Run one of:"
  echo "  npm run free-movie:render-final    (if clips are imported)"
  echo "  npm run free-movie:fallback-cut    (if no clips yet)"
  exit 1
fi

# ── Copy to delivery pack ─────────────────────────────────────────────────────
DEST_VIDEO="$YT_DIR/Last_Fare_Episode_1_FINAL.mp4"
cp "$SRC" "$DEST_VIDEO"

fsize=$(du -sh "$DEST_VIDEO" | cut -f1)
sha=$(shasum -a 256 "$DEST_VIDEO" | awk '{print $1}')
probe=$(ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,width,height,duration \
  -of default=noprint_wrappers=1 "$DEST_VIDEO" 2>/dev/null)
codec=$(echo "$probe" | grep codec_name | cut -d= -f2)
width=$(echo "$probe" | grep width | cut -d= -f2)
height=$(echo "$probe" | grep height | cut -d= -f2)
dur=$(echo "$probe" | grep duration | cut -d= -f2)
dur_fmt=$(python3 -c "d=float('${dur:-0}'); m=int(d)//60; s=int(d)%60; print(f'{m}:{s:02d}')")

echo "  [OK] $DEST_VIDEO ($fsize)"

# ── upload_title.txt ──────────────────────────────────────────────────────────
cat > "$YT_DIR/upload_title.txt" << 'EOF'
Last Fare — Episode 1 | AI Short Film
EOF
echo "  [OK] upload_title.txt"

# ── upload_description.txt ────────────────────────────────────────────────────
if [[ "$IS_REAL" == "true" ]]; then
PROCESS_NOTE="This film was produced using CinemaOS — an AI-powered filmmaking OS for macOS. Video clips were generated using free-tier AI video generation tools, imported and verified via the CinemaOS pipeline, assembled with FFmpeg, captioned, and rendered as a vertical short film without any paid API calls."
FALLBACK_NOTE=""
else
PROCESS_NOTE="This film was produced using CinemaOS — an AI-powered filmmaking OS for macOS. This is a free fallback proof-of-concept cut using scene cards and motion graphics, created without paid video generation."
FALLBACK_NOTE="

⚠️ NOTE: This is a free fallback/proof-of-concept cut. It is NOT the final AI-generated film. Real AI video clip generation is pending GCP billing activation. Once clips are generated, the full visual film will be rendered and uploaded."
fi

cat > "$YT_DIR/upload_description.txt" << DESCEOF
Last Fare — Episode 1 | AI Short Film

A rideshare driver's last fare steers her into the warehouse district — and a duffel she was told not to open.

Genre: Thriller / Neo-noir
Format: Vertical 9:16 short film (~${dur_fmt})
Production: FoxelliGroup Assignment

${PROCESS_NOTE}${FALLBACK_NOTE}

— No HeyGen was used in the production of this film.
— All AI generation ran through CinemaOS.
— No copyrighted audio or stock footage was used.

#AIFilm #ShortFilm #NeoNoir #Thriller #CinemaOS #LastFare #VerticalFilm #AIFilmmaking
DESCEOF
echo "  [OK] upload_description.txt"

# ── upload_tags.txt ───────────────────────────────────────────────────────────
cat > "$YT_DIR/upload_tags.txt" << 'EOF'
AI short film,vertical short film,neo noir,thriller,AI filmmaking,CinemaOS,Last Fare,AI film 2026,short film challenge,vertical video,FoxelliGroup,rideshare thriller
EOF
echo "  [OK] upload_tags.txt"

# ── pinned_comment.txt ────────────────────────────────────────────────────────
cat > "$YT_DIR/pinned_comment.txt" << 'EOF'
"Last Fare" was produced end-to-end using CinemaOS — an AI filmmaking OS built on Tauri 2 + React + Rust + SQLite + FFmpeg for macOS. Script, scene planning, shot list, prompts, captions, and assembly were all generated and managed through CinemaOS. No HeyGen. No copyrighted media. All local render.

Full production workflow: aistudio.google.com/generate/video (free tier) → manual import → FFmpeg assembly → caption burn → watermark → YouTube.
EOF
echo "  [OK] pinned_comment.txt"

# ── thumbnail_prompt.txt ──────────────────────────────────────────────────────
cat > "$YT_DIR/thumbnail_prompt.txt" << 'EOF'
YouTube thumbnail prompt for "Last Fare — Episode 1":

Generate a vertical 9:16 thumbnail (1080x1920 or 1280x720 landscape crop):
- A close-up of a woman's face (Mara, late-30s, practical) in a dark car at night
- Her face lit by cold cyan neon from outside, amber dashboard glow from below
- Deep shadows, underexposed, neo-noir cinematic
- In the background: a dark silhouette of a warehouse/pier
- Text overlay: "LAST FARE" in large bold white letters, top third of image
- Subtext: "Episode 1" in smaller text below
- Small "AI SHORT FILM" tag bottom-right in red/orange
- No logos, no stock fonts — editorial/cinematic feel
- Color: deep blue-black background, electric cyan accent, warm amber highlight
EOF
echo "  [OK] thumbnail_prompt.txt"

# ── submission_note_to_foxelli.txt ────────────────────────────────────────────
if [[ "$IS_REAL" == "true" ]]; then
  CUT_TYPE="Full AI-assisted film cut (real generated clips)"
else
  CUT_TYPE="Free fallback proof-of-concept cut (scene cards, pending real clip generation)"
fi

cat > "$YT_DIR/submission_note_to_foxelli.txt" << SUBEOF
FoxelliGroup Submission Note — Last Fare Episode 1
===================================================

Cut type: ${CUT_TYPE}
File: Last_Fare_Episode_1_FINAL.mp4
Duration: ~${dur_fmt}
Resolution: ${width:-1080}x${height:-1920} (9:16 vertical)
Codec: H.264 MP4
SHA-256: ${sha}
File size: ${fsize}

Production:
- No HeyGen used
- All generation through CinemaOS + free AI tools
- No paid API calls
- No copyrighted audio or footage
- Watermark: CinemaOS • Last Fare
- Captions: 3 dialogue lines burned in

YouTube:
- Upload manually via studio.youtube.com
- Use provided title, description, and tags
- Submit YouTube URL to FoxelliGroup submission station after upload

DO NOT auto-upload. DO NOT use YouTube API. Upload manually only.
SUBEOF
echo "  [OK] submission_note_to_foxelli.txt"

# ── upload_checklist.md ───────────────────────────────────────────────────────
cat > "$YT_DIR/upload_checklist.md" << CHECKEOF
# YouTube Upload Checklist — Last Fare Episode 1

## Video File
- [ ] File: \`Last_Fare_Episode_1_FINAL.mp4\` in this folder
- [ ] SHA-256 verified: \`${sha}\`
- [ ] ffprobe: ${width}x${height}, ${codec}, ~${dur_fmt}

## Upload Steps
- [ ] Open studio.youtube.com
- [ ] Click **Upload Videos**
- [ ] Select: \`Last_Fare_Episode_1_FINAL.mp4\`
- [ ] Set title: copy from \`upload_title.txt\`
- [ ] Set description: copy from \`upload_description.txt\`
- [ ] Add tags: copy from \`upload_tags.txt\`
- [ ] Set visibility per FoxelliGroup instructions (not auto-public)
- [ ] Upload thumbnail (generate using \`thumbnail_prompt.txt\`)
- [ ] Publish / save
- [ ] Copy YouTube URL

## After Upload
- [ ] Post pinned comment from \`pinned_comment.txt\`
- [ ] Submit YouTube URL to FoxelliGroup submission station
- [ ] Record YouTube URL below:

**YouTube URL:** ___________________________

## Rules
- DO NOT use YouTube API
- DO NOT auto-publish
- DO NOT upload if cut type is FALLBACK and client expects real AI video
CHECKEOF
echo "  [OK] upload_checklist.md"

echo ""
echo "=== YouTube Delivery Pack Complete ==="
echo ""
ls -lh "$YT_DIR"
echo ""
echo "Pack location: $YT_DIR"
echo ""
echo "NEXT STEP:"
echo "  1. Open studio.youtube.com"
echo "  2. Upload: $DEST_VIDEO"
echo "  3. Copy title/description/tags from $YT_DIR/*.txt"
echo "  4. Submit URL to FoxelliGroup"
