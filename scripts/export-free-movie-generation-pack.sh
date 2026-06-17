#!/usr/bin/env bash
# Export free manual video generation pack for "Last Fare — Episode 1"
# Usage: bash scripts/export-free-movie-generation-pack.sh --confirm
set -euo pipefail

if [[ "${1:-}" != "--confirm" ]]; then
  echo "Usage: $0 --confirm"
  echo "Exports all 12 shot prompts and generation instructions."
  exit 1
fi

PACK_DIR="/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/free_generation_pack"
mkdir -p "$PACK_DIR"
mkdir -p "/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports"

echo "=== CinemaOS Free Generation Pack Export ==="
echo "Output: $PACK_DIR"

# ── generation_instructions.md ──────────────────────────────────────────────
cat > "$PACK_DIR/generation_instructions.md" << 'EOF'
# Last Fare — Episode 1: Free Generation Instructions

## How to Generate Your 12 Clips Manually

### Step 1 — Pick a Free AI Video Generator

Recommended free-tier tools (as of 2026):
- **Google Flow / AI Studio** → aistudio.google.com/generate/video (free quota if available)
- **Runway Gen-3 Alpha** → runwayml.com (125 free credits on signup)
- **Kling AI** → klingai.com (free daily credits)
- **Hailuo / MiniMax** → hailuoai.com (free daily credits)
- **Pika** → pika.art (free credits on signup)

### Step 2 — For Each Shot

1. Open `shot_XX_prompt.txt` in this folder.
2. Copy the **VISUAL PROMPT** into the generator's text box.
3. Set aspect ratio to **9:16 (vertical)**.
4. Set duration to the **DURATION TARGET** in the file (4–9 seconds).
5. Generate the clip.
6. Download the MP4.
7. Rename it exactly as shown: `shot_01.mp4`, `shot_02.mp4`, etc.

### Step 3 — Place Files

Put all renamed MP4s here:
```
/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports/
```

Files must be named exactly:
```
shot_01.mp4
shot_02.mp4
shot_03.mp4
shot_04.mp4
shot_05.mp4
shot_06.mp4
shot_07.mp4
shot_08.mp4
shot_09.mp4
shot_10.mp4
shot_11.mp4
shot_12.mp4
```

### Step 4 — Import and Verify

```bash
cd /Volumes/CORSAIR/Workspace/Projects/CinemaOS/cinemaos-native/project/cinemaos-native
npm run free-movie:import-clips
```

### Step 5 — Render Final Film

```bash
npm run free-movie:render-final
```

### Step 6 — Prepare YouTube Upload

```bash
npm run free-movie:youtube-pack
```

---

## Technical Requirements Per Clip

- Aspect ratio: **9:16 vertical** (NOT 16:9 landscape)
- Resolution: 1080×1920 preferred; 720×1280 minimum
- Format: MP4 (H.264)
- Duration: As specified in each shot prompt (4–9 seconds)
- No text, logos, or watermarks burned into the generated footage
- No subtitles embedded in the video
- The CinemaOS pipeline adds watermark and captions during final render

---

## Continuity Notes

Keep these consistent across ALL shots:
- **Mara**: Late-30s woman, practical, dark clothing, in the driver seat
- **Dorne**: Late-40s man, calm, imposing, shadowed face
- **Car**: Black rideshare sedan, worn interior, dashboard glow
- **Lighting**: Cold cyan/amber neon, underexposed, practical lights only
- **Mood**: Tense, minimal, neo-noir thriller

---

## If You Cannot Generate Video

Run the fallback cut script — it creates a cinematic still-image/motion version:
```bash
npm run free-movie:fallback-cut
```
EOF

echo "  [OK] generation_instructions.md"

# ── youtube_delivery_requirements.md ────────────────────────────────────────
cat > "$PACK_DIR/youtube_delivery_requirements.md" << 'EOF'
# YouTube Delivery Requirements — Last Fare Episode 1

## Video Specs

| Spec | Requirement |
|------|-------------|
| Format | MP4 H.264 |
| Resolution | 1080×1920 (9:16 vertical) |
| Frame rate | 24 or 30 fps |
| Bitrate | 8+ Mbps recommended |
| Audio | AAC stereo or no audio |
| Watermark | CinemaOS • Last Fare (bottom-right) |
| Captions | Burned-in SRT (3 dialogue lines) |

