// lib/files — frontend file helpers. Path/URL resolution for displaying local
// media in the WebView and the manual-import picker.

import { gen } from "@commands/index";

/** Convert a stored relative asset path into a WebView-loadable URL.
 *  PLANNED (native): use convertFileSrc() from @tauri-apps/api/core with the
 *  resolved absolute path (asset: protocol allow-listed in tauri.conf.json). */
export function assetUrl(projectId: string, relPath: string): string {
  // Browser prototype: relative to the served assets; native overrides this.
  return `cinemaos://media/${projectId}/${relPath}`;
}

/** Open the OS file picker (manual fallback) and import the chosen file.
 *  PLANNED (native): @tauri-apps/plugin-dialog open() -> gen.importAsset(). */
export async function pickAndImport(
  projectId: string,
  shotId: string | null,
  kind: "video" | "image" | "voice" | "music" | "sfx",
): Promise<string> {
  // PLANNED: const path = await open({ filters: [...] });
  const path = "/Users/you/Downloads/manual_export.mp4";
  return gen.importAsset(projectId, shotId, path, kind);
}

export function humanBytes(n?: number | null): string {
  if (!n) return "—";
  const u = ["B", "KB", "MB", "GB"];
  let i = 0, v = n;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return `${v.toFixed(v < 10 && i > 0 ? 1 : 0)} ${u[i]}`;
}
