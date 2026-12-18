import { storagePrefix } from "./preview";
import type { Level, Quality } from "@engine/cards";
import { GAME_SCHEMA_VERSION, type GameState } from "@engine/engine";
import { clearSavedGame, loadSavedGame, saveGame, type SavedGame } from "@engine/storage";

/** The production app keeps its own keys so it never collides with the prototype's save. */
const SAVE_KEY = `${storagePrefix}.save.v${GAME_SCHEMA_VERSION}`;
/** Rules v2.0 changed the scoring, so v2 keeps its own records. Only settings and the last name carry over from v1. */
const ENTRY_KEY = `${storagePrefix}.parked-game`;
const PROFILE_KEY = `${storagePrefix}.profile.v2`;
const LEGACY_PROFILE_KEY = `${storagePrefix}.profile.v1`;

export type CollectionEntry = { count: number; best: Quality };
/** `id` is the game it came from; `name` is the arcade-style name typed when the score was registered. */
export type ScoreEntry = { score: number; at: string; id?: string; name?: string };
export type LevelRecord<T> = Record<Level, T>;

export const HISTORY_LIMIT = 10;

export type Profile = {
  version: 2;
  bestScore: number;
  best: LevelRecord<number>;
  history: LevelRecord<ScoreEntry[]>;
  lastLevel: Level;
  lastName: string;
  plays: number;
  guideSeen: boolean;
  collection: Record<string, CollectionEntry>;
  recordedGames: string[];
  settings: { sound: boolean; music: boolean; haptics: boolean; menuSound: boolean };
};

function freshProfile(): Profile {
  return {
    version: 2,
    bestScore: 0,
    best: { easy: 0, normal: 0, hard: 0 },
    history: { easy: [], normal: [], hard: [] },
    lastLevel: "easy",
    lastName: "",
    plays: 0,
    guideSeen: false,
    collection: {},
    recordedGames: [],
    settings: { sound: false, music: false, haptics: false, menuSound: false },
  };
}

function storage(): Storage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function loadGame(): SavedGame | undefined {
  const store = storage();
  if (!store) return undefined;
  const saved = loadSavedGame(store, SAVE_KEY);
  return saved && !saved.state.gameOver ? saved : undefined;
}

/** Only an intentional return to the title changes where a reload should land. */
export function isParkedGame(gameId: string): boolean {
  try {
    return storage()?.getItem(ENTRY_KEY) === gameId;
  } catch {
    return false;
  }
}

export function persistGame(state: GameState, log: readonly string[], atTitle = false): void {
  const store = storage();
  if (!store || !saveGame(store, state, log, SAVE_KEY)) return;
  try {
    if (atTitle) store.setItem(ENTRY_KEY, state.gameId);
    else store.removeItem(ENTRY_KEY);
  } catch {
    // If the marker cannot be written, the existing behaviour is to reopen the field.
  }
}

export function clearGame(): void {
  const store = storage();
  if (!store) return;
  clearSavedGame(store, SAVE_KEY);
  try {
    store.removeItem(ENTRY_KEY);
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

export function loadProfile(): Profile {
  const base = freshProfile();
  try {
    const raw = storage()?.getItem(PROFILE_KEY);
    if (!raw) return fromLegacy(base);
    const parsed = JSON.parse(raw) as Partial<Profile>;
    if (parsed.version !== 2) return base;
    return {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...parsed.settings },
      best: { ...base.best, ...parsed.best },
      history: { ...base.history, ...parsed.history },
      collection: { ...parsed.collection },
      recordedGames: Array.isArray(parsed.recordedGames) ? parsed.recordedGames.slice(-20) : [],
    };
  } catch {
    return base;
  }
}

function fromLegacy(base: Profile): Profile {
  try {
    const raw = storage()?.getItem(LEGACY_PROFILE_KEY);
    if (!raw) return base;
    const legacy = JSON.parse(raw) as { settings?: Partial<Profile["settings"]>; lastName?: unknown };
    return {
      ...base,
      settings: { ...base.settings, ...legacy.settings },
      lastName: typeof legacy.lastName === "string" ? legacy.lastName : "",
    };
  } catch {
    return base;
  }
}

export function resetRecords(profile: Profile): Profile {
  const base = freshProfile();
  return { ...profile, bestScore: 0, plays: 0, best: base.best, history: base.history, collection: {}, recordedGames: [] };
}

export function saveProfile(profile: Profile): void {
  try {
    storage()?.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Playing still works without storage (private mode, quota).
  }
}

const qualityRank: Record<Quality, number> = { 良: 1, 優: 2, 秀: 3 };

export function recordHarvest(profile: Profile, crop: string, quality: Quality): Profile {
  const current = profile.collection[crop];
  const best = current && qualityRank[current.best] >= qualityRank[quality] ? current.best : quality;
  return { ...profile, collection: { ...profile.collection, [crop]: { count: (current?.count ?? 0) + 1, best } } };
}

/** Insert a score into a best-first list capped at HISTORY_LIMIT. */
export function addToHistory(list: readonly ScoreEntry[], entry: ScoreEntry): ScoreEntry[] {
  return [...list, entry].sort((a, b) => b.score - a.score || a.at.localeCompare(b.at)).slice(0, HISTORY_LIMIT);
}

export function recordFinishedGame(profile: Profile, gameId: string, level: Level, score: number): { profile: Profile; newBest: boolean } {
  if (profile.recordedGames.includes(gameId)) return { profile, newBest: false };
  const newBest = score > profile.best[level];
  const at = new Date().toISOString();
  return {
    newBest,
    profile: {
      ...profile,
      plays: profile.plays + 1,
      bestScore: Math.max(profile.bestScore, score),
      best: { ...profile.best, [level]: Math.max(profile.best[level], score) },
      history: { ...profile.history, [level]: addToHistory(profile.history[level], { score, at, id: gameId }) },
      recordedGames: [...profile.recordedGames, gameId].slice(-20),
    },
  };
}

/** Attach the typed name to this game's local record and remember it for next time. */
export function nameRecord(profile: Profile, level: Level, gameId: string, name: string): Profile {
  return {
    ...profile,
    lastName: name,
    history: { ...profile.history, [level]: profile.history[level].map((entry) => (entry.id === gameId ? { ...entry, name } : entry)) },
  };
}
