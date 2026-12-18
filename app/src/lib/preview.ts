/** Standalone playtest: isolate saves, avoid hosted services and never register a service worker. */
export const localPlaytest = typeof document !== "undefined" && document.documentElement.dataset.localPlaytest === "true";
export const storagePrefix = localPlaytest ? "yasai-standalone-playtest" : "yasai-app";
