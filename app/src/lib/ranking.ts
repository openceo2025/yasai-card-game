import { localPlaytest } from "./preview";
import type { Level } from "@engine/cards";
import { addToHistory, type LevelRecord, type ScoreEntry } from "./persistence";

/**
 * Leaderboards backed by the claude.ai Artifact runtime (`db` + `user`).
 * - Everyone's best: one shared document per player at `scores2/<userId>` holding the best score and the
 *   arcade-style name the player typed for it, per level. Account names are never shown or stored.
 * - My records: a private document at `data/users/<userId>/records2` (top 10 per level, follows the player across devices).
 * Outside an Artifact viewer there is no `claude.use()` (or it resolves null) and the app shows local records only.
 */

type Unsubscribe = () => void;
type Snapshot = { id: string; exists: boolean; data(): Record<string, unknown> | undefined };
type DocRef = {
  get(): Promise<Snapshot>;
  set(data: Record<string, unknown>): Promise<void>;
};
type Query = {
  orderBy(field: string, dir?: "asc" | "desc"): Query;
  limit(n: number): Query;
  onSnapshot(next: (snap: { docs: Snapshot[] }) => void, error?: (e: { code: string }) => void): Unsubscribe;
};
type Db = { doc(path: string): DocRef; collection(path: string): Query };
type UserApi = { id(): Promise<string | null> };
type ClaudeRuntime = { use(name: string): Promise<unknown> };

export type BoardRow = { id: string; score: number; at: string; name: string; isMe: boolean };

export type RankingService = {
  subscribe(level: Level, onRows: (rows: BoardRow[]) => void, onError: () => void): Unsubscribe;
  submit(level: Level, score: number, name: string): Promise<void>;
  loadRecords(): Promise<LevelRecord<ScoreEntry[]> | undefined>;
};

const levels: Level[] = ["easy", "normal", "hard"];
let connecting: Promise<RankingService | null> | undefined;

function runtime(): ClaudeRuntime | undefined {
  if (localPlaytest) return undefined;
  const candidate = (globalThis as { claude?: ClaudeRuntime }).claude;
  return candidate && typeof candidate.use === "function" ? candidate : undefined;
}

export function connectRanking(): Promise<RankingService | null> {
  connecting ??= (async () => {
    const claude = runtime();
    if (!claude) return null;
    try {
      const [db, user] = (await Promise.all([claude.use("db"), claude.use("user")])) as [Db | null, UserApi | null];
      if (!db || !user) return null;
      const myId = await user.id();
      if (!myId) return null;
      return createService(db, myId);
    } catch {
      return null;
    }
  })();
  return connecting;
}

function createService(db: Db, myId: string): RankingService {
  const myScoreDoc = db.doc(`scores2/${myId}`);
  const myRecordsDoc = db.doc(`data/users/${myId}/records2`);
  // One write at a time per document.
  let queue: Promise<unknown> = Promise.resolve();
  const serial = (task: () => Promise<void>): Promise<void> => {
    const run = queue.then(task, task);
    queue = run.catch(() => undefined);
    return run;
  };

  return {
    subscribe(level, onRows, onError) {
      let alive = true;
      const unsubscribe = db
        .collection("scores2")
        .orderBy(level, "desc")
        .limit(50)
        .onSnapshot(
          (snap) => {
            if (!alive) return;
            onRows(
              snap.docs
                .map((doc) => ({ id: doc.id, body: doc.data() ?? {} }))
                .filter(({ body }) => typeof body[level] === "number" && (body[level] as number) > 0)
                .map(({ id, body }) => ({
                  id,
                  score: body[level] as number,
                  at: String(body[`${level}At`] ?? ""),
                  name: cleanName(body[`${level}Name`]),
                  isMe: id === myId,
                })),
            );
          },
          () => onError(),
        );
      return () => {
        alive = false;
        unsubscribe();
      };
    },
    submit(level, score, name) {
      return serial(async () => {
        const at = new Date().toISOString();
        const safeName = cleanName(name);
        const current = (await myScoreDoc.get()).data() ?? {};
        const best = typeof current[level] === "number" ? (current[level] as number) : 0;
        if (score >= best) {
          const next: Record<string, unknown> = {};
          for (const item of levels) {
            for (const key of [item, `${item}At`, `${item}Name`]) if (current[key] !== undefined) next[key] = current[key];
          }
          await myScoreDoc.set({ ...next, [level]: score, [`${level}At`]: at, [`${level}Name`]: safeName });
        }
        const records = (await myRecordsDoc.get()).data() ?? {};
        const list = Array.isArray(records[level]) ? (records[level] as ScoreEntry[]) : [];
        await myRecordsDoc.set({ ...records, [level]: addToHistory(list, { score, at, name: safeName }) });
      });
    },
    async loadRecords() {
      const body = (await myRecordsDoc.get()).data();
      if (!body) return undefined;
      const read = (level: Level) => (Array.isArray(body[level]) ? (body[level] as ScoreEntry[]) : []);
      return { easy: read("easy"), normal: read("normal"), hard: read("hard") };
    },
  };
}

/** Names come from other players: keep only the arcade character set, at most NAME_LENGTH characters. */
export const NAME_LENGTH = 3;
export const NAME_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789♥★♪!?-.";

export function cleanName(value: unknown): string {
  const text = typeof value === "string" ? value : "";
  const kept = [...text].filter((char) => NAME_CHARS.includes(char) || char === " ").slice(0, NAME_LENGTH).join("").trim();
  return kept || "???";
}