## Filename

`Last_Fare_Episode_1_FINAL.mp4`

## YouTube Title

`Last Fare — Episode 1 | AI Short Film`

## Upload Steps (Manual)

1. Go to studio.youtube.com
2. Click Upload → Select `Last_Fare_Episode_1_FINAL.mp4`
3. Copy title, description, and tags from `upload_title.txt`, `upload_description.txt`, `upload_tags.txt`
4. Set visibility per Foxelli instructions
5. Copy the YouTube URL after publish
6. Submit URL to FoxelliGroup submission station

DO NOT use YouTube API. DO NOT auto-upload. Upload manually only.
EOF

echo "  [OK] youtube_delivery_requirements.md"

# ── all_prompts.md ───────────────────────────────────────────────────────────
cat > "$PACK_DIR/all_prompts.md" << 'ALLEOF'
# Last Fare — Episode 1: All 12 Generation Prompts

## Global Style Reference

- Aspect ratio: 9:16 vertical
- Color grade: cold neon underexposed, cyan/amber split
- Lighting: practicals only (streetlights, dashboard glow, sodium vapor)
- Camera: handheld, subtle sway — no steady cam
- Mood: tense, minimal dialogue, neo-noir thriller
- Characters: Mara (late-30s driver), Dorne (late-40s passenger)
- Vehicle: black rideshare sedan, worn interior

---

## Shot 01 — Mara's Decision (7s)
ECU of Mara's tired face in car at night. Phone screen glow. She sighs, taps Accept. Push-in. Rain on window. Underexposed cyan/amber.
**Negative:** bright, steady cam, warm tones, logos, subtitles

## Shot 02 — Dorne Enters (8s)
Medium shot from driver POV — rear door opens, Dorne (imposing, shadowed, late-40s) slides in, dark worn duffel bag on seat beside him. Cyan streetlamp. Handheld jostle.
**Negative:** clear face, bright interior, steady cam, daylight

## Shot 03 — Journey to the Pier (9s)
Low-angle POV through rain-streaked windshield. City neon fades to dark industrial warehouses under moonless sky. Gritty, underexposed, cyan/amber. Handheld.
**Negative:** clear sky, sunny, vibrant city, steady cam

## Shot 04 — Mara's Suspicion (6s)
OTS Mara driving. She glances into rearview mirror. Her eyes show unease. Blurry reflection: Dorne's shadow in backseat. Dashboard glow, amber streetlights. Underexposed.
**Negative:** clear Dorne, bright interior, steady cam

## Shot 05 — Dorne's Presence (7s)
Low-angle looking at backseat. Dorne mostly shadow. Duffel beside him, catching cold sliver of light. Cyan/amber contrast. Slight handheld wobble. Car still moving.
**Negative:** clear Dorne face, bright interior, steady cam

## Shot 06 — Pier 9 Arrival (9s)
Exterior low-angle tracking: black sedan pulls slowly to stop at dilapidated warehouse. Flickering sodium vapor lamp. Wet concrete reflections. Bleak, underexposed, cyan/amber.
**Negative:** bright daylight, clean architecture, steady cam, green foliage

## Shot 07 — The Departure (8s)
Static interior shot. Dorne opens rear door, steps out into harsh cyan exterior light, turns head slightly, speaks ("You work late often?"), exits frame. Duffel remains. Underexposed.
**Negative:** clear Dorne face, steady cam, soft lighting, duffel moving

## Shot 08 — The Unattended Duffel (6s)
Tight shot: dark worn duffel abandoned on backseat. Mara's gloved hand enters frame, hovers above bag without touching. Dim cold light. Cyan/amber. Uneasy handheld sway.
**Negative:** Mara's face, steady cam, bright interior, clean bag

## Shot 09 — Mara's Internal Battle (7s)
CU Mara's face alone in car. Eyes fixed on something OS (implied: duffel in mirror). Fear, curiosity, calculation. Faint dashboard glow + phone light. Deep shadows. Cyan/amber.
**Negative:** duffel visible, steady cam, bright interior, flat lighting

