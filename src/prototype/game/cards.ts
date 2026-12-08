export type CardType = "seed" | "seedling" | "harvest" | "pest" | "weather" | "material";
export type Family =
  | "ナス科"
  | "イネ科"
  | "マメ科"
  | "アブラナ科"
  | "ウリ科"
  | "セリ科"
  | "ヒユ科"
  | "キク科"
  | "ハーブ"
  | "資材"
  | "天候"
  | "病害虫";
export type Quality = "秀" | "優" | "良";

export type CardDef = {
  id: string;
  name: string;
  type: CardType;
  family: Family;
  crop?: string;
  plantMonths?: number[];
  harvestMonths?: number[];
  difficulty?: number;
  points?: number;
  effect?: string;
  companion?: string[];
  durationMonths?: number;
  harvestPenalty?: number;
  pestPenalty?: number;
  copies: number;
};

export type Card = CardDef & { instanceId: string };

export const companionPairs = [
  "エダマメ+トウモロコシ",
  "トマト+バジル",
  "トマト+ニラ",
  "キュウリ+トウモロコシ",
  "コマツナ+ニンジン",
  "ニンジン+リーフレタス",
  "カブ+ホウレンソウ",
  "エダマメ+スイカ",
  "ナス+バジル",
  "ニラ+ピーマン",
];

