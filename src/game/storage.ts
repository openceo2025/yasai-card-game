import { GAME_SCHEMA_VERSION, LAST_MONTH, PLOT_COUNT, type GameState } from "./engine";

export const SAVE_STORAGE_KEY = `yasai-card-game.save.v${GAME_SCHEMA_VERSION}`;

export type SavedGame = {
  savedAt: string;
  state: GameState;
  log: string[];
};

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function loadSavedGame(storage: StorageLike, key: string = SAVE_STORAGE_KEY): SavedGame | undefined {
  try {
    const raw = storage.getItem(key);
    if (!raw) return undefined;
    const candidate = JSON.parse(raw) as Partial<SavedGame>;
    if (!isValidGameState(candidate.state)) {
      storage.removeItem(key);
      return undefined;
    }
    return {
      savedAt: typeof candidate.savedAt === "string" ? candidate.savedAt : "",
      state: candidate.state,
      log: Array.isArray(candidate.log) && candidate.log.every((item) => typeof item === "string") ? candidate.log.slice(0, 10) : [],
    };
  } catch {
    return undefined;
  }
}

export function saveGame(storage: StorageLike, state: GameState, log: readonly string[], key: string = SAVE_STORAGE_KEY): string | undefined {
  try {
    const savedAt = new Date().toISOString();
    storage.setItem(key, JSON.stringify({ savedAt, state, log: [...log].slice(0, 10) } satisfies SavedGame));
    return savedAt;
  } catch {
    return undefined;
  }
}

export function clearSavedGame(storage: StorageLike, key: string = SAVE_STORAGE_KEY): void {
  try {
    storage.removeItem(key);
  } catch {
    // Storage can be unavailable in private browsing or locked-down environments.
  }
}

function isValidGameState(value: unknown): value is GameState {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<GameState>;
  return (
    state.schemaVersion === GAME_SCHEMA_VERSION &&
    typeof state.gameId === "string" &&
    Number.isInteger(state.year) &&
    Number.isInteger(state.years) &&
    (state.level === "easy" || state.level === "normal" || state.level === "hard") &&
    Number.isInteger(state.month) &&
    Number(state.month) >= 1 &&
    Number(state.month) <= LAST_MONTH &&
    Array.isArray(state.deck) &&
    Array.isArray(state.hand) &&
    Array.isArray(state.discard) &&
    Array.isArray(state.tray) &&
    Array.isArray(state.plots) &&
    state.plots.length === PLOT_COUNT &&
    Array.isArray(state.plotActed) &&
    state.plotActed.length === PLOT_COUNT &&
    Number.isInteger(state.fetched) &&
    Array.isArray(state.harvests) &&
    Array.isArray(state.withered) &&
    typeof state.gameOver === "boolean" &&
    Number.isInteger(state.randomState)
  );
}
