// Rule lab for やさいカードゲーム v2.0: a compact model of the proposed rules plus three play policies.
// It exists to tune numbers (points, deck mix, rank lines) and to serve as a reference for the real engine.
import { COMPANIONS, CROPS, EVENTS, LEVELS, MATERIALS, SETTINGS, type CropDef, type EventDef, type Level, type LevelDef, type MaterialDef } from "./config";

// ---------------------------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------------------------
type Card = { uid: number; crop?: CropDef; material?: MaterialDef; event?: EventDef };
type Growing = {
  def: CropDef;
  seed: Card;
  plantedTurn: number;
  /** Harvest window in absolute turns: the first run of harvest months after planting. */
  from: number;
  to: number;
  /** The matching harvest card has been taken from the tray onto this plot. */
  card: boolean;
  /** One 資材 at most. It stays until the vegetable leaves the plot or a pest is blocked. */
  material?: Card;
  pests: number;
  /** 連作 marker: -1 on every roll until compost removes it. */
  renzaku: boolean;
  picks: number;
};
type Plot = { crop?: Growing; lastFamily?: string; soil?: Card; acted: boolean };
type CropStats = { drawn: number; planted: number; picks: number; points: number; withered: number };
type Stats = {
  plants: number; rolls: number; successes: number; witherNoCard: number; witherFailed: number; materials: number; fetches: number; discards: number;
  idleMonths: number; blockedPests: number; pests: number; reshuffles: number; occupied: number; handMax: number; qualities: number[];
  actionsByMonth: number[]; crops: Record<string, CropStats>; lateCards: number; contested: number; companionRolls: number; materialRolls: number;
};
type Game = {
  level: Level; def: LevelDef; turn: number; lastTurn: number; deck: Card[]; discard: Card[]; hand: Card[]; plots: Plot[];
  weather?: { penalty: number; until: number }; fetched: number; score: number; rng: () => number; over: boolean; stats: Stats;
};

