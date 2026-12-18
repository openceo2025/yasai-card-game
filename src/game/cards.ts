// Card data for rules v2.0 (docs/rules-v2.0.md). Numbers here are the source of truth for the engine and the app.

export type Level = "easy" | "normal" | "hard";
export type CardType = "seed" | "seedling" | "harvest" | "material" | "pest" | "weather";
export type Family =
  | "ナス科"
  | "ウリ科"
  | "シソ科"
  | "イネ科"
  | "マメ科"
  | "アブラナ科"
  | "キク科"
  | "セリ科"
  | "ヒユ科"
  | "ヒガンバナ科"
  | "バラ科";
export type Quality = "良" | "優" | "秀";
export type MaterialKind = "cover" | "compost" | "ladybug";
export type EventKind = "aphid" | "cutworm" | "weather";

export const QUALITIES: readonly Quality[] = ["良", "優", "秀"];

export type CropDef = {
  id: string;
  name: string;
  kind: "seed" | "seedling";
  family: Family;
  plantMonths: number[];
  /** 育つまで: harvest is possible from (planting month + growMonths) on. */
  growMonths: number;
  harvestMonths: number[];
  difficulty: number;
  /** くり返し収穫: stays in the plot after a success and can be picked again each month of its window. */
  repeat: boolean;
  /** Points printed on the harvest card for 良 / 優 / 秀. */
  harvestPoints: readonly [number, number, number];
  copies: number;
  levels: readonly Level[];
  overwinter?: boolean;
};

export type MaterialDef = {
  harvestBonus?: 1 | 2;
  id: string;
  name: string;
  kind: MaterialKind;
  /** 虫よけ: when a pest arrives, this card is discarded instead. */
  guard: boolean;
  /** Only these vegetables can carry it. */
  only?: readonly string[];
  copies: number;
  levels: readonly Level[];
  effect: string;
};

export type EventDef = {
  id: string;
  name: string;
  type: "pest" | "weather";
  event: EventKind;
  penalty: number;
  /** Weather: months it lasts, counting the month it is drawn. */
  months: number;
  copies: number;
  effect: string;
};

/** Flat card shape used by the engine and the screens. */
export type CardDef = {
  id: string;
  name: string;
  type: CardType;
  copies: number;
  levels: readonly Level[];
  crop?: string;
  family?: Family;
  plantMonths?: number[];
  growMonths?: number;
  harvestMonths?: number[];
  difficulty?: number;
  repeat?: boolean;
  harvestPoints?: readonly [number, number, number];
  companion?: string[];
  overwinter?: boolean;
  material?: MaterialKind;
  /** Snapshot in a dealt card. A v2.0 saved card without this field keeps its original +1. */
  harvestBonus?: 1 | 2;
  guard?: boolean;
  only?: readonly string[];
  event?: EventKind;
  penalty?: number;
  months?: number;
  effect?: string;
};

export type Card = CardDef & { instanceId: string };

/** Only call for an attached material or one being considered for attachment. */
export function materialHarvestBonus(card: Pick<CardDef, "harvestBonus">, previousPicks = 0): number {
  return previousPicks === 0 ? (card.harvestBonus ?? 1) : 1;
}

const ALL: readonly Level[] = ["easy", "normal", "hard"];
const FULL: readonly Level[] = ["normal", "hard"];
const HARD: readonly Level[] = ["hard"];

function crop(
  id: string,
  name: string,
  kind: CropDef["kind"],
  family: Family,
  plantMonths: number[],
  growMonths: number,
  harvestMonths: number[],
  difficulty: number,
  repeat: boolean,
  harvestPoints: [number, number, number],
  copies: number,
  levels: readonly Level[] = FULL,
  overwinter = false,
): CropDef {
  return { id, name, kind, family, plantMonths, growMonths, harvestMonths, difficulty, repeat, harvestPoints, copies, levels, ...(overwinter ? { overwinter } : {}) };
}