## Shot 10 — Zipper Focus (5s)
ECU heavy metal zipper of worn duffel bag. Mara's bare finger slowly approaches zipper pull, barely grazes it. Extremely dim, cold sliver of light on metal teeth. Tense handheld tremor.
**Negative:** wide shot, bright light, steady cam, clean zipper, quick movement

## Shot 11 — The Hesitant Reach (6s)
MCU — wider than shot 10. Mara's hand grasping zipper pull. Knuckles taut. Slow, deliberate movement laden with hesitation. Underexposed. Stark cyan/amber on hand and bag.
**Negative:** fast movement, bright interior, steady cam, full view of Mara

## Shot 12 — A Glimpse Inside (4s)
ECU. Mara's hand pulls zipper open — dark interior briefly glimpsed, glint of unknown material, mostly shadow. Minimal light, deep cyan/amber split. Slight handheld shake. Cuts abruptly.
**Negative:** clear view of contents, bright interior, steady cam, happy tones, full reveal
ALLEOF

echo "  [OK] all_prompts.md"

# ── import_file_naming_checklist.md ─────────────────────────────────────────
cat > "$PACK_DIR/import_file_naming_checklist.md" << 'EOF'
# File Naming Checklist — Manual Imports

Place all generated clips here:
/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports/

Required filenames (exact):
[ ] shot_01.mp4   — Mara's Decision        (7s)
[ ] shot_02.mp4   — Dorne Enters           (8s)
[ ] shot_03.mp4   — Journey to the Pier   (9s)
[ ] shot_04.mp4   — Mara's Suspicion       (6s)
[ ] shot_05.mp4   — Dorne's Presence       (7s)
[ ] shot_06.mp4   — Pier 9 Arrival         (9s)
[ ] shot_07.mp4   — The Departure         (8s)
[ ] shot_08.mp4   — Unattended Duffel      (6s)
[ ] shot_09.mp4   — Internal Battle        (7s)
[ ] shot_10.mp4   — Zipper Focus           (5s)
[ ] shot_11.mp4   — The Hesitant Reach    (6s)
[ ] shot_12.mp4   — A Glimpse Inside       (4s)

Then run:
  npm run free-movie:import-clips
EOF

echo "  [OK] import_file_naming_checklist.md"

# ── individual shot prompt files ─────────────────────────────────────────────

write_shot() {
  local num=$1 padded=$2 name=$3 scene=$4 dur=$5 positive=$6 negative=$7 continuity=$8
  local file="$PACK_DIR/shot_${padded}_prompt.txt"
  cat > "$file" << SHOTEOF
SHOT NUMBER: ${num} of 12
EXPORT FILENAME: shot_${padded}.mp4
SCENE: ${scene}
DURATION TARGET: ${dur} seconds
ASPECT RATIO: 9:16 vertical

VISUAL PROMPT:
${positive}

NEGATIVE PROMPT:
${negative}

CONTINUITY NOTES:
${continuity}

GENERATION CHECKLIST:
[ ] Aspect ratio set to 9:16 vertical
[ ] Duration set to ${dur} seconds (or closest available)
[ ] No text, logos, or watermarks in the generated video
[ ] No subtitles burned into footage
[ ] Downloaded as MP4
[ ] Renamed to: shot_${padded}.mp4
[ ] Placed in: /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports/
SHOTEOF
  echo "  [OK] shot_${padded}_prompt.txt"
}

write_shot 1 "01" "Mara's Decision" "Scene 1 — Night Pickup" 7 \
  "Extreme close-up on Mara, late-30s, practical rideshare driver, in her car at night. Her tired face illuminated by the harsh, cool glow of her phone screen displaying a new ride request. Her eyes are weary but determined. She sighs softly before her finger taps the Accept button. A subtle push-in camera movement emphasizes her decision. The background is a blurred cityscape of cold neon lights and rain streaks on the window, heavily underexposed with a dominant cyan/amber split. Handheld, practicals only from phone screen and dashboard." \
  "Overtly dramatic, high key lighting, clean lens, steady cam, warm tones, bright city lights, text overlay, subtitles, logos." \
  "Establishes Mara's weary state. First shot — set the tone. Her face should feel intimate and underlit."

