// main.tsx — React entry. Wires the invoke transport (real Tauri in native
// builds, a mock in the browser prototype) before mounting App.

import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { configureInvoke } from "@commands/index";
import "./styles/styles.css";
import "./styles/components.css";
import "./styles/modules.css";

async function bootstrap() {
  if ("__TAURI_INTERNALS__" in window) {
    // Native: route through Tauri's IPC.
    const { invoke } = await import("@tauri-apps/api/core");
    configureInvoke((cmd, args) => invoke(cmd, args));
  } else {
    // Browser prototype: route through the in-memory mock backend, which seeds
    // Last Fare and mimics the Rust command contracts. (See mockBackend.ts.)
    const { mockInvoke } = await import("./store/mockBackend");
    configureInvoke(mockInvoke);
  }

  // Signal that invoke transport is wired up. Tests wait on this via
  // page.waitForFunction(() => window.__cinemaInvokeReady) to eliminate the
  // bootstrap()-async / page.evaluate() race condition.
  (globalThis as unknown as Record<string, unknown>).__cinemaInvokeReady = true;

  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

bootstrap();
