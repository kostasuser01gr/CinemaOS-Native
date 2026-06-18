# Real Clip Generation TODO — Last Fare Episode 1

## Status: SHOT_GENERATION_IN_PROGRESS

**0 / 12 real clips verified.** Local generation active. shot_02 generating now (step 2/15).

### Local Generation (Wan 2.1 T2V 1.3B @ 480×848, 33 frames, 15 steps, ~100 min/shot)

- **shot_02**: SHOT_GENERATION_IN_PROGRESS (97 frames, step 2/15, ETA ~3.5h)
- **shot_03, 04, 07, 08, 09, 11, 12**: PENDING — generate after shot_02 completes
- After shot_02 done: retrieve via `npm run local-video:retrieve -- --prompt-id 6d304600-cefc-468d-91b5-15767021b730 --output-dir .../local_generated`
- Then import: `npm run local-video:import-shot -- --shot 02 --source cinemaos_shot_02_00001.mp4`

### Manual/Free-Tier (face-critical shots — Runway Gen-4 free or Kling free)

- **shot_01, 05, 06, 10**: REQUIRES MANUAL GENERATION (face visible shots)

**0 / 12 real clips exist.** All 12 must be generated before the final film can be rendered.

Place generated clips in:
`/Users/user/CinemaOS/projects/last_fare_ep1/real_delivery/assets/manual_imports/`

Reference prompts: `free_generation_pack/ultra_prompts/MASTER_COPY_PASTE_SHEET.md`
QA guide: `free_generation_pack/ultra_prompts/SHOT_QA_CHECKLIST.md`
Tool guide: `free_generation_pack/ultra_prompts/TOOL_QUICK_REFERENCE.md`

After all 12 are in manual_imports/, run:
```bash
bash scripts/finalize-real-movie-only.sh --confirm
```

---

## Shot List

### SHOT 01 — Mara's Decision
- **Filename:** `shot_01.mp4`
- **Duration:** 7 seconds
- **Recommended tool:** Runway Gen-4 (use @Mara character) or Kling
- **Prompt:** `free_generation_pack/ultra_prompts/shot_01_ultra.txt`
- **Scene:** Mara inside dark car, phone screen glow, accepts ride request
- **QA notes:** Face visible, cold blue-white phone glow, rain-streaked window, no text in frame, tired not scared expression
- **Status:** [ ] MISSING

---

### SHOT 02 — Dorne Approaches
- **Filename:** `shot_02.mp4`
- **Duration:** 7 seconds
- **Recommended tool:** Kling (best exterior night shots)
- **Prompt:** `free_generation_pack/ultra_prompts/shot_02_ultra.txt`
- **Scene:** POV through rain-streaked car window, male figure with duffel approaching
- **QA notes:** Figure NOT clearly visible, single cyan streetlamp, wet asphalt reflections, duffel bag visible at side
- **Status:** [ ] MISSING

---

### SHOT 03 — Dorne Enters
- **Filename:** `shot_03.mp4`
- **Duration:** 6 seconds
- **Recommended tool:** Kling
- **Prompt:** `free_generation_pack/ultra_prompts/shot_03_ultra.txt`
- **Scene:** Rear car door opens, Dorne enters back seat, places duffel beside him, door closes
- **QA notes:** Duffel placed on SEAT (not floor), face stays in shadow, door closes at end, duffel = dark navy/gunmetal zipper
- **Status:** [ ] MISSING

---

### SHOT 04 — Dashboard Route
- **Filename:** `shot_04.mp4`
- **Duration:** 8 seconds
- **Recommended tool:** Kling or Hailuo
- **Prompt:** `free_generation_pack/ultra_prompts/shot_04_ultra.txt`
- **Scene:** Dashboard POV, rain-streaked windshield, car moves through urban → industrial
- **QA notes:** No GPS text readable, Mara's hands on wheel, amber dashboard glow, city neon fading behind
- **Status:** [ ] MISSING

---

### SHOT 05 — Rearview Suspicion
- **Filename:** `shot_05.mp4`
- **Duration:** 7 seconds
- **Recommended tool:** Runway Gen-4 (use @Mara character) or Kling
- **Prompt:** `free_generation_pack/ultra_prompts/shot_05_ultra.txt`
- **Scene:** Extreme close-up of rearview mirror, Mara's eyes glance up, Dorne's silhouette behind
- **QA notes:** Eyes must MOVE (glance up, return), Dorne silhouette NOT clearly lit, duffel visible in background
- **Status:** [ ] MISSING

---

### SHOT 06 — Mara Reacts
- **Filename:** `shot_06.mp4`
- **Duration:** 6 seconds
- **Recommended tool:** Runway Gen-4 (use @Mara character) or Kling
- **Prompt:** `free_generation_pack/ultra_prompts/shot_06_ultra.txt`
- **Scene:** Profile/3/4 of Mara, neon reflections sweeping across face, jaw tightens
- **QA notes:** Passing neon (cyan then amber) must sweep face, no smile, no fear — controlled suspicion
- **Status:** [ ] MISSING

---