write_shot 2 "02" "Dorne Enters" "Scene 2 — Passenger Arrives" 8 \
  "Medium shot from Mara's perspective, inside her car, looking towards the passenger-side rear door. The door opens to reveal Dorne, a calm, imposing figure, late-40s, entering the car. He carries a dark, worn duffel bag, which he places carefully on the seat next to him. His face is mostly obscured by shadow, illuminated briefly by the cold, cyan glow of a distant streetlamp outside. The camera slightly jostles as he enters, handheld, practicals only. The interior is underexposed with deep shadows and a strong cyan/amber split." \
  "Clear face of Dorne, bright interior, steady cam, natural daylight, soft focus on duffel, text, subtitles, logos." \
  "Dorne's silhouette and duffel are the key elements. His face must stay mostly shadowed. Car interior should match shot 01."

write_shot 3 "03" "Journey to the Pier" "Scene 3 — Warehouse Route" 9 \
  "A low-angle POV shot from inside Mara's car, looking through the rain-streaked windshield. The camera pans slowly from the fading, blurry amber and cyan neon lights of the city to the stark, desolate silhouette of industrial warehouses and docks under a dark, moonless sky. The only visible light sources are distant, flickering sodium vapor lamps and the occasional flash of a security light. The image is gritty, underexposed, and heavily graded with a cyan/amber split. Handheld, practicals only." \
  "Clear sky, sunny day, vibrant city, clear view through windshield, steady cam, clean shot, subtitles, logos." \
  "Rain-streaked windshield is the key visual anchor. Transition from city to industrial — darker and emptier as it progresses."

write_shot 4 "04" "Mara's Suspicion" "Scene 3 — Warehouse Route" 6 \
  "Over-the-shoulder shot of Mara driving, her reflection subtly visible in the dark windshield. She glances briefly into the rearview mirror. Her eyes show a flicker of unease. In the blurry reflection of the mirror, a shadowy figure of Dorne can be faintly discerned in the backseat. The only light source is the soft, cold glow from the dashboard and occasional fleeting amber streetlights outside. Underexposed, cyan/amber split, handheld." \
  "Clear view of Dorne, bright dashboard, steady cam, well-lit interior, naturalistic colors, subtitles, text." \
  "Follows shot 03. Mara's eyes and the rearview mirror reflection are the key elements. Dorne must be barely visible, shadowed."

write_shot 5 "05" "Dorne's Presence" "Scene 3 — Warehouse Route" 7 \
  "A low-angle medium shot from Mara's perspective, looking at the backseat. Dorne is mostly obscured by deep shadow, a calm, unreadable presence. The duffel bag, however, is clearly visible beside him, catching a faint, cold sliver of light from an exterior source. The car interior is dark, underexposed, with the cyan/amber split creating sharp contrasts. A slight handheld wobble suggests the car is still moving slowly. Practicals only from distant external lights." \
  "Clear view of Dorne's face, bright interior, steady cam, warm lighting, lack of duffel detail, subtitles." \
  "Duffel bag must be clearly visible. Dorne's face must stay shadowed. Car interior matches shots 01-04."

write_shot 6 "06" "Pier 9 Arrival" "Scene 5 — Loading Dock" 9 \
  "An exterior, low-angle tracking shot of a black rideshare sedan, older model, pulling slowly to a stop beside a dilapidated, imposing warehouse at a pier loading dock. The only illumination comes from a single, flickering sodium vapor lamp casting long, distorted shadows and a cold amber glow across the scene. The concrete ground is wet, reflecting the harsh light. The overall mood is bleak, underexposed, and dominated by a cyan/amber split. Handheld, practicals only." \
  "Bright daylight, clean architecture, steady cam, multiple light sources, green foliage, lack of industrial feel, subtitles." \
  "First exterior shot. Key: black sedan, dilapidated warehouse, wet concrete reflections, flickering sodium lamp. Desolate."

write_shot 7 "07" "The Departure" "Scene 5 — Loading Dock" 8 \
  "A static interior shot from Mara's perspective. A car rear door opens from inside — a shadowed male figure, Dorne, steps out, pausing for a moment in the harsh, cold cyan light emanating from outside the car. He turns his head slightly, his shadowed face just visible. The duffel bag remains on the back seat. The car interior is dark and underexposed, with the exterior light creating a stark cyan/amber split. Handheld. He steps completely out of frame." \
  "Clear view of Dorne's face, steady cam, soft lighting, duffel moving, warm colors, subtitles, logos." \
  "Duffel MUST remain on the seat after Dorne exits. His face stays mostly shadowed. Interior matches previous shots."

