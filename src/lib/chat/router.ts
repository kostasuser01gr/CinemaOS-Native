// lib/chat/router.ts — parse chat input → resolved command → execute. Slash
// commands resolve locally against the registry; natural language defers to the
// Rust resolver (Gemini function-calling). Both paths produce the SAME action
// id, so chat and UI buttons mutate identical state.

import { COMMANDS, findCommand, type CommandDef } from "./registry";
import { chat as chatCmd } from "@commands/index";
import type { ResolvedCommand, ExecResult } from "@commands/types";

export interface ParsedInput {
  def: CommandDef;
  arg: string;
}

/** Local fast-path: recognize a slash command without a round-trip. */
export function parseSlash(text: string): ParsedInput | null {
  const slash = text.trim().split(/\s+/)[0];
  const def = findCommand(slash);
  if (!def) return null;
  return { def, arg: text.trim().slice(slash.length).trim() };
}

/** Suggest commands for the autocomplete menu. */
export function suggest(query: string): CommandDef[] {
  if (!query.startsWith("/")) return [];
  const q = query.slice(1).toLowerCase();
  return COMMANDS.filter((c) => c.slash.slice(1).includes(q));
}

/** Resolve any input to a previewable command (defers NL to Rust/Gemini). */
export async function resolve(projectId: string, text: string): Promise<ResolvedCommand> {
  return chatCmd.resolve(projectId, text);
}

/** Execute a confirmed command via the shared dispatch path. */
export async function execute(
  projectId: string,
  cmd: ResolvedCommand,
  confirm: boolean,
): Promise<ExecResult> {
  return chatCmd.execute(projectId, cmd.action, cmd.args, confirm);
}