### SHOT 07 — Pier 9 Arrival
- **Filename:** `shot_07.mp4`
- **Duration:** 9 seconds
- **Recommended tool:** Kling or Luma Dream Machine
- **Prompt:** `free_generation_pack/ultra_prompts/shot_07_ultra.txt`
- **Scene:** EXTERIOR — black sedan arrives at industrial warehouse, single sodium lamp
- **QA notes:** EXTERIOR shot (not interior), no other people/vehicles, crumbling warehouse wall, wet concrete, car tail lights reflect
- **Status:** [ ] MISSING

---

### SHOT 08 — Dorne Exits
- **Filename:** `shot_08.mp4`
- **Duration:** 8 seconds
- **Recommended tool:** Kling
- **Prompt:** `free_generation_pack/ultra_prompts/shot_08_ultra.txt`
- **Scene:** Back door opens, Dorne exits into darkness, DUFFEL STAYS IN CAR, door closes
- **QA notes:** ⚠️ CRITICAL — duffel MUST remain on seat after Dorne exits. If duffel leaves with him → HARD REGENERATE
- **Status:** [ ] MISSING

---

### SHOT 09 — Duffel Alone
- **Filename:** `shot_09.mp4`
- **Duration:** 6 seconds
- **Recommended tool:** Kling or Pika
- **Prompt:** `free_generation_pack/ultra_prompts/shot_09_ultra.txt`
- **Scene:** Duffel alone on back seat, gloved hand enters frame and hovers (does NOT touch)
- **QA notes:** ⚠️ Hand is GLOVED. Hand HOVERS — does NOT make contact with bag. Zipper CLOSED.
- **Status:** [ ] MISSING

---

### SHOT 10 — Mara's Internal Battle
- **Filename:** `shot_10.mp4`
- **Duration:** 7 seconds
- **Recommended tool:** Runway Gen-4 (use @Mara character) or Kling
- **Prompt:** `free_generation_pack/ultra_prompts/shot_10_ultra.txt`
- **Scene:** Mara's face, parked car, eyes move: mirror → bag (off-camera) → forward
- **QA notes:** Car is PARKED, eyes must move (three-point look), only dashboard ambient light, no Dorne visible
- **Status:** [ ] MISSING

---

### SHOT 11 — Zipper Touch
- **Filename:** `shot_11.mp4`
- **Duration:** 6 seconds
- **Recommended tool:** Pika (best for extreme close-up object + hand detail) or Kling
- **Prompt:** `free_generation_pack/ultra_prompts/shot_11_ultra.txt`
- **Scene:** Extreme close-up of zipper, BARE finger (no glove) approaches, barely touches pull
- **QA notes:** ⚠️ BARE finger (glove was removed). Zipper stays CLOSED. Almost no movement except approach.
- **Status:** [ ] MISSING

---

### SHOT 12 — Cliffhanger Glimpse
- **Filename:** `shot_12.mp4`
- **Duration:** 4 seconds (maximum 5)
- **Recommended tool:** Pika or Kling
- **Prompt:** `free_generation_pack/ultra_prompts/shot_12_ultra.txt`
- **Scene:** Bare hand pulls zipper open, interior is PURE DARKNESS, hard cut to black
- **QA notes:** ⚠️ Contents MUST NOT be identifiable. Interior = absolute darkness. If any weapon/cash/object visible → HARD REGENERATE. Hard cut at end.
- **Status:** [ ] MISSING

---

## Summary Table

| Shot | Filename | Duration | Tool | Status |
|------|----------|----------|------|--------|
| 01 — Mara's Decision | shot_01.mp4 | 7s | Runway/Kling | MISSING |
| 02 — Dorne Approaches | shot_02.mp4 | 7s | Kling | MISSING |
| 03 — Dorne Enters | shot_03.mp4 | 6s | Kling | MISSING |
| 04 — Dashboard Route | shot_04.mp4 | 8s | Kling/Hailuo | MISSING |
| 05 — Rearview Suspicion | shot_05.mp4 | 7s | Runway/Kling | MISSING |
| 06 — Mara Reacts | shot_06.mp4 | 6s | Runway/Kling | MISSING |
| 07 — Pier 9 Arrival | shot_07.mp4 | 9s | Kling/Luma | MISSING |
| 08 — Dorne Exits | shot_08.mp4 | 8s | Kling | MISSING |
| 09 — Duffel Alone | shot_09.mp4 | 6s | Kling/Pika | MISSING |
| 10 — Mara's Internal Battle | shot_10.mp4 | 7s | Runway/Kling | MISSING |
| 11 — Zipper Touch | shot_11.mp4 | 6s | Pika/Kling | MISSING |
| 12 — Cliffhanger Glimpse | shot_12.mp4 | 4s | Pika/Kling | MISSING |

**Total missing: 12 / 12**

---

## After Generation: Finalize

```bash
# After all 12 clips are in manual_imports/:
bash scripts/finalize-real-movie-only.sh --confirm
```

This script:
1. Verifies all 12 clips exist in manual_imports/
2. Runs import verification (duration, hash, codec checks)
3. Gates on IMPORT_READY status
4. Renders final_real/final.mp4
5. Creates the real YouTube delivery pack (labeled as READY, not fallback)
6. Updates docs to READY status