const monthOf = (turn: number) => ((turn - 1) % 12) + 1;
const companionSet = new Set(COMPANIONS.flatMap(([a, b]) => [`${a}+${b}`, `${b}+${a}`]));
const isCompanion = (a: string, b: string) => companionSet.has(`${a}+${b}`);

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let v = s;
    v = Math.imul(v ^ (v >>> 15), v | 1);
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(items: T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The harvest window of a crop planted at `turn`: the first run of harvest months that follows, within 11 months and before the game ends. */
export function windowFor(def: CropDef, turn: number, lastTurn: number): { from: number; to: number } | undefined {
  for (let t = turn + def.grow; t <= Math.min(turn + 11, lastTurn); t += 1) {
    if (!def.harvest.includes(monthOf(t))) continue;
    let to = t;
    while (to + 1 <= lastTurn && def.harvest.includes(monthOf(to + 1))) to += 1;
    return { from: t, to };
  }
  return undefined;
}

function createGame(seed: number, level: Level): Game {
  const def = LEVELS[level];
  const rng = makeRng(seed);
  let uid = 0;
  const cards: Card[] = [];
  for (const crop of CROPS) {
    if (level === "easy" && !crop.easy) continue;
    for (let i = 0; i < crop.copies; i += 1) cards.push({ uid: (uid += 1), crop });
  }
  for (const material of MATERIALS) {
    if (!material.levels.includes(level)) continue;
    for (let i = 0; i < material.copies; i += 1) cards.push({ uid: (uid += 1), material });
  }
  if (def.events) for (const event of EVENTS) for (let i = 0; i < event.copies; i += 1) cards.push({ uid: (uid += 1), event });
  const deck = shuffle(cards, rng);
  // Opening hand: the first cards of the pile that are not events, always including one easy vegetable that can be planted soon.
  const starter =
    deck.find((card) => card.crop && card.crop.difficulty <= 2 && card.crop.plant.includes(2)) ??
    deck.find((card) => card.crop && card.crop.difficulty <= 2 && card.crop.plant.includes(3));
  const hand: Card[] = starter ? [starter] : [];
  for (const card of deck) {
    if (hand.length >= SETTINGS.startingHand) break;
    if (!card.event && !hand.includes(card)) hand.push(card);
  }
  const stats: Stats = {
    plants: 0, rolls: 0, successes: 0, witherNoCard: 0, witherFailed: 0, materials: 0, fetches: 0, discards: 0, idleMonths: 0, blockedPests: 0, pests: 0,
    reshuffles: 0, occupied: 0, handMax: 0, qualities: [0, 0, 0], actionsByMonth: Array(12).fill(0), crops: {}, lateCards: 0, contested: 0,
    companionRolls: 0, materialRolls: 0,
  };
  for (const crop of CROPS) stats.crops[crop.name] = { drawn: 0, planted: 0, picks: 0, points: 0, withered: 0 };
  for (const card of hand) if (card.crop) stats.crops[card.crop.name].drawn += 1;
  return {
    level, def, turn: 1, lastTurn: def.years * 12, deck: deck.filter((card) => !hand.includes(card)), discard: [], hand,
    plots: Array.from({ length: SETTINGS.plots }, () => ({ acted: false })), fetched: 0, score: 0, rng, over: false, stats,
  };
}

function hasCompanion(game: Game, index: number, name: string): boolean {
  return [game.plots[index - 1], game.plots[index + 1]].some((plot) => plot?.crop && isCompanion(name, plot.crop.def.name));
}
/** 収穫値の補正: 相性+1, 資材+1, 害虫-1ずつ, 連作-1, 天候。 */
function modifier(game: Game, index: number): number {
  const crop = game.plots[index].crop!;
  return (hasCompanion(game, index, crop.def.name) ? 1 : 0) + (crop.material ? 1 : 0) - crop.pests - (crop.renzaku ? 1 : 0) - (game.weather?.penalty ?? 0);
}
/** -1 失敗, 0 良, 1 優, 2 秀 */
function quality(def: CropDef, total: number, guaranteed: boolean): number {
  const margin = total - def.difficulty;
  if (margin >= 3) return 2;
  if (margin === 2) return 1;
  if (margin === 1) return 0;
  return guaranteed ? 0 : -1;
}
function rollEV(def: CropDef, mod: number, guaranteed: boolean): number {
  let sum = 0;
  for (let die = 1; die <= 6; die += 1) {
    const q = quality(def, die + mod, guaranteed);
    if (q >= 0) sum += def.points[q];
  }
  return sum / 6;
}
function successProb(def: CropDef, mod: number, guaranteed: boolean): number {
  if (guaranteed) return 1;
  let n = 0;
  for (let die = 1; die <= 6; die += 1) if (die + mod > def.difficulty) n += 1;
  return n / 6;
}
/** Expected points from `tries` monthly rolls at a fixed modifier. */
function totalEV(def: CropDef, mod: number, tries: number, guaranteed: boolean): number {
  if (tries <= 0) return 0;
  const per = rollEV(def, mod, guaranteed);
  if (def.repeat) return per * tries;
  const p = successProb(def, mod, guaranteed);
  return p > 0 ? (per * (1 - (1 - p) ** tries)) / p : 0;
}

function clearPlot(game: Game, plot: Plot, withered: boolean) {
  const crop = plot.crop!;
  game.discard.push(crop.seed);
  if (crop.material) game.discard.push(crop.material);
  if (withered) {
    if (crop.card) game.stats.witherFailed += 1;
    else game.stats.witherNoCard += 1;
    game.stats.crops[crop.def.name].withered += 1;
  }
  plot.crop = undefined;
}

function drawOne(game: Game) {
  if (game.deck.length === 0) {
    if (game.discard.length === 0) return;
    game.deck = shuffle(game.discard, game.rng);
    game.discard = [];
    game.stats.reshuffles += 1;
  }
  const card = game.deck.shift()!;
  if (!card.event) {
    game.hand.push(card);
    if (card.crop) game.stats.crops[card.crop.name].drawn += 1;
    return;
  }
  // できごとは引いた瞬間に効果を出して捨て札へ。手札には入らない。
  game.discard.push(card);
  if (card.event.kind === "weather") {
    game.weather = { penalty: card.event.penalty, until: game.turn + card.event.months - 1 };
    return;
  }
  const growing = game.plots.filter((plot) => plot.crop).map((plot) => plot.crop!);
  const target =
    card.event.kind === "aphid"
      ? [...growing].sort((a, b) => b.def.difficulty - a.def.difficulty || a.plantedTurn - b.plantedTurn)[0]
      : [...growing].sort((a, b) => b.plantedTurn - a.plantedTurn)[0];
  if (!target) return;
  if (target.material?.material?.guard) {
    game.discard.push(target.material);
    target.material = undefined;
    game.stats.blockedPests += 1;
  } else {
    target.pests += 1;
    game.stats.pests += 1;
  }
}

function removeFromHand(game: Game, card: Card) {
  game.hand.splice(game.hand.indexOf(card), 1);
}
function act(game: Game, index: number) {
  game.plots[index].acted = true;
  game.stats.actionsByMonth[monthOf(game.turn) - 1] += 1;
}

function canPlant(game: Game, card: Card, index: number): boolean {
  const plot = game.plots[index];
  return Boolean(card.crop && !plot.crop && !plot.acted && card.crop.plant.includes(monthOf(game.turn)) && windowFor(card.crop, game.turn, game.lastTurn));
}
function plant(game: Game, card: Card, index: number) {
  const plot = game.plots[index];
  const def = card.crop!;
  const window = windowFor(def, game.turn, game.lastTurn)!;
  // たい肥を先に置いた区画: 連作にならず、たい肥はその野菜の資材になる。
  plot.crop = {
    def, seed: card, plantedTurn: game.turn, from: window.from, to: window.to, card: false, material: plot.soil, pests: 0,
    renzaku: plot.lastFamily === def.family && !plot.soil, picks: 0,
  };
  plot.soil = undefined;
  plot.lastFamily = def.family;
  removeFromHand(game, card);
  act(game, index);
  game.stats.plants += 1;
  game.stats.crops[def.name].planted += 1;
}
function canUseMaterial(game: Game, card: Card, index: number): boolean {
  const plot = game.plots[index];
  const material = card.material;
  if (!material || plot.acted) return false;
  if (material.kind === "ladybug") return Boolean(plot.crop && plot.crop.pests > 0);
  if (!plot.crop) return material.kind === "compost" && !plot.soil;
  if (material.kind === "compost") return false;
  if (plot.crop.material) return false;
  return !material.only || material.only.includes(plot.crop.def.name);
}
function useMaterial(game: Game, card: Card, index: number) {
  const plot = game.plots[index];
  const material = card.material!;
  removeFromHand(game, card);
  if (material.kind === "ladybug") {
    plot.crop!.pests = 0;
    game.discard.push(card);
  } else if (!plot.crop) {
    plot.soil = card;
  } else {
    plot.crop.material = card;
    if (material.kind === "compost") plot.crop.renzaku = false;
  }
  act(game, index);
  game.stats.materials += 1;
}
function fetch(game: Game, index: number) {
  const crop = game.plots[index].crop!;
  crop.card = true;
  game.fetched += 1;
  game.stats.fetches += 1;
  if (game.turn > crop.from) game.stats.lateCards += 1;
}
const canHarvest = (game: Game, index: number) => {
  const plot = game.plots[index];
  return Boolean(plot.crop && !plot.acted && plot.crop.card && game.turn >= plot.crop.from && game.turn <= plot.crop.to);
};
function harvest(game: Game, index: number) {
  const plot = game.plots[index];
  const crop = plot.crop!;
  const die = Math.floor(game.rng() * 6) + 1;
  const q = quality(crop.def, die + modifier(game, index), game.def.guaranteed);
  act(game, index);
  game.stats.rolls += 1;
  if (hasCompanion(game, index, crop.def.name)) game.stats.companionRolls += 1;
  if (crop.material) game.stats.materialRolls += 1;
  if (q < 0) return;
  game.score += crop.def.points[q];
  crop.picks += 1;
  game.stats.successes += 1;
  game.stats.qualities[q] += 1;
  const cs = game.stats.crops[crop.def.name];
  cs.picks += 1;
  cs.points += crop.def.points[q];
  if (!crop.def.repeat) clearPlot(game, plot, false);
}
function discardCard(game: Game, card: Card) {
  removeFromHand(game, card);
  game.discard.push(card);
  game.stats.discards += 1;
}
function endMonth(game: Game) {
  if (game.hand.length > SETTINGS.handLimit) throw new Error("hand over the limit");
  game.stats.occupied += game.plots.filter((plot) => plot.crop).length;
  for (const plot of game.plots) {
    if (plot.crop && game.turn >= plot.crop.to) clearPlot(game, plot, plot.crop.picks === 0);
    plot.acted = false;
  }
  if (game.weather && game.turn >= game.weather.until) game.weather = undefined;
  game.fetched = 0;
  if (game.turn >= game.lastTurn) {
    game.over = true;
    return;
  }
  game.turn += 1;
  for (let i = 0; i < SETTINGS.drawPerMonth; i += 1) drawOne(game);
}

// ---------------------------------------------------------------------------------------------
// Policies
// ---------------------------------------------------------------------------------------------
type Policy = "smart" | "naive" | "random";
const monthCost = (month: number) => (month === 12 || month <= 2 ? 0.1 : SETTINGS.rent);

function fetchCandidates(game: Game): number[] {
  return game.plots.flatMap((plot, index) => (plot.crop && !plot.crop.card ? [index] : []));
}
/**
 * Month in which a crop with this window would get its harvest card if cards are handed out
 * earliest-deadline-first at the monthly rate. undefined = it cannot be served before its window closes.
 */
function serviceMonth(game: Game, extra: { from: number; to: number }): number | undefined {
  const tasks = [
    ...game.plots.flatMap((plot) => (plot.crop && !plot.crop.card ? [{ to: plot.crop.to, extra: false }] : [])),
    { to: extra.to, extra: true },
  ];
  let found: number | undefined;
  for (let month = game.turn; tasks.length && month <= game.lastTurn; month += 1) {
    let slots = month === game.turn ? game.def.fetchPerMonth - game.fetched : game.def.fetchPerMonth;
    if (tasks.some((task) => task.to < month)) return undefined;
    while (slots > 0 && tasks.length) {
      const ready = [...tasks].sort((a, b) => a.to - b.to)[0];
      tasks.splice(tasks.indexOf(ready), 1);
      if (ready.extra) found = month;
      slots -= 1;
    }
  }
  return tasks.length ? undefined : found;
}
function plantValue(game: Game, def: CropDef, index: number): number {
  const window = windowFor(def, game.turn, game.lastTurn);
  if (!window) return -99;
  const plot = game.plots[index];
  const mod = (hasCompanion(game, index, def.name) ? 1 : 0) + (plot.soil ? 1 : 0) - (plot.lastFamily === def.family && !plot.soil ? 1 : 0);
  const served = serviceMonth(game, window);
  if (served === undefined) return -50;
  const start = Math.max(served, window.from);
  const tries = window.to - start + 1;
  const g = game.def.guaranteed;
  const p = successProb(def, mod, g);
  const end = def.repeat ? window.to : start + (p > 0 ? Math.min(tries - 1, (1 - p) / p) : tries - 1);
  let cost = 0;
  for (let t = game.turn; t <= end; t += 1) cost += monthCost(monthOf(t));
  // A 資材 will probably be available for it later, and a companion next door gains from it too.
  const w = SETTINGS.support;
  let value = (1 - w) * totalEV(def, mod, tries, g) + w * totalEV(def, mod + 1, tries, g);
  for (const other of [index - 1, index + 1]) {
    const neighbour = game.plots[other]?.crop;
    if (!neighbour || !isCompanion(def.name, neighbour.def.name) || hasCompanion(game, other, neighbour.def.name)) continue;
    const shared = Math.min(neighbour.to, window.to) - Math.max(neighbour.from, game.turn + 1) + 1;
    const m = modifier(game, other);
    value += totalEV(neighbour.def, m + 1, shared, g) - totalEV(neighbour.def, m, shared, g);
  }
  return value - cost;
}
function keepValue(game: Game, card: Card): number {
  if (card.crop) {
    const def = card.crop;
    let wait = 99;
    for (let t = 0; t < 12; t += 1) if (def.plant.includes(monthOf(game.turn + t))) { wait = t; break; }
    const window = game.turn + wait <= game.lastTurn ? windowFor(def, game.turn + wait, game.lastTurn) : undefined;
    if (!window) return -5;
    const base = totalEV(def, 0, window.to - window.from + 1, game.def.guaranteed) + 1;
    const time = wait === 0 ? 1 : wait === 1 ? 0.9 : wait === 2 ? 0.75 : wait === 3 ? 0.6 : wait <= 6 ? 0.35 : 0.15;
    const copies = game.hand.filter((other) => other !== card && other.crop === def).length;
    return base * time - copies * 0.7;
  }
  const material = card.material!;
  if (material.kind === "ladybug") return game.plots.some((plot) => (plot.crop?.pests ?? 0) > 0) ? 5 : 1.5;
  const usable = !material.only || game.plots.some((plot) => plot.crop && material.only!.includes(plot.crop.def.name)) || game.hand.some((other) => other.crop && material.only!.includes(other.crop.name));
  const same = game.hand.filter((other) => other.material && other.material.kind !== "ladybug" && other.uid < card.uid).length;
  return (usable ? [3.5, 2.5, 1.5, 0.5][Math.min(3, same)] : 0.3) + (material.kind === "compost" && game.plots.some((plot) => plot.crop?.renzaku) ? 2 : 0);
}

type Action = { value: number; run: () => void };
function smartActions(game: Game): Action[] {
  const actions: Action[] = [];
  const g = game.def.guaranteed;
  game.plots.forEach((plot, index) => {
    if (plot.acted) return;
    const crop = plot.crop;
    if (!crop) {
      const seen = new Set<string>();
      for (const card of game.hand) {
        if (!card.crop || seen.has(card.crop.name) || !canPlant(game, card, index)) continue;
        seen.add(card.crop.name);
        actions.push({ value: plantValue(game, card.crop, index), run: () => plant(game, card, index) });
      }
      const compost = game.hand.find((card) => card.material?.kind === "compost");
      if (compost && !plot.soil) {
        const soon = (card: Card) => Boolean(card.crop && [0, 1, 2, 3].some((d) => card.crop!.plant.includes(monthOf(game.turn + d))));
        const repeatRisk = game.hand.some((card) => soon(card) && card.crop!.family === plot.lastFamily);
        actions.push({ value: 0.6 + (repeatRisk ? 1 : 0), run: () => useMaterial(game, compost, index) });
      }
      return;
    }
    const mod = modifier(game, index);
    // What the rest of this vegetable's window is worth if the plot does nothing this month.
    const weatherEnds = game.weather && game.weather.until <= game.turn ? game.weather.penalty : 0;
    const later = mod + weatherEnds;
    const triesAfter = crop.card || fetchCandidates(game).includes(index) ? crop.to - Math.max(crop.from, game.turn + 1) + 1 : 0;
    const idle = totalEV(crop.def, later, triesAfter, g);
    if (canHarvest(game, index)) {
      const now = rollEV(crop.def, mod, g);
      const total = crop.def.repeat ? now + idle : now + (1 - successProb(crop.def, mod, g)) * idle;
      actions.push({ value: total - idle + 0.001, run: () => harvest(game, index) });
    }
    const seenMaterial = new Set<string>();
    for (const card of game.hand) {
      const material = card.material;
      if (!material || seenMaterial.has(material.name) || !canUseMaterial(game, card, index)) continue;
      seenMaterial.add(material.name);
      let after = later;
      if (material.kind === "ladybug") after += crop.pests;
      else after += 1 + (material.kind === "compost" && crop.renzaku ? 1 : 0);
      // Prefer the specialised card when several would do; keep 虫よけ for when pests exist.
      const tie = (material.only ? 0.03 : 0) + (material.guard === game.def.events ? 0.02 : 0) - (material.kind === "compost" && !crop.renzaku ? 0.02 : 0);
      actions.push({ value: totalEV(crop.def, after, triesAfter, g) - idle + tie, run: () => useMaterial(game, card, index) });
    }
  });
  return actions;
}
function smartFetch(game: Game) {
  while (game.fetched < game.def.fetchPerMonth) {
    const candidates = fetchCandidates(game);
    if (!candidates.length) return;
    const loss = (index: number) => {
      const crop = game.plots[index].crop!;
      const mod = modifier(game, index);
      const start = Math.max(crop.from, game.turn);
      const tries = crop.to - start + 1;
      const g = game.def.guaranteed;
      return (totalEV(crop.def, mod, tries, g) - totalEV(crop.def, mod, tries - 1, g) + 0.01 * (crop.to - start)) / (1 + start - game.turn);
    };
    fetch(game, candidates.sort((a, b) => loss(b) - loss(a))[0]);
  }
}

function playMonth(game: Game, policy: Policy) {
  const before = game.stats.actionsByMonth[monthOf(game.turn) - 1];
  const empty = game.plots.filter((plot) => !plot.crop).length;
  const plantable = game.hand.filter((card) => card.crop && card.crop.plant.includes(monthOf(game.turn)) && windowFor(card.crop, game.turn, game.lastTurn)).length;
  if (plantable > empty) game.stats.contested += 1;
  if (policy === "smart") {
    smartFetch(game);
    for (;;) {
      const best = smartActions(game).sort((a, b) => b.value - a.value)[0];
      if (!best || best.value <= 0) break;
      best.run();
      smartFetch(game);
    }
  } else if (policy === "naive") {
    const fetchNaive = () => {
      while (game.fetched < game.def.fetchPerMonth) {
        const candidates = fetchCandidates(game);
        if (!candidates.length) return;
        fetch(game, candidates.find((index) => game.turn >= game.plots[index].crop!.from) ?? candidates[0]);
      }
    };
    fetchNaive();
    game.plots.forEach((plot, index) => {
      if (plot.acted) return;
      if (plot.crop) {
        if (canHarvest(game, index)) harvest(game, index);
        else {
          const card = game.hand.find((item) => item.material && canUseMaterial(game, item, index));
          if (card) useMaterial(game, card, index);
        }
      } else {
        const card = game.hand.find((item) => canPlant(game, item, index));
        if (card) plant(game, card, index);
        else {
          const compost = game.hand.find((item) => item.material && canUseMaterial(game, item, index));
          if (compost) useMaterial(game, compost, index);
        }
      }
    });
    fetchNaive();
  } else {
    for (;;) {
      const options: (() => void)[] = [];
      if (game.fetched < game.def.fetchPerMonth) for (const index of fetchCandidates(game)) options.push(() => fetch(game, index));
      game.plots.forEach((plot, index) => {
        if (plot.acted) return;
        if (canHarvest(game, index)) options.push(() => harvest(game, index));
        for (const card of game.hand) {
          if (card.crop && canPlant(game, card, index)) options.push(() => plant(game, card, index));
          if (card.material && canUseMaterial(game, card, index)) options.push(() => useMaterial(game, card, index));
        }
      });
      if (!options.length) break;
      options[Math.floor(game.rng() * options.length)]();
    }
  }
  if (game.stats.actionsByMonth[monthOf(game.turn) - 1] === before) game.stats.idleMonths += 1;
  game.stats.handMax = Math.max(game.stats.handMax, game.hand.length);
  while (game.hand.length > SETTINGS.handLimit) {
    let victim: Card;
    if (policy === "smart") victim = [...game.hand].sort((a, b) => keepValue(game, a) - keepValue(game, b))[0];
    else if (policy === "naive") victim = game.hand[game.hand.length - 1];
    else victim = game.hand[Math.floor(game.rng() * game.hand.length)];
    discardCard(game, victim);
  }
  endMonth(game);
}

function playGame(seed: number, level: Level, policy: Policy): Game {
  const game = createGame(seed, level);
  while (!game.over) playMonth(game, policy);
  return game;
}

// ---------------------------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------------------------
const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
const pct = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
const r = (value: number, digits = 2) => Number(value.toFixed(digits));

const GAMES = Number(process.argv[2] ?? 1000);
const levels = (process.argv[3]?.split(",") ?? ["easy", "normal", "hard"]) as Level[];
let policies: Policy[] = ["smart", "naive", "random"];
for (const pair of process.argv.slice(4)) {
  // Overrides such as rent=1 or points.ナス=5,7,9
  const [key, value] = pair.split("=");
  if (key === "only") policies = value.split(",") as Policy[];
  else if (key.startsWith("points.")) CROPS.find((crop) => crop.name === key.slice(7))!.points = value.split(",").map(Number) as [number, number, number];
  else if (key.startsWith("fetch.")) LEVELS[key.slice(6) as Level].fetchPerMonth = Number(value);
  else (SETTINGS as Record<string, number>)[key] = Number(value);
}
const out: Record<string, unknown> = {};
for (const level of levels) {
  const row: Record<string, unknown> = {};
  for (const policy of policies) {
    const games = Array.from({ length: GAMES }, (_, index) => playGame(1000 + index * 7919, level, policy));
    const years = LEVELS[level].years;
    const months = years * 12;
    const scores = games.map((game) => game.score).sort((a, b) => a - b);
    const m = mean(scores);
    const sum = (pick: (stats: Stats) => number) => mean(games.map((game) => pick(game.stats)));
    const plants = Math.max(1e-9, sum((s) => s.plants));
    const rolls = Math.max(1e-9, sum((s) => s.rolls));
    row[policy] = {
      score: r(m), sd: r(Math.sqrt(mean(scores.map((value) => (value - m) ** 2)))), p05: pct(scores, 0.05), p10: pct(scores, 0.1), p25: pct(scores, 0.25),
      median: pct(scores, 0.5), p75: pct(scores, 0.75), p90: pct(scores, 0.9), p95: pct(scores, 0.95), perYear: r(m / years),
      plantsPerYear: r(sum((s) => s.plants) / years), picksPerYear: r(sum((s) => s.successes) / years), rollsPerYear: r(sum((s) => s.rolls) / years),
      materialsPerYear: r(sum((s) => s.materials) / years), discardsPerYear: r(sum((s) => s.discards) / years),
      witherNoCard: r(sum((s) => s.witherNoCard) / plants, 3), witherFailed: r(sum((s) => s.witherFailed) / plants, 3),
      lateCardShare: r(sum((s) => s.lateCards) / Math.max(1e-9, sum((s) => s.fetches)), 3),
      idleMonths: r(sum((s) => s.idleMonths) / months, 3), contested: r(sum((s) => s.contested) / months, 3), occupancy: r(sum((s) => s.occupied) / (months * SETTINGS.plots), 3),
      actionsPerMonth: r(sum((s) => s.actionsByMonth.reduce((a, b) => a + b, 0)) / months),
      companionRolls: r(sum((s) => s.companionRolls) / rolls, 3), materialRolls: r(sum((s) => s.materialRolls) / rolls, 3),
      qualities: [0, 1, 2].map((q) => r(sum((s) => s.qualities[q]) / years)), pestsPerYear: r(sum((s) => s.pests) / years), blockedPerYear: r(sum((s) => s.blockedPests) / years),
      reshuffles: r(sum((s) => s.reshuffles)), handMax: r(sum((s) => s.handMax)),
      actionsByMonth: Array.from({ length: 12 }, (_, month) => r(sum((s) => s.actionsByMonth[month]) / years)),
      crops: Object.fromEntries(
        CROPS.filter((crop) => level !== "easy" || crop.easy).map((crop) => {
          const pick = (key: keyof CropStats) => mean(games.map((game) => game.stats.crops[crop.name][key])) / years;
          return [crop.name, { drawn: r(pick("drawn")), planted: r(pick("planted")), use: r(pick("planted") / Math.max(1e-9, pick("drawn")), 2), picks: r(pick("picks")), points: r(pick("points")), withered: r(pick("withered")) }];
        }),
      ),
    };
  }
  out[level] = row;
}
console.log(JSON.stringify(out));
