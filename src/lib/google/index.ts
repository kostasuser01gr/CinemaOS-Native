// lib/google — frontend wrappers around the Google command surface. UI never
// calls Google directly; these thin helpers add credit-confirm ergonomics and
// map RouteUnavailable errors into a manual-fallback affordance.

import { creds, gen } from "@commands/index";
import type { RouteInfo, Estimate, ErrorPayload } from "@commands/types";

export const ROUTE_LABELS: Record<string, string> = {
  gemini_text: "Gemini text",
  gemini_structured_json: "Gemini structured JSON",
  gemini_image: "Gemini image (manual fallback)",
  veo_video: "Veo video (manual fallback)",
};

export async function detectRoutes(): Promise<RouteInfo[]> {
  return creds.detectRoutes();
}

export async function testApiKey() {
  return creds.testGeminiKey();
}

export async function setApiKey(key: string) {
  return creds.saveGeminiKey(key);
}

/** True if a route is usable right now (available or limited). */
export function usable(info?: RouteInfo): boolean {
  return info?.status === "available" || info?.status === "limited";
}

/** Estimate a batch cost so the UI can render the confirm sheet. */
export async function estimateBatch(projectId: string, route: "veo" | "image"): Promise<Estimate> {
  return gen.estimate(projectId, route);
}

/** Detect whether a thrown command error should trigger manual-import fallback. */
export function isFallback(err: unknown): err is ErrorPayload {
  return !!err && typeof err === "object" && (err as ErrorPayload).fallback === true;
}

