# CinemaOS Local Video Brain
## Knowledge module for free local AI video generation

**Module:** `src/lib/localVideoBrain.ts`
**Types:** `src/lib/localVideoTypes.ts`
**Commands:** `src/lib/localVideoCommands.ts`
**UI:** `src/components/LocalFreeVideoLab.tsx`

---

## What the Brain Knows

### 1. Available Free Models

| Model | Size | Type | MPS | Use For |
|-------|------|------|-----|---------|
| LTX-Video | ~9GB | text-to-video | Yes | environment, car, exterior |
| SVD | ~10GB | image-to-video | Yes | macro close-ups, object-consistency |
| AnimateDiff | ~4GB | text-to-video | Yes | atmosphere fallback |
| Wan 2.1 1.3B | ~5GB | text-to-video | Risky | draft only, test first |
| Runway Gen-4 | 0 (web) | text+image-to-video | Yes | face shots, @Character |
| Kling AI | 0 (web) | text+image-to-video | Yes | interiors, environments |
| Pika | 0 (web) | text+image-to-video | Yes | extreme close-ups |

### 2. Shot-to-Model Routing

The brain routes each of the 12 shots to the best available free tool:
- **Mara face shots** (01, 05, 06, 10) → manual: Runway Gen-4 @Mara character
- **Car/environment** (02, 03, 04, 07, 08) → local: LTX-Video
- **Macro/object** (09, 11, 12) → local: SVD image-to-video

### 3. Continuity Rules (enforced per shot)

**Shot 08 — Duffel stays in car:**
- Dorne EXITS the vehicle
- Duffel bag REMAINS on back seat
- This is a critical story beat — generate until duffel stays behind

**Shot 09 — Gloved hover:**
- Mara's hand is GLOVED (wearing glove)
- Hand HOVERS above bag — does NOT make contact
- Complete contrast with Shot 11

**Shot 11 — Bare finger touch:**
- Mara's hand is BARE (no glove)
- Touches zipper — just the fingertip
- Zipper does NOT open

**Shot 12 — Dark contents:**
- Zipper opens
- CONTENTS NOT VISIBLE — pure shadow inside
- Darkness is intentional — cliffhanger is ambiguity
- Hard cut to black at end

**Dorne face — always shadowed:**
- Dorne's face must never be clearly lit
- Backlit or silhouetted in every shot (02, 03, 05, 08)

### 4. Quality Gate (no text, no logos, no watermarks)

The brain's `getNegativePrompt()` function returns a comprehensive negative prompt
that must be passed to every generation tool.

Critical no-goes:
- NO text / subtitles burned into video
- NO Kling watermark (use paid plan or regenerate)
- NO horizontal video (must be 9:16 vertical)
- NO bright daylight (2am night only)
- NO visible bag contents (especially shot 12)

### 5. Import/Render Status Rules

| Rule | Details |
|------|---------|
| fallback ≠ final | fallback_cut.mp4 SHA is stored; final must differ |
| 12 clips required | finalize script refuses < 12 clips |
| IMPORT_READY gate | import must return IMPORT_READY before render |
| ffprobe required | all clips verified before accepting |
| duration gate | 2–15 seconds only |
| duplicate SHA check | prevents re-using same clip twice |

---

## Brain API

All functions live in `src/lib/localVideoBrain.ts`:

```typescript
getShotPlan()                          // → ShotDefinition[] (all 12 shots)
getRecommendedModelForShot(shotId)     // → LocalVideoModel | undefined
getContinuityRulesForShot(shotId)      // → string[] (critical rules + continuity)
getNegativePrompt()                    // → string (global negative prompt)
getImportPath()                        // → string (manual_imports/ path)
getReadinessStatus(found, finalExists) // → LocalVideoStatus
explainCurrentBlocker(health)          // → string (human-readable blocker)
generateManualPromptForShot(shotId)    // → string (markdown brief)
generateLocalWorkflowHint(shotId)      // → string (npm command hint)
buildMovieReadiness(...)               // → MovieReadiness object
getPreferredLocalModel(type)           // → string (description)
```

---

## Slash Commands

The brain defines all `/local-video-*` and `/free-movie-*` commands in
`src/lib/localVideoCommands.ts`.

```
/local-video-health          → npm run local-video:health
/local-video-discover        → npm run local-video:discover
/local-video-start           → npm run local-video:start
/local-video-stop            → npm run local-video:stop
/local-video-test            → npm run local-video:test
/local-video-generate-shot   → npm run local-video:generate-shot
/local-video-generate-all    → npm run local-video:generate-all
/free-movie-check-readiness  → npm run free-movie:check-readiness
/free-movie-finalize-real-only → npm run free-movie:finalize-real-only
/free-movie-open-todo        → (info command, opens TODO doc)
/free-movie-open-prompt-pack → (info command, shows prompt folder)
```

---

## UI Integration

`src/components/LocalFreeVideoLab.tsx` provides the "Local Free Video Lab" panel:

- Shows ComfyUI server status (●)
- Shows MPS availability
- Shows model installation status
- Shows real clip count (X/12)
- Shows fallback vs final status
- Shows YouTube pack type
- Buttons for every npm script
- Per-shot generation buttons (shot_01 through shot_12)
- Collapsible shot plan table
- Collapsible slash commands list
- Activity log

**Integration point:** Add `<LocalFreeVideoLabModule />` to `CoreModules.tsx`
or `CapabilityCenter.tsx` using the same lazy-import pattern as other panels.
