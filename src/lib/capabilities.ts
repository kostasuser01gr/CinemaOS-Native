// lib/capabilities.ts — Capability gate for Gemini routes (Phase H).
//
// SECURITY invariants:
//   - Never reads or stores the Gemini API key.
//   - Unknown routes default to DISABLED.
//   - Image and Veo routes disabled unless explicitly present in capability metadata.
//   - Drive is independent — never gated on Gemini capabilities.

import type { GeminiCapabilitiesResult } from "@commands/types";

export type GeminiRoute =
  | "gemini_text"
  | "gemini_structured_json"
  | "gemini_image"
  | "veo_video"
  | "gemini_embedding";

export interface RouteGateResult {
  allowed: boolean;
  reason: string;
}

/**
 * Central capability gate. Returns whether a route is allowed and why.
 * Pass `null` for capabilities when no discovery has been run yet —
 * all routes except text/json default to disabled.
 */
export function canUseGeminiRoute(
  route: GeminiRoute,
  capabilities: GeminiCapabilitiesResult | null,
): RouteGateResult {
  if (!capabilities) {
    return { allowed: false, reason: "Capability discovery not yet run" };
  }

  switch (route) {
    case "gemini_text":
      return capabilities.text_generation
        ? { allowed: true, reason: "Text generation models available" }
        : { allowed: false, reason: "No generateContent model available" };

    case "gemini_structured_json":
      return capabilities.structured_json
        ? { allowed: true, reason: "Structured JSON via generateContent available" }
        : { allowed: false, reason: "No generateContent model for structured JSON" };

    case "gemini_image":
      return capabilities.image_generation_available
        ? { allowed: true, reason: "Image generation model available" }
        : { allowed: false, reason: "Image generation not available for this key — disabled" };

    case "veo_video":
      return capabilities.veo_video_available
        ? { allowed: true, reason: "Veo video model available" }
        : { allowed: false, reason: "Veo video not available for this key — disabled" };

    case "gemini_embedding":
      return capabilities.embedding_available
        ? { allowed: true, reason: "Embedding model available" }
        : { allowed: false, reason: "No embedding model available" };

    default: {
      // Unknown routes are disabled by default
      const _exhaustive: never = route;
      void _exhaustive;
      return { allowed: false, reason: "Unknown route — disabled by default" };
    }
  }
}
