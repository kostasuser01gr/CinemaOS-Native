import { useState } from "react";
import api from "@commands/index";
import type { ErrorPayload, ResolvedCommand } from "@commands/types";
import { useStore } from "@store/index";

interface Message {
  id: number;
  role: "user" | "assistant";
  text: string;
}

export function CommandChat() {
  const { project, hydrate, setActive } = useStore();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    { id: 1, role: "assistant", text: "Last Fare loaded from SQLite. Use a slash command to run the native production loop." },
  ]);
  const [pending, setPending] = useState<ResolvedCommand | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!project || !input.trim() || busy) return;
    const text = input.trim();
    setInput("");
    setMessages((items) => [...items, { id: Date.now(), role: "user", text }]);
    setBusy(true);
    try {
      const command = await api.chat.resolve(project.id, text);
      setPending(command);
      if (!command.expensive) await execute(command, true);
    } catch (error) {
      addError(error);
    } finally {
      setBusy(false);
    }
  }

  async function execute(command: ResolvedCommand, confirm: boolean) {
    if (!project) return;
    setBusy(true);
    try {
      const result = await api.chat.execute(project.id, command.action, command.args, confirm);
      const suffix = result.fallback ? " Manual import remains available." : "";
      setMessages((items) => [...items, { id: Date.now(), role: "assistant", text: `${result.message}${suffix}` }]);
      setPending(null);
      setActive(command.target_module as Parameters<typeof setActive>[0]);
      await hydrate(project.id);
      if (command.action === "render.start") {
        globalThis.setTimeout(() => hydrate(project.id), 2600);
      }
    } catch (error) {
      addError(error);
    } finally {
      setBusy(false);
    }
  }

  function addError(error: unknown) {
    const payload = error as Partial<ErrorPayload>;
    const suffix = payload.fallback ? " Manual import remains available." : "";
    setMessages((items) => [...items, {
      id: Date.now(),
      role: "assistant",
      text: `${payload.message ?? String(error)}${suffix}`,
    }]);
  }

  return (
    <div className="chatdock">
      <div className="chat-head">
        <div className="chat-av">C</div>
        <div><b>Command Chat</b><div className="dim">Native actions · project aware</div></div>
        <span className="spacer" />
        <span className="tag ac"><i className="dot" />SQLite</span>
      </div>
      <div className="chat-scroll scroll">
        {messages.map((message) => (
          <div className={`chat-row ${message.role === "user" ? "user" : "assist"}`} key={message.id}>
            <div className={`bubble ${message.role === "user" ? "ub" : "ab"}`}>{message.text}</div>
          </div>
        ))}
        {pending && (
          <div className="cmdcard" data-testid="command-confirmation">
            <div className="row"><b className="mono hl">{pending.slash}</b><span className="tag warn">confirmation</span></div>
            <p>{pending.output}</p>
            <div className="cmdcard-meta">
              <div><span className="lab2">Inputs</span>{pending.inputs}</div>
              <div><span className="lab2">Expected output</span>{pending.target_module}</div>
              <div><span className="lab2">Quota estimate</span>{pending.credits_estimate || "local job"}</div>
            </div>
            <div className="cmdcard-act">
              <button className="btn ghost" onClick={() => setPending(null)}>Cancel</button>
              <button className="btn pri" data-testid="confirm-command" disabled={busy} onClick={() => execute(pending, true)}>Confirm & run</button>
            </div>
          </div>
        )}
      </div>
      <div className="chat-input-wrap">
        <div className="chat-box">
          <textarea
            className="chat-ta"
            data-testid="command-input"
            rows={1}
            value={input}
            placeholder="Try /render-final or /run-qa"
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <button className="btn sm pri" data-testid="run-command" disabled={!input.trim() || busy} onClick={submit}>Run</button>
        </div>
        <div className="row wrap">
          {["/build-timeline", "/render-draft", "/render-final", "/run-qa"].map((command) => (
            <button className="chip sm" key={command} onClick={() => setInput(command)}>{command}</button>
          ))}
        </div>
      </div>
    </div>
  );
}
