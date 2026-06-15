import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "path";

// Tauri expects a fixed dev port and no clean-on-exit of the dist dir.
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  server: { host: "127.0.0.1", port: 1420, strictPort: true },
  envPrefix: ["VITE_", "TAURI_"],
  build: { target: "es2021", outDir: "dist", sourcemap: true },
  resolve: {
    alias: {
      "@": resolve(__dirname, "src"),
      "@store": resolve(__dirname, "src/store"),
      "@commands": resolve(__dirname, "src/commands"),
      "@lib": resolve(__dirname, "src/lib"),
      "@components": resolve(__dirname, "src/components"),
    },
  },
});