export const cardDefs: CardDef[] = [
  {
    id: "tomato-seedling",
    name: "トマトの苗",
    type: "seedling",
    family: "ナス科",
    crop: "トマト",
    plantMonths: [4, 5],
    harvestMonths: [6, 7, 8],
    difficulty: 3,
    companion: ["バジル", "ニラ"],
    effect: "日当たりと風通しが大事。支柱を立てて育てる。",
    copies: 3,
  },
  { id: "tomato-harvest", name: "トマト収穫", type: "harvest", family: "ナス科", crop: "トマト", harvestMonths: [6, 7, 8], difficulty: 3, copies: 3 },
  {
    id: "corn-seed",
    name: "トウモロコシの種",
    type: "seed",
    family: "イネ科",
    crop: "トウモロコシ",
    plantMonths: [4, 5, 6],
    harvestMonths: [7, 8, 9],
    difficulty: 3,
    companion: ["エダマメ", "キュウリ"],
    effect: "日当たりのよい場所で育てる。肥料切れに注意。",
    copies: 3,
  },
  { id: "corn-harvest", name: "トウモロコシ収穫", type: "harvest", family: "イネ科", crop: "トウモロコシ", harvestMonths: [7, 8, 9], difficulty: 3, copies: 3 },
  {
    id: "edamame-seed",
    name: "エダマメの種",
    type: "seed",
    family: "マメ科",
    crop: "エダマメ",
    plantMonths: [4, 5, 6],
    harvestMonths: [7, 8, 9],
    difficulty: 2,
    companion: ["トウモロコシ", "スイカ"],
    effect: "マメ科。トウモロコシと相性がよい。",
    copies: 2,
  },
  { id: "edamame-harvest", name: "エダマメ収穫", type: "harvest", family: "マメ科", crop: "エダマメ", harvestMonths: [7, 8, 9], difficulty: 2, copies: 2 },
  {
    id: "basil-seedling",
    name: "バジルの苗",
    type: "seedling",
    family: "ハーブ",
    crop: "バジル",
    plantMonths: [4, 5, 6],
    harvestMonths: [6, 7, 8, 9],
    difficulty: 2,
    companion: ["トマト", "ナス"],
    effect: "トマトと上下に隣接すると収穫値+1。",
    copies: 2,
  },
  { id: "basil-harvest", name: "バジル収穫", type: "harvest", family: "ハーブ", crop: "バジル", harvestMonths: [6, 7, 8, 9], difficulty: 2, copies: 2 },
  {
    id: "komatsuna-seed",
    name: "コマツナの種",
    type: "seed",
    family: "アブラナ科",
    crop: "コマツナ",
    plantMonths: [3, 4, 5, 9, 10],
    harvestMonths: [4, 5, 6, 10, 11],
    difficulty: 1,
    companion: ["ニンジン"],
    effect: "短い期間で育つ安定作物。虫対策を学びやすい。",
    copies: 4,
  },
  { id: "komatsuna-harvest", name: "コマツナ収穫", type: "harvest", family: "アブラナ科", crop: "コマツナ", harvestMonths: [4, 5, 6, 10, 11], difficulty: 1, copies: 4 },
  {
    id: "lettuce-seedling",
    name: "リーフレタスの苗",
    type: "seedling",
    family: "キク科",
    crop: "リーフレタス",
    plantMonths: [3, 4, 9, 10],
    harvestMonths: [4, 5, 10, 11],
    difficulty: 1,
    companion: ["ニンジン"],
    effect: "春秋に育てやすい葉物。軽い収穫で安定感を作る。",
    copies: 3,
  },
  { id: "lettuce-harvest", name: "リーフレタス収穫", type: "harvest", family: "キク科", crop: "リーフレタス", harvestMonths: [4, 5, 10, 11], difficulty: 1, copies: 3 },
  {
    id: "turnip-seed",
    name: "カブの種",
    type: "seed",
    family: "アブラナ科",
    crop: "カブ",
    plantMonths: [3, 4, 9, 10],
    harvestMonths: [5, 6, 10, 11, 12],
    difficulty: 1,
    companion: ["ホウレンソウ"],
    effect: "春秋の軽めの根菜。終盤の得点源にもなる。",
    copies: 3,
  },
  { id: "turnip-harvest", name: "カブ収穫", type: "harvest", family: "アブラナ科", crop: "カブ", harvestMonths: [5, 6, 10, 11, 12], difficulty: 1, copies: 3 },
  {
    id: "radish-seed",
    name: "ダイコンの種",
    type: "seed",
    family: "アブラナ科",
    crop: "ダイコン",
    plantMonths: [3, 4, 9, 10],
    harvestMonths: [5, 6, 11, 12],
    difficulty: 2,
    effect: "根を太らせるため、期間をよく見てから育てる。",
    copies: 3,
  },
  { id: "radish-harvest", name: "ダイコン収穫", type: "harvest", family: "アブラナ科", crop: "ダイコン", harvestMonths: [5, 6, 11, 12], difficulty: 2, copies: 3 },
  {
    id: "carrot-seed",
    name: "ニンジンの種",
    type: "seed",
    family: "セリ科",
    crop: "ニンジン",
    plantMonths: [3, 4, 7, 8],
    harvestMonths: [6, 7, 10, 11],
    difficulty: 2,
    companion: ["コマツナ", "リーフレタス"],
    effect: "発芽が少し難しいが、時期が広く畑を支える。",
    copies: 3,
  },
  { id: "carrot-harvest", name: "ニンジン収穫", type: "harvest", family: "セリ科", crop: "ニンジン", harvestMonths: [6, 7, 10, 11], difficulty: 2, copies: 3 },
  {
    id: "spinach-seed",
    name: "ホウレンソウの種",
    type: "seed",
    family: "ヒユ科",
    crop: "ホウレンソウ",
    plantMonths: [2, 3, 9, 10, 11],
    harvestMonths: [4, 5, 11, 12],
    difficulty: 2,
    companion: ["カブ"],
    effect: "涼しい時期が得意。春と秋のすき間を埋める。",
    copies: 3,
  },
  { id: "spinach-harvest", name: "ホウレンソウ収穫", type: "harvest", family: "ヒユ科", crop: "ホウレンソウ", harvestMonths: [4, 5, 11, 12], difficulty: 2, copies: 3 },
  {
    id: "cucumber-seedling",
    name: "キュウリの苗",
    type: "seedling",
    family: "ウリ科",
    crop: "キュウリ",
    plantMonths: [4, 5, 6],
    harvestMonths: [6, 7, 8, 9],
    difficulty: 3,
    companion: ["トウモロコシ"],
    effect: "成長が早い。支柱やネットでつるを支える。",
    copies: 3,
  },
  { id: "cucumber-harvest", name: "キュウリ収穫", type: "harvest", family: "ウリ科", crop: "キュウリ", harvestMonths: [6, 7, 8, 9], difficulty: 3, copies: 3 },
  {
    id: "eggplant-seedling",
    name: "ナスの苗",
    type: "seedling",
    family: "ナス科",
    crop: "ナス",
    plantMonths: [4, 5],
    harvestMonths: [7, 8, 9, 10],
    difficulty: 4,
    companion: ["バジル"],
    effect: "肥料と水をよく使う。成功すると高品質を狙いやすい。",
    copies: 2,
  },
  { id: "eggplant-harvest", name: "ナス収穫", type: "harvest", family: "ナス科", crop: "ナス", harvestMonths: [7, 8, 9, 10], difficulty: 4, points: 1, copies: 2 },
  {
    id: "pepper-seedling",
    name: "ピーマンの苗",
    type: "seedling",
    family: "ナス科",
    crop: "ピーマン",
    plantMonths: [4, 5],
    harvestMonths: [7, 8, 9, 10],
    difficulty: 4,
    companion: ["ニラ"],
    effect: "長く収穫できるが、ナス科の連作に注意。",
    copies: 2,
  },
  { id: "pepper-harvest", name: "ピーマン収穫", type: "harvest", family: "ナス科", crop: "ピーマン", harvestMonths: [7, 8, 9, 10], difficulty: 4, points: 1, copies: 2 },
  {
    id: "watermelon-seedling",
    name: "スイカの苗",
    type: "seedling",
    family: "ウリ科",
    crop: "スイカ",
    plantMonths: [5, 6],
    harvestMonths: [8, 9],
    difficulty: 5,
    companion: ["エダマメ"],
    effect: "難しい大物作物。準備が整えば大きな得点を狙える。",
    copies: 2,
  },
  { id: "watermelon-harvest", name: "スイカ収穫", type: "harvest", family: "ウリ科", crop: "スイカ", harvestMonths: [8, 9], difficulty: 5, points: 3, copies: 2 },
  { id: "aphid", name: "アブラムシ", type: "pest", family: "病害虫", effect: "引いた瞬間に発生。育成中の作物1つに収穫値-1。1か月手札に残る。", durationMonths: 1, pestPenalty: 1, copies: 4 },
  { id: "cutworm", name: "ネキリムシ", type: "pest", family: "病害虫", effect: "引いた瞬間に発生。植えたばかりの作物を狙う。大物作物には収穫値-2。1か月手札に残る。", durationMonths: 1, pestPenalty: 1, copies: 2 },
  { id: "el-nino", name: "エルニーニョ現象", type: "weather", family: "天候", effect: "引いた瞬間に発生。2か月のあいだ収穫判定-1。", durationMonths: 2, harvestPenalty: 1, copies: 2 },
  { id: "long-rain", name: "長雨", type: "weather", family: "天候", effect: "引いた瞬間に発生。2か月のあいだ収穫判定-1。トンネルなどの保護が役立つ。", durationMonths: 2, harvestPenalty: 1, copies: 2 },
  { id: "typhoon", name: "台風接近", type: "weather", family: "天候", effect: "引いた瞬間に発生。今月の収穫判定-2。短いが強烈な一撃。", durationMonths: 1, harvestPenalty: 2, copies: 1 },
  { id: "ladybug", name: "てんとう虫", type: "material", family: "資材", effect: "選んだ区画の病害虫を取り除き、1か月保護する。", copies: 3 },
  { id: "compost", name: "牛糞たい肥", type: "material", family: "資材", effect: "連作障害を1回無効化。対象がなければ土づくりで収穫を助ける。", copies: 2 },
  { id: "tunnel", name: "トンネル", type: "material", family: "資材", effect: "低温・長雨・病害虫の影響を1回軽減。選んだ区画を2か月保護。", copies: 3 },
  { id: "mulch", name: "敷きわら", type: "material", family: "資材", effect: "乾燥と泥はねを軽減。選んだ区画を2か月保護。", copies: 2 },
  { id: "support-net", name: "支柱ネット", type: "material", family: "資材", effect: "つる性・果菜類の収穫を助ける。選んだ区画を2か月保護。", copies: 2 },
  { id: "hand-pollination", name: "人工授粉", type: "material", family: "資材", effect: "大物作物の成功率を上げる。今回の収穫値+1相当。", copies: 2 },
  { id: "spring-cover", name: "春のべたがけ", type: "material", family: "資材", effect: "春の低温や虫をやわらげる。選んだ区画を2か月保護。", copies: 2 },
  { id: "autumn-cover", name: "秋の防虫ネット", type: "material", family: "資材", effect: "秋の葉物を守る。選んだ区画を2か月保護。", copies: 2 },
];

