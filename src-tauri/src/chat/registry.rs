// chat::registry — the single source of truth mapping slash commands to action
// ids, groups, cost, and confirm-gating. The frontend mirrors this in
// src/lib/chat/registry.ts; this Rust copy is authoritative for native routing.

use super::Group;

pub struct CommandDef {
    pub slash: &'static str,
    pub action: &'static str,
    pub group: Group,
    pub expensive: bool,   // spends Google credits => confirm gate
    pub base_credits: u32, // per-unit estimate (×N at preview time)
    pub arg: Option<&'static str>,
    pub module: &'static str,
}

/// Full command surface, organized by group.
pub const COMMANDS: &[CommandDef] = &[
    // ---- Story ----
    cmd(
        "/create-project",
        "project.create",
        Group::Story,
        false,
        0,
        None,
        "library",
    ),
    cmd(
        "/adapt-script",
        "script.adapt",
        Group::Story,
        true,
        1,
        None,
        "script",
    ),
    cmd(
        "/create-character-bible",
        "characters.create_bible",
        Group::Story,
        true,
        1,
        None,
        "characters",
    ),
    cmd(
        "/create-location-bible",
        "locations.create_bible",
        Group::Story,
        true,
        1,
        None,
        "locations",
    ),
    cmd(
        "/plan-scenes",
        "scenes.plan",
        Group::Story,
        false,
        0,
        None,
        "scenes",
    ),
    // ---- Shot ----
    cmd(
        "/build-shotlist",
        "shots.generate",
        Group::Shot,
        false,
        0,
        None,
        "shots",
    ),
    cmd(
        "/approve-shot",
        "assets.approve",
        Group::Shot,
        false,
        0,
        Some("shot code"),
        "review",
    ),
    // ---- Prompt ----
    cmd(
        "/generate-prompts",
        "prompts.generate",
        Group::Prompt,
        true,
        2,
        None,
        "prompts",
    ),
    // ---- Generation ----
    cmd(
        "/queue-images",
        "images.generate",
        Group::Generation,
        true,
        2,
        None,
        "queue",
    ),
    cmd(
        "/queue-veo",
        "videos.generate",
        Group::Generation,
        true,
        18,
        None,
        "queue",
    ),
    cmd(
        "/regenerate-shot",
        "videos.generate",
        Group::Generation,
        true,
        18,
        Some("shot code"),
        "queue",
    ),
    cmd(
        "/run-queue",
        "gen.run",
        Group::Generation,
        true,
        0,
        None,
        "queue",
    ),
    cmd(
        "/import-clip",
        "assets.import",
        Group::Generation,
        false,
        0,
        Some("shot code"),
        "queue",
    ),
    // ---- Timeline ----
    cmd(
        "/build-timeline",
        "timeline.assemble",
        Group::Timeline,
        false,
        0,
        None,
        "timeline",
    ),
    cmd(
        "/split-clip",
        "timeline.split",
        Group::Timeline,
        false,
        0,
        Some("at seconds"),
        "timeline",
    ),
    // ---- Caption ----
    cmd(
        "/create-captions",
        "captions.generate",
        Group::Caption,
        false,
        0,
        None,
        "captions",
    ),
    cmd(
        "/export-srt",
        "captions.export",
        Group::Caption,
        false,
        0,
        None,
        "captions",
    ),
    // ---- Audio ----
    cmd(
        "/mix-audio",
        "audio.mix",
        Group::Audio,
        false,
        0,
        None,
        "audio",
    ),
    // ---- Render ----
    cmd(
        "/render-draft",
        "render.start",
        Group::Render,
        true,
        0,
        None,
        "render",
    ),
    cmd(
        "/render-final",
        "render.start",
        Group::Render,
        true,
        0,
        None,
        "render",
    ),
    cmd(
        "/add-watermark",
        "visual.applyLook",
        Group::Render,
        false,
        0,
        None,
        "visual",
    ),
    // ---- QA ----
    cmd("/run-qa", "qa.run", Group::Qa, false, 0, None, "qa"),
    cmd(
        "/run-qa-ai-review",
        "qa.ai_review",
        Group::Qa,
        true,
        1,
        None,
        "qa",
    ),
    // ---- Delivery ----
    cmd(
        "/upload-drive",
        "drive.upload",
        Group::Delivery,
        true,
        0,
        None,
        "submission",
    ),
    cmd(
        "/create-submission-pack",
        "submission.createPack",
        Group::Delivery,
        false,
        0,
        None,
        "submission",
    ),
    // ---- System ----
    cmd(
        "/test-api",
        "creds.test",
        Group::System,
        false,
        0,
        None,
        "integration",
    ),
    cmd(
        "/detect-routes",
        "routes.detect",
        Group::System,
        false,
        0,
        None,
        "integration",
    ),
    cmd(
        "/set-budget",
        "project.setBudget",
        Group::System,
        false,
        0,
        Some("credits"),
        "integration",
    ),
];

const fn cmd(
    slash: &'static str,
    action: &'static str,
    group: Group,
    expensive: bool,
    base_credits: u32,
    arg: Option<&'static str>,
    module: &'static str,
) -> CommandDef {
    CommandDef {
        slash,
        action,
        group,
        expensive,
        base_credits,
        arg,
        module,
    }
}

pub fn find(slash: &str) -> Option<&'static CommandDef> {
    COMMANDS.iter().find(|c| c.slash == slash)
}
