// store/mockSeed.ts — the Last Fare demo as in-memory rows, mirroring
// migrations/0002_seed_last_fare.sql. Used by mockBackend (browser preview) so
// native + preview show identical data.

import type { Project, Scene, Shot, Asset, Caption, TimelineItem, Character, Location, SelfHealReport, AssetHealth, HealthCheck } from "@lib/db/types";
import type { QaReport } from "@commands/types";

export interface MockDb {
  project: Project;
  scenes: Scene[];
  shots: Shot[];
  assets: Asset[];
  captions: Caption[];
  tracks: { id: string; project_id: string; kind: string; ord: number; enabled: number }[];
  timeline_items: TimelineItem[];
  routes: { route: string; status: string; detail: string; model_id?: string }[];
  render_jobs: any[];
  qa: QaReport | null;
  logs: { ts: string; level: string; source: string; command: string | null; msg: string; project_id: string }[];
  delivery_link: string | null;
  agentRuns: any[];
  characters: Character[];
  locations: Location[];
  healReports: SelfHealReport[];
  assetHealthRows: AssetHealth[];
  healthChecks: HealthCheck[];
  qaAutofixReports: any[];
  securityAudits: any[];
  costAuditLogs: any[];
  deliveryPacks: any[];
  driveOAuthMeta: { connected: boolean; email: string | null; scopes: string[]; connected_at: string | null } | null;
}

