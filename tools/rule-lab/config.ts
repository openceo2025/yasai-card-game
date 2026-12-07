// Rule lab for やさいカードゲーム v2.0 — card data and level settings (design model, not production code).

export type Level = "easy" | "normal" | "hard";
const ALL: Level[] = ["easy", "normal", "hard"];
const FULL: Level[] = ["normal", "hard"];

export type CropDef = {
  name: string;
  kind: "seed" | "seedling";
  family: string;
  plant: number[];
  /** 育つまでの月数: harvest is possible from (planting month + grow) on. */
  grow: number;
  harvest: number[];
  difficulty: number;
  /** くり返し収穫: stays in the plot after a successful roll and can be picked again each month of its window. */
  repeat: boolean;
  /** Points printed on the harvest card for 良 / 優 / 秀. */
  points: [number, number, number];
  copies: number;
  /** Appears in the 初級 deck. */
  easy: boolean;
};

// name, kind, family, plant months, grow, harvest months, difficulty, repeat, points, copies, easy
const crop = (
  name: string, kind: CropDef["kind"], family: string, plant: number[], grow: number, harvest: number[], difficulty: number, repeat: boolean,
  points: [number, number, number], copies: number, easy = false,
): CropDef => ({ name, kind, family, plant, grow, harvest, difficulty, repeat, points, copies, easy });

export const CROPS: CropDef[] = [
  crop("トマト", "seedling", "ナス科", [4, 5], 2, [6, 7, 8], 3, true, [4, 6, 8], 3, true),
  crop("キュウリ", "seedling", "ウリ科", [4, 5, 6], 1, [6, 7, 8, 9], 3, true, [2, 4, 6], 3),
  crop("ナス", "seedling", "ナス科", [4, 5], 2, [7, 8, 9, 10], 4, true, [5, 7, 9], 2),
  crop("ピーマン", "seedling", "ナス科", [4, 5], 2, [7, 8, 9, 10], 4, true, [5, 7, 9], 2),
  crop("バジル", "seedling", "シソ科", [4, 5, 6], 1, [6, 7, 8, 9], 2, true, [1, 2, 3], 2),
  crop("スイカ", "seedling", "ウリ科", [4, 5], 3, [7, 8], 5, false, [15, 18, 21], 2),
  crop("トウモロコシ", "seed", "イネ科", [4, 5, 6], 3, [7, 8, 9], 3, false, [6, 8, 10], 3),
  crop("エダマメ", "seed", "マメ科", [4, 5, 6], 3, [7, 8, 9], 2, false, [4, 6, 8], 2, true),
  crop("コマツナ", "seed", "アブラナ科", [3, 4, 5, 9, 10], 1, [4, 5, 6, 10, 11], 1, false, [1, 3, 5], 4, true),
  crop("リーフレタス", "seedling", "キク科", [3, 4, 9, 10], 1, [4, 5, 10, 11], 1, false, [1, 3, 5], 3, true),
  crop("カブ", "seed", "アブラナ科", [3, 4, 9, 10], 1, [5, 6, 10, 11, 12], 1, false, [1, 3, 5], 3, true),
  crop("ダイコン", "seed", "アブラナ科", [3, 4, 9, 10], 2, [5, 6, 11, 12], 2, false, [2, 4, 6], 3),
  crop("ニンジン", "seed", "セリ科", [3, 4, 7, 8], 3, [6, 7, 10, 11, 12], 2, false, [3, 5, 7], 3),
  crop("ホウレンソウ", "seed", "ヒユ科", [2, 3, 9, 10, 11], 1, [4, 5, 11, 12], 2, false, [2, 4, 6], 3, true),
  // 冬越し野菜 (new in v2.0)
  crop("タマネギ", "seedling", "ヒガンバナ科", [10, 11], 6, [5, 6], 2, false, [5, 7, 9], 2),
  crop("ソラマメ", "seed", "マメ科", [10, 11], 6, [5, 6], 3, false, [7, 9, 11], 2),
  crop("エンドウ", "seed", "マメ科", [10, 11], 5, [4, 5, 6], 2, true, [2, 4, 6], 2),
  crop("イチゴ", "seedling", "バラ科", [10, 11], 6, [5, 6], 3, true, [5, 7, 9], 2),
];