export const CROPS: readonly CropDef[] = [
  crop("tomato", "トマト", "seedling", "ナス科", [4, 5], 2, [6, 7, 8], 3, true, [4, 6, 8], 3, ALL),
  crop("cucumber", "キュウリ", "seedling", "ウリ科", [4, 5, 6], 1, [6, 7, 8, 9], 3, true, [2, 4, 6], 3),
  crop("eggplant", "ナス", "seedling", "ナス科", [4, 5], 2, [7, 8, 9, 10], 4, true, [5, 7, 9], 2),
  crop("pepper", "ピーマン", "seedling", "ナス科", [4, 5], 2, [7, 8, 9, 10], 4, true, [5, 7, 9], 2),
  crop("basil", "バジル", "seedling", "シソ科", [4, 5, 6], 1, [6, 7, 8, 9], 2, true, [1, 2, 3], 2),
  crop("watermelon", "スイカ", "seedling", "ウリ科", [4, 5], 3, [7, 8], 5, false, [15, 18, 21], 2),
  crop("corn", "トウモロコシ", "seed", "イネ科", [4, 5, 6], 3, [7, 8, 9], 3, false, [6, 8, 10], 3),
  crop("edamame", "エダマメ", "seed", "マメ科", [4, 5, 6], 3, [7, 8, 9], 2, false, [4, 6, 8], 2, ALL),
  crop("komatsuna", "コマツナ", "seed", "アブラナ科", [3, 4, 5, 9, 10], 1, [4, 5, 6, 10, 11], 1, false, [1, 3, 5], 4, ALL),
  crop("lettuce", "リーフレタス", "seedling", "キク科", [3, 4, 9, 10], 1, [4, 5, 10, 11], 1, false, [1, 3, 5], 3, ALL),
  crop("turnip", "カブ", "seed", "アブラナ科", [3, 4, 9, 10], 1, [5, 6, 10, 11, 12], 1, false, [1, 3, 5], 3, ALL),
  crop("radish", "ダイコン", "seed", "アブラナ科", [3, 4, 9, 10], 2, [5, 6, 11, 12], 2, false, [2, 4, 6], 3),
  crop("carrot", "ニンジン", "seed", "セリ科", [3, 4, 7, 8], 3, [6, 7, 10, 11, 12], 2, false, [3, 5, 7], 3),
  crop("spinach", "ホウレンソウ", "seed", "ヒユ科", [2, 3, 9, 10, 11], 1, [4, 5, 11, 12], 2, false, [2, 4, 6], 3, ALL),
  crop("onion", "タマネギ", "seedling", "ヒガンバナ科", [10, 11], 6, [5, 6], 2, false, [5, 7, 9], 2, FULL, true),
  crop("broad-bean", "ソラマメ", "seed", "マメ科", [10, 11], 6, [5, 6], 3, false, [7, 9, 11], 2, FULL, true),
  crop("pea", "エンドウ", "seed", "マメ科", [10, 11], 5, [4, 5, 6], 2, true, [2, 4, 6], 2, FULL, true),
  crop("strawberry", "イチゴ", "seedling", "バラ科", [10, 11], 6, [5, 6], 3, true, [5, 7, 9], 2, FULL, true),
];

