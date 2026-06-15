// lib/db/index.ts — frontend DB helpers. In native builds the heavy queries
// live in Rust; this module offers convenience selectors over the loaded store
// snapshot plus direct read helpers via tauri-plugin-sql for ad-hoc views.
//
// PLANNED (native): use `@tauri-apps/plugin-sql` Database.load("sqlite:cinemaos.db")
// for read-only views (e.g. logs, quota ledger) that don't warrant a command.

import type { Shot, Asset, Scene } from "./types";

export const select = {
  approvedShots: (shots: Shot[]) => shots.filter((s) => !!s.clip_id),
  plannedForRoute: (shots: Shot[], route: string) =>
    shots.filter((s) => s.route === route && s.status === "planned"),
  clipsForShot: (assets: Asset[], shotId: string) => assets.filter((a) => a.shot_id === shotId),
  sceneShots: (shots: Shot[], sceneId: string) => shots.filter((s) => s.scene_id === sceneId),
  timelineDuration: (shots: Shot[]) =>
    shots.filter((s) => s.clip_id).reduce((a, s) => a + s.dur, 0),
};

export function scenesReady(scenes: Scene[]) {
  return scenes.every((s) => s.status === "ready");
}