export function seedDb(): MockDb {
  const project: Project = {
    id: "last_fare_ep1", title: "Last Fare", episode: "Episode 1",
    format: "9:16", res_w: 1080, res_h: 1920, fps: 24, target_min: 75, target_max: 90,
    phase: "Production", deadline: "2026-06-18",
    style: "Realistic cinematic thriller — rainy night.",
    logline: "A rideshare driver's last fare steers her into the warehouse district — and a duffel she was told not to open.",
    budget_credits: 1000, archived: 0, created_at: "2026-06-02", updated_at: "2026-06-11",
  };

  const scenes: Scene[] = [
    ["sc1", 1, "Cold Open — The Lot", 11, "Establish Mara, the rain, one ride left", "Hook", "ready"],
    ["sc2", 2, "The Pickup", 12, "Dorne enters, gives an odd address", "Inciting", "ready"],
    ["sc3", 3, "The Drive", 14, "Tense small talk, Mara reads him", "Rising", "ready"],
    ["sc4", 4, "Wrong Turn", 12, "Route diverts to the warehouse district", "Escalation", "planning"],
    ["sc5", 5, "The Warehouse", 13, "Arrival; he leaves the duffel", "Escalation", "planning"],
    ["sc6", 6, "The Choice", 12, "Mara opens the duffel", "Climax", "planning"],
    ["sc7", 7, "Cliffhanger", 9, "Headlights behind her; cut to black", "Cliffhanger", "planning"],
  ].map(([id, n, title, dur, purpose, beat, status]: any, i) => ({
    id, project_id: project.id, n, title, dur, purpose, beat, status, notes: null, ord: i,
  }));

  const S = (id: string, scene: string, code: string, idx: number, t: number, dur: number, route: string, status: string, clip: string | null, action: string, dialogue: string | null, rating = 0): Shot => ({
    id, scene_id: scene, project_id: project.id, code, idx, t, dur,
    characters: "[]", location: "loc_car", action, framing: "CU", camera: "static",
    lighting: "dashboard glow", dialogue, sound: "rain", route: route as any, status: status as any,
    clip_id: clip, rating, regen_count: 0, cost_credits: 0, notes: null,
  });

  const shots: Shot[] = [
    S("shot_1",  "sc1", "S1-01", 0,  0,  4, "veo",   "approved",  "clip_S1-01_A", "Wide: lone car under a single lamp, rain sheeting", null, 5),
    S("shot_2",  "sc1", "S1-02", 1,  4,  4, "veo",   "approved",  "clip_S1-02_A", "Mara waits; phone app glows '1 ride left'", null, 4),
    S("shot_3",  "sc1", "S1-03", 2,  8,  3, "veo",   "generated", null,            "Her eyes open; she taps Accept", "Mara: One more."),
    S("shot_4",  "sc2", "S2-01", 3,  11, 4, "veo",   "approved",  "clip_S2-01_A", "A tall figure crosses the lot, duffel in hand", null, 4),
    S("shot_5",  "sc2", "S2-02", 4,  15, 4, "veo",   "generated", null,            "Dorne slides into the back seat", "Dorne: Pier 9. The old loading row."),
    S("shot_6",  "sc2", "S2-03", 5,  19, 4, "veo",   "queued",    null,            "Mara glances in the mirror, types the address", "Mara: That's... past the depot."),
    S("shot_7",  "sc3", "S3-01", 6,  23, 4, "veo",   "approved",  "clip_S3-01_A", "Driving; streetlights rake both faces", "Dorne: You work late often?", 5),
    S("shot_8",  "sc3", "S3-02", 7,  27, 3, "image", "approved",  "clip_S3-02_A", "Dorne watches the city, gloved hands on the duffel", null, 5),
    S("shot_9",  "sc3", "S3-03", 8,  30, 4, "veo",   "planned",   null,            "Mara studies him in the mirror; jaw tightens", "Mara: Only when the app won't stop."),
    S("shot_10", "sc4", "S4-01", 9,  34, 4, "veo",   "planned",   null,            "GPS suggests a turn; Dorne corrects toward the docks", "Dorne (o.s.): Left, past the fence."),
    S("shot_11", "sc5", "S5-01", 10, 38, 4, "veo",   "planned",   null,            "Car stops; Dorne does not move", "Dorne: Wait here. Five minutes."),
    S("shot_12", "sc7", "S7-03", 11, 42, 2, "image", "planned",   null,            "Cut to black — title card: LAST FARE", null),
  ];

  // Assign character names to shots so the Character Bible inspector shows linked shots.
  const charMap: Record<string, string> = {
    shot_2: '["Mara"]', shot_3: '["Mara"]', shot_6: '["Mara"]',
    shot_9: '["Mara"]', shot_7: '["Mara","Dorne"]',
    shot_4: '["Dorne"]', shot_5: '["Dorne"]',
    shot_8: '["Dorne"]', shot_10: '["Dorne"]', shot_11: '["Dorne"]',
  };
  shots.forEach((sh) => { if (charMap[sh.id]) sh.characters = charMap[sh.id]; });

  const A = (id: string, shot: string | null, file: string, dur: number, rel: string, source: string): Asset => ({
    id, project_id: project.id, shot_id: shot, filename: file, type: "video", source,
    rel_path: rel, duration: dur, resolution: "1080x1920", fps: 24, status: "approved",
    rating: 0, version: 1, seed: null, bytes: 9000000, notes: null, created_at: "2026-06-10",
  });
  const assets: Asset[] = [
    A("clip_S1-01_A", "shot_1", "S1-01_v1.mp4", 4, "clips/S1-01_v1.mp4", "Veo route"),
    A("clip_S1-02_A", "shot_2", "S1-02_v2.mp4", 4, "clips/S1-02_v2.mp4", "Veo route"),
    A("clip_S2-01_A", "shot_4", "S2-01_v1.mp4", 4, "clips/S2-01_v1.mp4", "Veo route"),
    A("clip_S3-01_A", "shot_7", "S3-01_v1.mp4", 4, "clips/S3-01_v1.mp4", "Veo route"),
    A("clip_S3-02_A", "shot_8", "S3-02_v1.mp4", 3, "clips/S3-02_v1.mp4", "Imported (i2v)"),
  ];

  const captions: Caption[] = [
    { id: "cap_1", project_id: project.id, shot_id: "shot_3", text: "One more.", start: 8.4, end: 10.0, ord: 0 },
    { id: "cap_2", project_id: project.id, shot_id: "shot_5", text: "Pier 9. The old loading row.", start: 15.4, end: 18.2, ord: 1 },
    { id: "cap_3", project_id: project.id, shot_id: "shot_7", text: "You work late often?", start: 23.4, end: 26.2, ord: 2 },
  ];

  const tracks = [
    { id: "tk_video", project_id: project.id, kind: "video", ord: 0, enabled: 1 },
    { id: "tk_voice", project_id: project.id, kind: "voice", ord: 1, enabled: 1 },
    { id: "tk_music", project_id: project.id, kind: "music", ord: 2, enabled: 1 },
    { id: "tk_sfx", project_id: project.id, kind: "sfx", ord: 3, enabled: 1 },
    { id: "tk_caps", project_id: project.id, kind: "captions", ord: 4, enabled: 1 },
    { id: "tk_over", project_id: project.id, kind: "overlay", ord: 5, enabled: 1 },
  ];

  const TI = (id: string, track: string, ref: string | null, start: number, dur: number, ord: number, kind = "asset", payload: string | null = null, transition = "cut", trimOut: number | null = null): TimelineItem => ({
    id, track_id: track, project_id: project.id, ref_kind: kind as any, ref_id: ref,
    start, trim_in: 0, trim_out: trimOut ?? dur, dur, vol: 0, muted: 1, fade_in: 0, fade_out: 0,
    transition, duck: 0, ord, payload,
  });
  const timeline_items: TimelineItem[] = [
    TI("ti_1", "tk_video", "clip_S1-01_A", 0, 4, 0, "asset", null, "none"),
    TI("ti_2", "tk_video", "clip_S1-02_A", 4, 4, 1),
    TI("ti_3", "tk_video", "clip_S2-01_A", 8, 4, 2),
    TI("ti_4", "tk_video", "clip_S3-01_A", 12, 4, 3),
    TI("ti_5", "tk_video", "clip_S3-02_A", 16, 3, 4, "asset", null, "crossfade"),
    { ...TI("ti_mus", "tk_music", "mus_drone", 0, 19, 0), vol: -8, muted: 0, duck: 1, fade_in: 1.5, fade_out: 3 },
    { ...TI("ti_rain", "tk_sfx", "sfx_rain", 0, 19, 0), vol: -10, muted: 0, fade_in: 0.8, fade_out: 2 },
    TI("ti_wm", "tk_over", null, 0, 19, 0, "title", '{"type":"watermark","text":"CinemaOS • Last Fare","pos":"bottom-right","opacity":0.5}'),
  ];

  const routes = [
    { route: "gemini_text", status: "available", detail: "Mock Gemini text", model_id: "gemini-mock" },
    { route: "gemini_structured_json", status: "available", detail: "Mock strict JSON", model_id: "gemini-mock" },
    { route: "gemini_image", status: "manual_fallback", detail: "Manual import available" },
    { route: "veo_video", status: "manual_fallback", detail: "Manual import available" },
  ];

  const logs = [
    { ts: "10:21", level: "ok", source: "gen", command: "gen.run", msg: "S3-01 generation complete via Veo route", project_id: project.id },
    { ts: "10:44", level: "warn", source: "gen", command: null, msg: "Veo route reports limited availability — image-to-video preferred", project_id: project.id },
    { ts: "10:46", level: "ok", source: "system", command: "creds.test", msg: "Gemini key validated · 4 models detected", project_id: project.id },
  ];

  const characters: Character[] = [
    { id: "char_mara",  project_id: project.id, name: "Mara",  role: "Protagonist", wardrobe: "Rideshare jacket", arc: "Reluctant hero", approved: 1 },
    { id: "char_dorne", project_id: project.id, name: "Dorne", role: "Antagonist",  wardrobe: "Dark overcoat",    arc: "The passenger",  approved: 1 },
  ];

  const locations: Location[] = [
    { id: "loc_lot",       project_id: project.id, name: "Rideshare Lot",       lighting: "Single lamp, rain-slick asphalt",       weather: "Rainy night", props: "Car, phone app glowing",         ambience: "City hum",        rules: "Rain always present; lamp flickers once per scene", img_prompt: "Empty rideshare lot, single sodium lamp, wet asphalt reflecting light, cinematic night" },
    { id: "loc_car",       project_id: project.id, name: "Car Interior",        lighting: "Dashboard glow, passing streetlights",  weather: "N/A",         props: "Duffel bag, rear-view mirror",   ambience: "Rain on roof",    rules: "Rear-view mirror always visible; dashboard glow consistent",                               img_prompt: "Rideshare car interior, dashboard glow, rain-streaked windows, cinematic 4:5" },
    { id: "loc_warehouse", project_id: project.id, name: "Warehouse District",  lighting: "Sparse dock lights",                    weather: "Rainy",       props: "Loading row, chain-link fence",  ambience: "Distant foghorn", rules: "No people visible except principals; foghorn once per act",                                img_prompt: "Dark warehouse district, sparse sodium dock lights, chain-link fence, rain, film noir" },
  ];

  // Assign location IDs to shots so the Location Bible inspector shows linked shots.
  const locMap: Record<string, string> = {
    shot_1: "loc_lot", shot_2: "loc_lot", shot_3: "loc_lot", shot_4: "loc_lot",
    shot_5: "loc_car", shot_6: "loc_car", shot_7: "loc_car", shot_8: "loc_car", shot_9: "loc_car",
    shot_10: "loc_warehouse", shot_11: "loc_warehouse", shot_12: "loc_warehouse",
  };
  shots.forEach((sh) => { if (locMap[sh.id]) sh.location = locMap[sh.id]; });

  return { project, scenes, shots, assets, captions, tracks, timeline_items, routes, render_jobs: [], qa: null, logs, delivery_link: null, agentRuns: [], characters, locations, healReports: [], assetHealthRows: [], healthChecks: [], qaAutofixReports: [], securityAudits: [], costAuditLogs: [], deliveryPacks: [], driveOAuthMeta: null };
}
