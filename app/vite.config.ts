import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const appRoot = fileURLToPath(new URL(".", import.meta.url));

// The production app lives in app/ and shares only the rule engine in src/game with the prototype.
export default defineConfig({
  root: appRoot,
  base: "./",
  plugins: [react()],
  resolve: {
    alias: {
      "@engine": fileURLToPath(new URL("../src/game", import.meta.url)),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  server: { host: true, port: 5180 },
  preview: { host: true, port: 5181 },
});