export function expandDeck(defs: CardDef[] = cardDefs): Card[] {
  return defs.flatMap((def) => Array.from({ length: def.copies }, (_, index) => ({ ...def, instanceId: `${def.id}-${index + 1}` })));
}

export function isCompanionCrop(a: string, b: string): boolean {
  return companionPairs.includes([a, b].sort().join("+"));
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

export type Level = "easy" | "normal" | "hard";

export type LevelDef = {
  id: Level;
  name: string;
  /** Crops that appear in the deck; undefined means every crop. */
  crops?: readonly string[];
  /** Whether pest and weather cards are shuffled in. */
  events: boolean;
  /** Harvest can never fail: a missed roll still yields the lowest quality. */
  guaranteedHarvest: boolean;
  /** How many years (12 months each) one game lasts. */
  years: number;
};

export const LEVELS: Record<Level, LevelDef> = {
  easy: { id: "easy", name: "初級", crops: ["ホウレンソウ", "コマツナ", "リーフレタス", "カブ", "エダマメ"], events: false, guaranteedHarvest: true, years: 1 },
  normal: { id: "normal", name: "中級", events: false, guaranteedHarvest: false, years: 2 },
  hard: { id: "hard", name: "上級", events: true, guaranteedHarvest: false, years: 3 },
};

/** Card definitions dealt at a level: fewer crops on 初級, harmful events only on 上級. */
export function cardDefsForLevel(level: Level, defs: CardDef[] = cardDefs): CardDef[] {
  const rule = LEVELS[level];
  return defs.filter((card) => {
    if (card.type === "pest" || card.type === "weather") return rule.events;
    if (card.type === "material") return true;
    return !rule.crops || (card.crop !== undefined && rule.crops.includes(card.crop));
  });
}