write_shot 8 "08" "The Unattended Duffel" "Scene 6 — Mara Decides" 6 \
  "A tight medium shot focusing on a dark, worn duffel bag left abandoned on a car back seat. A woman's gloved hand slowly enters the frame from the bottom, hovering cautiously just above the bag, not touching it. The texture of the worn fabric is visible in the dim, cold light filtering in from the car's window, heavily underexposed with a prominent cyan/amber split. A subtle, uneasy handheld sway. Practicals only from ambient external light." \
  "Person's face visible, steady cam, bright interior, clean bag, warm light, quick movement, subtitles." \
  "Duffel bag is the entire subject. Hand hovers — does NOT touch. Same worn dark duffel from shots 02, 05, 07."

write_shot 9 "09" "Mara's Internal Battle" "Scene 6 — Mara Decides" 7 \
  "A close-up on a woman's face in her car, alone at night. Late-30s, practical. Her eyes are fixed on something off-screen, a complex mix of fear, curiosity, and calculation on her face. She is unevenly lit by a cold, faint dashboard glow and subtle phone light, creating deep shadows and highlights in a cyan/amber split. The shot feels intimate and claustrophobic, handheld. Practicals only. She does not speak." \
  "Dialogue, subtitles, text, steady cam, bright interior, flat lighting, expressionless face, logos." \
  "Pure character shot. No duffel visible. Just her face and the weight of her decision. Matches car interior from previous shots."

write_shot 10 "10" "Zipper Focus" "Scene 6 — Mara Decides" 5 \
  "An extreme close-up on the heavy metal zipper of a worn dark duffel bag. The fabric around it is weathered and slightly grimy. An ungloved finger slowly approaches the zipper pull from below, barely grazing the metal. The lighting is extremely dim, focused on textures, with only a faint, cold sliver of light catching the metal teeth and the fingertip, enhancing the underexposed, cyan/amber split. A tense, almost imperceptible handheld tremor." \
  "Wide shot, bright light, steady cam, clean new zipper, quick movement, full hand visible, subtitles." \
  "Extreme isolation on the zipper. No other context visible. Matches worn dark duffel from shots 02, 05, 07, 08."

write_shot 11 "11" "The Hesitant Reach" "Scene 6 — Mara Decides" 6 \
  "A medium close-up, slightly wider than the previous shot, showing a woman's entire hand grasping the zipper pull of a worn dark duffel bag. Her knuckles are taut. The movement is slow, deliberate, laden with hesitation — she is pulling but barely, as if fighting herself. The entire frame is underexposed, with practical light from inside the car or a faint external source creating a stark cyan/amber split on her hand and the bag. The handheld camera subtly follows the movement." \
  "Fast movement, clear car interior, steady cam, bright lighting, lack of tension, full view of person, subtitles." \
  "Wider than shot 10, but still tight on hand and zipper. She is grasping now — more committed than shot 10. Same duffel."

write_shot 12 "12" "A Glimpse Inside (Cliffhanger)" "Scene 7 — Drive Away" 4 \
  "Extreme close-up. A hand pulls a duffel bag zipper open, revealing a very brief, underexposed glimpse into the dark interior of the bag. Only a fragment of what is inside is visible — perhaps a glint of an unknown material or the texture of something unsettling, mostly shrouded in shadow. The light source is minimal, casting a deep cyan/amber split on the opening, enhancing the mystery and dread. The handheld shot slightly shakes. The clip ends abruptly — cut to black." \
  "Clear view of bag contents, bright interior, steady cam, happy tones, full reveal, text, subtitles, logos." \
  "FINAL SHOT. Maximum mystery. The contents must NOT be clearly identifiable. Same worn dark duffel throughout. Cuts abruptly."

# ── fallback image prompts ───────────────────────────────────────────────────