/** 相性のよい組み合わせ（上下のとなりの区画で、おたがい+1）。 */
export const COMPANIONS: [string, string][] = [
  ["エダマメ", "トウモロコシ"],
  ["トマト", "バジル"],
  ["キュウリ", "トウモロコシ"],
  ["コマツナ", "ニンジン"],
  ["ニンジン", "リーフレタス"],
  ["カブ", "ホウレンソウ"],
  ["エダマメ", "スイカ"],
  ["ナス", "バジル"],
  ["タマネギ", "ニンジン"],
  ["タマネギ", "ホウレンソウ"],
];

export type MaterialDef = {
  name: string;
  copies: number;
  /** cover: stays on a vegetable and gives +1. compost: only on an empty plot; the next vegetable there is not 連作 and carries it (+1). ladybug: removes pests, then is discarded. */
  kind: "cover" | "compost" | "ladybug";
  /** 虫よけ: when a pest arrives, this card is discarded instead. */
  guard: boolean;
  /** Only these vegetables can carry it. */
  only?: string[];
  levels: Level[];
};

export const MATERIALS: MaterialDef[] = [
  { name: "トンネル", copies: 3, kind: "cover", guard: true, levels: ALL },
  { name: "防虫ネット", copies: 2, kind: "cover", guard: true, levels: FULL },
  { name: "べたがけ", copies: 2, kind: "cover", guard: true, levels: FULL },
  { name: "敷きわら", copies: 2, kind: "cover", guard: false, levels: ALL },
  { name: "支柱ネット", copies: 2, kind: "cover", guard: false, only: ["トマト", "キュウリ", "ナス", "ピーマン", "エンドウ", "ソラマメ"], levels: ALL },
  { name: "人工授粉", copies: 2, kind: "cover", guard: false, only: ["スイカ", "トウモロコシ", "イチゴ"], levels: FULL },
  { name: "牛糞たい肥", copies: 3, kind: "compost", guard: false, levels: ALL },
  { name: "てんとう虫", copies: 3, kind: "ladybug", guard: false, levels: ["hard"] },
];

export type EventDef = { name: string; copies: number; kind: "aphid" | "cutworm" | "weather"; penalty: number; months: number };

/** できごとカード（上級のみ）。 */
export const EVENTS: EventDef[] = [
  { name: "アブラムシ", copies: 4, kind: "aphid", penalty: 1, months: 0 },
  { name: "ネキリムシ", copies: 2, kind: "cutworm", penalty: 1, months: 0 },
  { name: "エルニーニョ現象", copies: 2, kind: "weather", penalty: 1, months: 2 },
  { name: "長雨", copies: 2, kind: "weather", penalty: 1, months: 2 },
  { name: "台風接近", copies: 1, kind: "weather", penalty: 2, months: 1 },
];

export type LevelDef = {
  years: number;
  events: boolean;
  /** 失敗しても「良」になる。 */
  guaranteed: boolean;
  /** 収穫カード置き場から1か月に取れる枚数。 */
  fetchPerMonth: number;
};

export const LEVELS: Record<Level, LevelDef> = {
  easy: { years: 1, events: false, guaranteed: true, fetchPerMonth: 2 },
  normal: { years: 2, events: false, guaranteed: false, fetchPerMonth: 1 },
  hard: { years: 3, events: true, guaranteed: false, fetchPerMonth: 1 },
};

export const SETTINGS = {
  plots: 4,
  startingHand: 5,
  drawPerMonth: 2,
  handLimit: 7,
  /** Value the planner puts on one plot for one month of the growing season. */
  rent: 0.8,
  /** Chance the planner assumes that a 資材 will be on the vegetable when it is harvested. */
  support: 0.5,
};
