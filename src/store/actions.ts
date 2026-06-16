// store/actions.ts — high-level orchestration actions shared by chat + UI.
// Each action calls a typed command, then updates the store. Credit-spending
// actions accept `confirm` and surface ConfirmRequired/RouteUnavailable for the
// UI to render confirm sheets or manual-fallback prompts.

import api from "@commands/index";
import { useStore } from "./index";
import { isFallback } from "@lib/google/index";

function log(level: "ok" | "info" | "warn" | "err", source: string, msg: string) {
  const ts = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  useStore.getState().pushLog({ ts, level, source, msg });
}

export const actions = {
  async adaptScript(confirm = false) {
    const p = useStore.getState().project!;
    await api.project.adaptScript(p.id, confirm);
    log("ok", "chat", "Script adapted");
  },

  async queueVeo(confirm = false) {
    const p = useStore.getState().project!;
    try {
      const n = await api.gen.queueVeo(p.id, confirm);
      log("ok", "chat", `Queued ${n} Veo jobs`);
      await useStore.getState().refreshShots();
    } catch (e) {
      if (isFallback(e)) log("warn", "gen", "Veo unavailable — use manual import fallback");
      throw e; // UI catches ConfirmRequired to show the confirm sheet
    }
  },

  async approveShot(shotId: string, assetId: string) {
    await api.gen.assign(shotId, assetId);
    await useStore.getState().refreshShots();
    log("ok", "ui", "Shot approved → timeline");
  },

  async buildTimeline() {
    const p = useStore.getState().project!;
    await api.timeline.assemble(p.id);
    log("ok", "chat", "Timeline assembled");
  },

  async generateCaptions() {
    const p = useStore.getState().project!;
    await api.timeline.captionsGenerate(p.id);
    log("ok", "chat", "Captions generated");
  },

  async mixAudio() {
    const p = useStore.getState().project!;
    await api.timeline.audioMix(p.id);
    log("ok", "chat", "Audio mixed");
  },

  async renderFinal(confirm = false) {
    const p = useStore.getState().project!;
    const r = await api.render.start(p.id, "Final Submission", confirm);
    log("info", "chat", `Final render started (${r.job_id})`);
    await useStore.getState().loadRenderJobs();
    globalThis.setTimeout(async () => {
      await useStore.getState().loadRenderJobs();
      await useStore.getState().loadQA();
    }, 2600);
    return r;
  },

  async renderDraft(confirm = false) {
    const p = useStore.getState().project!;
    const r = await api.render.start(p.id, "Draft Preview", confirm);
    log("info", "chat", `Draft render started (${r.job_id})`);
    await useStore.getState().loadRenderJobs();
    globalThis.setTimeout(() => useStore.getState().loadRenderJobs(), 2600);
    return r;
  },

  async runQA() {
    const p = useStore.getState().project!;
    const qa = await api.render.qa(p.id);
    useStore.setState({ qa });
    log(qa.score >= 90 ? "ok" : "warn", "chat", `QA: ${qa.passed}/${qa.total} (${qa.score}%)`);
    return qa;
  },

};

export type Actions = typeof actions;