write_fallback() {
  local num=$1 padded=$2 name=$3 prompt=$4
  cat > "$PACK_DIR/fallback_image_prompt_${padded}.txt" << FBEOF
FALLBACK IMAGE PROMPT — Shot ${num} of 12
USE IF: Video generation fails; this image will be used with FFmpeg zoompan motion effect
GENERATE USING: Any free AI image generator (Gemini, DALL-E 3 free, Ideogram, Flux Schnell, etc.)
EXPORT AS: frame_${padded}.png or frame_${padded}.jpg
PLACE IN: /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports/

IMAGE PROMPT:
${prompt}

STYLE NOTES:
- Vertical 9:16 composition (or closest to it)
- Cold underexposed neon — cyan and amber tones
- Cinematic, film grain, neo-noir aesthetic
- Dark, moody, practical lighting only
- NO text, NO watermarks, NO logos in the image
FBEOF
  echo "  [OK] fallback_image_prompt_${padded}.txt"
}

write_fallback 1 "01" "Mara's Decision" "Close-up of a tired woman's face in her 30s, lit by cold blue-white phone screen glow, night, inside a car, rain-streaked window behind her, neon reflections, underexposed, cyan-amber split, cinematic film still, neo-noir"
write_fallback 2 "02" "Dorne Enters" "Dark shadowed male figure entering a car at night, duffel bag visible, only silhouette lit by cold cyan streetlamp, car interior dark and underexposed, film noir still, 9:16 vertical composition"
write_fallback 3 "03" "Journey to Pier" "POV through rain-streaked car windshield at night, dark industrial warehouses and docks in the distance, amber and cyan neon reflections on wet road, underexposed, cinematic wide shot, neo-noir"
write_fallback 4 "04" "Mara's Suspicion" "Over-the-shoulder shot inside dark car, woman driver reflected in windshield, rearview mirror visible with shadowy male figure barely visible, cold dashboard glow, underexposed, neo-noir film still"
write_fallback 5 "05" "Dorne's Presence" "Dark worn duffel bag on car back seat, shadowed male figure barely visible beside it, only the bag catches a cold sliver of light, deeply underexposed interior, cyan/amber, cinematic still"
write_fallback 6 "06" "Pier 9 Arrival" "Black sedan parked at night next to dilapidated warehouse, single flickering sodium vapor streetlamp, wet concrete, long shadows, bleak industrial pier, deeply underexposed, neo-noir, exterior night"
write_fallback 7 "07" "The Departure" "View from inside car, rear door open, shadowed male figure partially stepping out into cold cyan exterior light, abandoned duffel bag on back seat, dark underexposed interior, neo-noir"
write_fallback 8 "08" "Unattended Duffel" "Close-up of worn dark duffel bag on car seat at night, a gloved hand hovering above it not touching, very dim cold light, deeply underexposed, cinematic film still, texture detail"
write_fallback 9 "09" "Internal Battle" "Extreme close-up of woman's face, late 30s, alone in dark car at night, complex emotional expression — fear and curiosity, cold faint dashboard light, deep shadows, neo-noir, underexposed"
write_fallback 10 "10" "Zipper Focus" "Extreme macro close-up of worn duffel bag zipper, metal teeth, a bare fingertip barely touching the zipper pull, extremely dim cold light, cyan/amber sliver, deep shadows, cinematic"
write_fallback 11 "11" "Hesitant Reach" "Close-up of a tense woman's hand gripping a duffel bag zipper pull, knuckles tight, underexposed, cold light from practical source, dark interior, neo-noir, cinematic"
write_fallback 12 "12" "Glimpse Inside" "Extreme close-up of duffel bag zipper being pulled open, dark mysterious interior barely glimpsed, only a glint of unknown material in shadow, cold cyan-amber light on the opening, neo-noir"

echo ""
echo "=== Export complete ==="
echo ""
echo "Pack location: $PACK_DIR"
echo ""
ls -1 "$PACK_DIR"
echo ""
echo "NEXT STEP:"
echo "  1. Open shot_XX_prompt.txt files in this folder"
echo "  2. Generate each clip using any free AI video tool (9:16 vertical)"
echo "  3. Download as MP4, rename to shot_01.mp4 ... shot_12.mp4"
echo "  4. Place in: /Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports/"
echo "  5. Run: npm run free-movie:import-clips"
