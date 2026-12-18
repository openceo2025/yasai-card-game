import { localPlaytest } from "./lib/preview";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles/app.css";
import "./styles/features.css";
import "./styles/menu.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Skip offline caching when embedded (e.g. inside a claude.ai Artifact viewer).
if (!localPlaytest && import.meta.env.PROD && "serviceWorker" in navigator && window.self === window.top) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // Offline support is optional; the game works without it.
    });
  });
}