/** 相性のよい組み合わせ（上下のとなりの区画で、おたがい+1）。 */
export const COMPANIONS: readonly (readonly [string, string])[] = [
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

export const MATERIALS: readonly MaterialDef[] = [
  { id: "tunnel", name: "トンネル", kind: "cover", guard: true, copies: 3, levels: ALL, effect: "収穫+1。虫よけ: 害虫が来たら代わりにこのカードを捨てる。" },
  { id: "insect-net", name: "防虫ネット", kind: "cover", guard: true, copies: 2, levels: FULL, effect: "収穫+1。虫よけ: 害虫が来たら代わりにこのカードを捨てる。" },
  { id: "row-cover", name: "べたがけ", kind: "cover", guard: true, copies: 2, levels: FULL, effect: "収穫+1。虫よけ: 害虫が来たら代わりにこのカードを捨てる。" },
  { id: "mulch", name: "敷きわら", kind: "cover", guard: false, copies: 2, levels: ALL, effect: "収穫+1。" },
  {
    id: "support-net",
    harvestBonus: 2,
    name: "支柱ネット",
    kind: "cover",
    guard: false,
    only: ["トマト", "キュウリ", "ナス", "ピーマン", "エンドウ", "ソラマメ"],
    copies: 2,
    levels: ALL,
    effect: "初収穫まで+2、2回目から+1。虫よけなし。トマト・キュウリ・ナス・ピーマン・エンドウ・ソラマメだけ。",
  },
  {
    id: "hand-pollination",
    harvestBonus: 2,
    name: "人工授粉",
    kind: "cover",
    guard: false,
    only: ["スイカ", "トウモロコシ", "イチゴ"],
    copies: 2,
    levels: FULL,
    effect: "初収穫まで+2、2回目から+1。虫よけなし。スイカ・トウモロコシ・イチゴだけ。",
  },
  { id: "compost", name: "牛糞たい肥", kind: "compost", guard: false, copies: 3, levels: ALL, effect: "空いている区画に使う（土づくり）。次に植えた野菜は連作にならず、収穫+1。" },
  { id: "ladybug", name: "てんとう虫", kind: "ladybug", guard: false, copies: 3, levels: HARD, effect: "害虫がついた野菜に使う。その野菜の害虫をすべて取りのぞく。" },
];

/** できごとカード（上級のみ）。 */
export const EVENTS: readonly EventDef[] = [
  { id: "aphid", name: "アブラムシ", type: "pest", event: "aphid", penalty: 1, months: 0, copies: 4, effect: "難しさがいちばん高い野菜につく（同じなら上の区画）。その野菜は収穫−1。" },
  { id: "cutworm", name: "ネキリムシ", type: "pest", event: "cutworm", penalty: 1, months: 0, copies: 2, effect: "いちばん最近植えた野菜につく（同じ月なら上の区画）。その野菜は収穫−1。" },
  { id: "el-nino", name: "エルニーニョ現象", type: "weather", event: "weather", penalty: 1, months: 2, copies: 2, effect: "今月と来月、すべての収穫−1。" },
  { id: "long-rain", name: "長雨", type: "weather", event: "weather", penalty: 1, months: 2, copies: 2, effect: "今月と来月、すべての収穫−1。" },
  { id: "typhoon", name: "台風接近", type: "weather", event: "weather", penalty: 2, months: 1, copies: 1, effect: "今月だけ、すべての収穫−2。" },
];

export function isCompanionCrop(a: string, b: string): boolean {
  return COMPANIONS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

export function companionsOf(name: string): string[] {
  return COMPANIONS.flatMap(([a, b]) => (a === name ? [b] : b === name ? [a] : []));
}

export function cropDef(name: string | undefined): CropDef | undefined {
  return CROPS.find((item) => item.name === name);
}

function plantCardDef(item: CropDef): CardDef {
  return {
    id: `${item.id}-${item.kind}`,
    name: `${item.name}の${item.kind === "seed" ? "種" : "苗"}`,
    type: item.kind,
    copies: item.copies,
    levels: item.levels,
    crop: item.name,
    family: item.family,
    plantMonths: item.plantMonths,
    growMonths: item.growMonths,
    harvestMonths: item.harvestMonths,
    difficulty: item.difficulty,
    repeat: item.repeat,
    harvestPoints: item.harvestPoints,
    companion: companionsOf(item.name),
    ...(item.overwinter ? { overwinter: true } : {}),
  };
}

function harvestCardDef(item: CropDef): CardDef {
  return {
    id: `${item.id}-harvest`,
    name: `${item.name}の収穫`,
    type: "harvest",
    copies: item.copies,
    levels: item.levels,
    crop: item.name,
    family: item.family,
    growMonths: item.growMonths,
    harvestMonths: item.harvestMonths,
    difficulty: item.difficulty,
    repeat: item.repeat,
    harvestPoints: item.harvestPoints,
    ...(item.overwinter ? { overwinter: true } : {}),
  };
}

export const cardDefs: CardDef[] = [
  ...CROPS.flatMap((item) => [plantCardDef(item), harvestCardDef(item)]),
  ...MATERIALS.map(
    (item): CardDef => ({
      id: item.id,
      name: item.name,
      type: "material",
      copies: item.copies,
      levels: item.levels,
      material: item.kind,
      ...(item.harvestBonus ? { harvestBonus: item.harvestBonus } : {}),
      guard: item.guard,
      ...(item.only ? { only: item.only } : {}),
      effect: item.effect,
    }),
  ),
  ...EVENTS.map(
    (item): CardDef => ({
      id: item.id,
      name: item.name,
      type: item.type,
      copies: item.copies,
      levels: HARD,
      event: item.event,
      penalty: item.penalty,
      months: item.months,
      effect: item.effect,
    }),
  ),
];

export function cardDefById(id: string): CardDef | undefined {
  return cardDefs.find((card) => card.id === id);
}

export function isPlantCard(card: Pick<CardDef, "type">): boolean {
  return card.type === "seed" || card.type === "seedling";
}

export function isEventCard(card: Pick<CardDef, "type">): boolean {
  return card.type === "pest" || card.type === "weather";
}

export function expandDeck(defs: readonly CardDef[] = cardDefs): Card[] {
  return defs.flatMap((def) => Array.from({ length: def.copies }, (_, index) => ({ ...def, instanceId: `${def.id}-${index + 1}` })));
}

export function formatMonthRanges(months?: readonly number[]): string {
  if (!months?.length) return "-";
  const ranges: Array<{ start: number; end: number }> = [];
  for (const month of [...new Set(months)].sort((a, b) => a - b)) {
    const current = ranges[ranges.length - 1];
    if (current && month === current.end + 1) current.end = month;
    else ranges.push({ start: month, end: month });
  }
  return ranges.map(({ start, end }) => (start === end ? `${start}月` : `${start}〜${end}月`)).join("・");
}

export type Rank = { min: number; name: string };

export type LevelDef = {
  id: Level;
  name: string;
  /** How many years (12 months each) one game lasts. */
  years: number;
  /** Whether pest and weather cards are shuffled in. */
  events: boolean;
  /** Harvest can never fail: a missed roll still yields 良. */
  guaranteedHarvest: boolean;
  /** Harvest cards that can be taken from the tray per month. */
  fetchPerMonth: number;
  /** Title thresholds, lowest first. */
  ranks: readonly Rank[];
};

const rankNames = ["見習い農家", "一人前農家", "名人農家", "伝説の農家"] as const;
const ranks = (a: number, b: number, c: number): Rank[] => [0, a, b, c].map((min, index) => ({ min, name: rankNames[index] }));

export const LEVELS: Record<Level, LevelDef> = {
  easy: { id: "easy", name: "初級", years: 1, events: false, guaranteedHarvest: true, fetchPerMonth: 2, ranks: ranks(40, 55, 75) },
  normal: { id: "normal", name: "中級", years: 2, events: false, guaranteedHarvest: false, fetchPerMonth: 1, ranks: ranks(75, 105, 135) },
  hard: { id: "hard", name: "上級", years: 3, events: true, guaranteedHarvest: false, fetchPerMonth: 1, ranks: ranks(100, 130, 165) },
};

/** Cards shuffled into the draw pile at a level: seeds/seedlings and materials, plus events on 上級. Harvest cards are not in the pile. */
export function cardDefsForLevel(level: Level, defs: readonly CardDef[] = cardDefs): CardDef[] {
  return defs.filter((card) => card.type !== "harvest" && card.levels.includes(level) && (!isEventCard(card) || LEVELS[level].events));
}

/** Harvest cards laid out face up in the 収穫カード置き場 at a level. */
export function harvestDefsForLevel(level: Level, defs: readonly CardDef[] = cardDefs): CardDef[] {
  return defs.filter((card) => card.type === "harvest" && card.levels.includes(level));
}

/** Vegetables that appear at a level. */
export function cropsForLevel(level: Level): CropDef[] {
  return CROPS.filter((item) => item.levels.includes(level));
}
