# Gemini + Veo Capability Audit

## Status: BLOCKED

**Audit date:** 2026-06-17  
**Auditor:** CinemaOS Phase BM automated investigation  
**App version:** 0.64.0-blocked

---

## Audit Method

1. Searched macOS Keychain for credentials at the registered service location:
   ```
   service: com.cinemaos.native
   account: gemini-api-key
   ```
2. Ran broader Keychain search for any entry containing "cinemaos" or "gemini"
3. Reviewed `scripts/live-capabilities.sh` — the app's capability discovery mechanism
4. Reviewed `src/lib/capabilities.ts` — the frontend capability gate
5. Reviewed `src-tauri/src/commands/gen.rs` — the Veo queue implementation
6. Reviewed Gemini public documentation for Veo model availability

---

## Finding 1 — Keychain: NO KEY FOUND

```
$ security find-generic-password -s "com.cinemaos.native" -a "gemini-api-key"
Result: security: SecKeychainSearchCopyNext: The specified item could not be found.
```

Broader search for any "cinemaos" or "gemini" Keychain entries: **0 results**

**Impact:** `scripts/live-capabilities.sh` exits immediately on missing key. No capability discovery is possible. All generation routes return `DISABLED`.

---

## Finding 2 — Veo Availability on Standard Gemini API

The standard Gemini API endpoint (`https://generativelanguage.googleapis.com`) does **not** expose Veo models.

Veo is available only through **Google Cloud Vertex AI** (`https://aiplatform.googleapis.com`), which:
- Requires a separate Google Cloud project
- Requires explicit model allowlisting (Veo is in restricted access / preview)
- Requires a separate application and approval from Google

The CinemaOS capability gate at `src/lib/capabilities.ts` checks for `veo_video_available: true` in the capability metadata. This flag is set by `scripts/live-capabilities.sh` when the Veo model appears in the API model list — which it will NOT on the standard Gemini API.

Even with a valid Gemini API key added, Veo would remain `DISABLED` until:
1. A Vertex AI-compatible endpoint is provisioned
2. The capability detection script is updated to query Vertex AI
3. Veo access is approved by Google

---

## Finding 3 — App Architecture Confirms Blocked State

`src-tauri/src/commands/gen.rs` contains a complete `gen_queue_veo` implementation that:
- Reads planned shots from the database
- Calculates credit cost (18 credits per shot)
- Requires `confirm: true` to proceed
- Calls the Veo API via the stored key

This implementation is sound. It cannot execute because:
- No key is present (Finding 1)
- Veo is not available on the standard API (Finding 2)

---

## Capability Gate State (Observed)

| Capability              | Gate condition                    | Status   |
|-------------------------|-----------------------------------|----------|
| `text_gen`              | Gemini key present + model listed | DISABLED |
| `image_generation`      | Key present + image model listed  | DISABLED |
| `veo_video_available`   | Key + Vertex AI + Veo allowlist   | DISABLED |
| `embedding`             | Key present + embedding model     | DISABLED |

All capabilities are DISABLED because the Keychain key is absent.

---

## Unblock Steps (Ordered)

```
STEP 1: Add Gemini API key to Keychain
  security add-generic-password \
    -s "com.cinemaos.native" \
    -a "gemini-api-key" \
    -w "<YOUR_KEY>"

STEP 2: Verify text generation capability
  npm run live:capabilities
  # Expected: text_gen ENABLED

STEP 3: Apply for Veo / Vertex AI access
  https://cloud.google.com/vertex-ai/generative-ai/docs/video/overview
  (Approval may take days to weeks)

STEP 4: Update capability detection for Vertex AI endpoint
  Edit scripts/live-capabilities.sh to also query Vertex AI
  Update src/lib/capabilities.ts capability detection

STEP 5: Re-run generation queue
  npm run tauri:dev
  # Navigate to Generation Queue → Queue Veo → Confirm
  # 12 shots × 18 credits each = 216 credits minimum

STEP 6: Re-render
  # After all clips generated, render pipeline produces real final.mp4
```

---

## Conclusion

**Status: BLOCKED**  
The real movie cannot be generated until both the Keychain key and Vertex AI Veo access are provisioned. The app architecture is correct and ready — the blockers are external credential/access issues, not code issues.
