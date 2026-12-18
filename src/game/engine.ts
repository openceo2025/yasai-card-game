// Rules v2.0 engine (docs/rules-v2.0.md). Pure functions over a JSON-serialisable state; dice come from the seeded RandomState.
import {
  cardDefsForLevel,
  expandDeck,
  formatMonthRanges,
  harvestDefsForLevel,
  isCompanionCrop,
  isEventCard,
  isPlantCard,
  materialHarvestBonus,
  LEVELS,
  QUALITIES,
  type Card,
  type Family,
  type Level,
  type Quality,
  type Rank,
} from "./cards";
import { createRandomState, nextRandom, shuffleWithState, type RandomState } from "./random";

export const GAME_SCHEMA_VERSION = 5;
export const PLOT_COUNT = 4;
export const LAST_MONTH = 12;
export const STARTING_HAND_SIZE = 5;
export const MONTHLY_DRAW_COUNT = 2;
export const HAND_LIMIT = 7;
export const STARTER_CROP = "ホウレンソウ";

export type CropSlot = {
  /** The seed or seedling card. */
  plant: Card;
  plantedTurn: number;
  /** First turn of the harvest window. */
  windowFrom: number;
  /** Last turn of the harvest window (inclusive). */
  windowTo: number;
  /** The matching harvest card taken from the tray: the pair is complete. */
  harvestCard?: Card;
  /** At most one 資材 (compost from soil preparation also ends up here). */
  material?: Card;
  pests: Card[];
  /** 連作: −1 on every roll. */
  renzaku: boolean;
  /** Successful harvests so far. */
  picks: number;
};

export type Plot = {
  crop?: CropSlot;
  /** 前作: the seed/seedling card of the last vegetable that left this plot. Discarded when the next one is planted. */
  previous?: Card;
  /** 牛糞たい肥 placed on the empty plot (土づくり). */
  soil?: Card;
};

export type ActiveWeather = { card: Card; penalty: number; untilTurn: number };

export type HarvestRecord = {
  crop: string;
  quality: Quality;
  points: number;
  year: number;
  month: number;
  plotIndex: number;
  /** 1 for the first successful harvest of that vegetable, 2 for the second, ... */
  pick: number;
  die: number;
  modifier: number;
};

export type WitherRecord = { crop: string; year: number; month: number; plotIndex: number };

export type LastRoll = {
  plotIndex: number;
  crop: string;
  die: number;
  modifier: number;
  total: number;
  difficulty: number;
  quality?: Quality;
  success: boolean;
  points: number;
  guaranteed: boolean;
};

export type GameState = {
  schemaVersion: typeof GAME_SCHEMA_VERSION;
  gameId: string;
  level: Level;
  year: number;
  years: number;
  month: number;
  deck: Card[];
  hand: Card[];
  discard: Card[];
  /** 収穫カード置き場: harvest cards not in use. */
  tray: Card[];
  plots: Plot[];
  /** Whether each plot has used its action this month. */
  plotActed: boolean[];
  /** Harvest cards taken from the tray this month. */
  fetched: number;
  weather?: ActiveWeather;
  harvests: HarvestRecord[];
  withered: WitherRecord[];
  lastRoll?: LastRoll;
  gameOver: boolean;
  randomState: RandomState;
};

export type GameMove =
  | { kind: "plant"; cardId: string; plotIndex: number }
  | { kind: "material"; cardId: string; plotIndex: number }
  | { kind: "take"; plotIndex: number }
  | { kind: "harvest"; plotIndex: number }
  | { kind: "discard"; cardId: string };

export type HarvestModifierBreakdown = {
  companion: { value: number; with: string[] };
  material: { value: number; name?: string };
  pests: { value: number; names: string[] };
  renzaku: { value: number };
  weather: { value: number; name?: string };
  total: number;
};

export type HarvestOdds = { success: number; 秀: number; 優: number; 良: number; fail: number };

export type TransitionEvent =
  | { type: "planted"; plotIndex: number; card: Card; windowFrom: number; windowTo: number; renzaku: boolean; soil: boolean }
  | { type: "material"; plotIndex: number; card: Card }
  | { type: "soil"; plotIndex: number; card: Card }
  | { type: "ladybug"; plotIndex: number; card: Card; removed: Card[] }
  | { type: "took"; plotIndex: number; card: Card }
  | {
      type: "harvest";
      plotIndex: number;
      plant: Card;
      harvestCard: Card;
      roll: LastRoll;
      breakdown: HarvestModifierBreakdown;
      record?: HarvestRecord;
      cleared: boolean;
      repeat: boolean;
      windowTo: number;
    }
  | { type: "discarded"; card: Card }
  | { type: "drawn"; card: Card }
  | { type: "pest"; card: Card; plotIndex: number; crop: string; blockedBy?: Card }
  | { type: "pestNoTarget"; card: Card }
  | { type: "weather"; card: Card; replaced?: Card }
  | { type: "weatherEnded"; card: Card }
  | { type: "finished"; plotIndex: number; crop: string; picks: number }
  | { type: "withered"; plotIndex: number; crop: string; plant: Card }
  | { type: "reshuffled"; count: number }
  | { type: "newYear"; year: number }
  | { type: "gameOver"; score: number };

export type GameTransition = { state: GameState; messages: string[]; events: TransitionEvent[]; error?: string };
export type CardAvailability = { playable: boolean; message: string };

export type PlotStage = "sprout" | "growing" | "ready" | "lastChance";

export type PlotInfo = {
  plotIndex: number;
  acted: boolean;
  previous?: { crop: string; family: Family };
  soil: boolean;
  crop?: {
    name: string;
    family: Family;
    kind: "seed" | "seedling";
    repeat: boolean;
    difficulty: number;
    plantedTurn: number;
    windowFrom: number;
    windowTo: number;
    stage: PlotStage;
    monthsToWindow: number;
    windowLabel: string;
    plant: Card;
    harvestCard?: Card;
    material?: Card;
    pests: Card[];
    renzaku: boolean;
    picks: number;
    companionWith: string[];
  };
  take: { ok: boolean; reason?: string };
  harvest: { ok: boolean; reason?: string; odds?: HarvestOdds; breakdown?: HarvestModifierBreakdown };
};

// ---------------------------------------------------------------------------------------------
// Turns and harvest windows
// ---------------------------------------------------------------------------------------------

export function monthOfTurn(turn: number): number {
  return ((turn - 1) % 12) + 1;
}

export function yearOfTurn(turn: number): number {
  return Math.floor((turn - 1) / 12) + 1;
}

export function currentTurn(state: Pick<GameState, "year" | "month">): number {
  return (state.year - 1) * 12 + state.month;
}

export function lastTurn(state: Pick<GameState, "years">): number {
  return state.years * 12;
}

/**
 * The harvest window of a vegetable planted at `plantedTurn`: from (planting + growMonths) on, the first run of
 * harvest months, within 11 months of planting and before the game ends. undefined = it cannot be planted.
 */
export function harvestWindow(
  def: { growMonths?: number; harvestMonths?: readonly number[] },
  plantedTurn: number,
  finalTurn: number,
): { from: number; to: number } | undefined {
  const months = def.harvestMonths ?? [];
  for (let turn = plantedTurn + (def.growMonths ?? 1); turn <= Math.min(plantedTurn + 11, finalTurn); turn += 1) {
    if (!months.includes(monthOfTurn(turn))) continue;
    let to = turn;
    while (to + 1 <= finalTurn && months.includes(monthOfTurn(to + 1))) to += 1;
    return { from: turn, to };
  }
  return undefined;
}

/** "7〜9月" this year, "来年の5〜6月" or "3年目の5〜6月" otherwise. */
export function windowLabel(state: Pick<GameState, "year">, from: number, to: number): string {
  const range = from === to ? `${monthOfTurn(from)}月` : `${monthOfTurn(from)}〜${monthOfTurn(to)}月`;
  const year = yearOfTurn(from);
  if (year === state.year) return range;
  return year === state.year + 1 ? `来年の${range}` : `${year}年目の${range}`;
}

// ---------------------------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------------------------

export function createGame(options: { seed: number; gameId?: string; level?: Level }): GameState {
  const initialRandomState = createRandomState(options.seed);
  const gameId = options.gameId ?? `game-${initialRandomState}`;
  const level = options.level ?? "normal";
  const withGame = (card: Card): Card => ({ ...card, instanceId: `${gameId}-${card.instanceId}` });
  const shuffled = shuffleWithState(expandDeck(cardDefsForLevel(level)).map(withGame), initialRandomState);
  const { hand, deck } = dealStartingHand(shuffled.items);
  return {
    schemaVersion: GAME_SCHEMA_VERSION,
    gameId,
    level,
    year: 1,
    years: LEVELS[level].years,
    month: 1,
    deck,
    hand,
    discard: [],
    tray: expandDeck(harvestDefsForLevel(level)).map(withGame),
    plots: Array.from({ length: PLOT_COUNT }, () => ({})),
    plotActed: Array.from({ length: PLOT_COUNT }, () => false),
    fetched: 0,
    harvests: [],
    withered: [],
    gameOver: false,
    randomState: shuffled.state,
  };
}

/** The first ホウレンソウ in the pile plus the first non-event cards from the top; skipped events stay where they were. */
function dealStartingHand(cards: readonly Card[]): { hand: Card[]; deck: Card[] } {
  const starter = cards.find((card) => isPlantCard(card) && card.crop === STARTER_CROP);
  const taken = new Set<string>(starter ? [starter.instanceId] : []);
  const hand: Card[] = starter ? [starter] : [];
  for (const card of cards) {
    if (hand.length >= STARTING_HAND_SIZE) break;
    if (isEventCard(card) || taken.has(card.instanceId)) continue;
    hand.push(card);
    taken.add(card.instanceId);
  }
  return { hand, deck: cards.filter((card) => !taken.has(card.instanceId)) };
}

// ---------------------------------------------------------------------------------------------
// Legality
// ---------------------------------------------------------------------------------------------

const ACTED = "この区画は今月もう使った";

function plantError(state: GameState, card: Card, plotIndex: number): string | undefined {
  const plot = state.plots[plotIndex];
  if (!plot) return "その区画はない";
  if (!card.plantMonths?.includes(state.month)) return `植えどきは${formatMonthRanges(card.plantMonths)}`;
  if (plot.crop) return "この区画には野菜が育っている";
  if (state.plotActed[plotIndex]) return ACTED;
  if (!harvestWindow(card, currentTurn(state), lastTurn(state))) return "ゲームが終わるまでに収穫期間が来ない";
  return undefined;
}

function materialError(state: GameState, card: Card, plotIndex: number): string | undefined {
  const plot = state.plots[plotIndex];
  if (!plot) return "その区画はない";
  const crop = plot.crop;
  if (card.material === "compost") {
    if (crop) return "空いている区画にだけ使える（土づくり）";
    if (plot.soil) return "もう土づくりしてある";
  } else if (card.material === "ladybug") {
    if (!crop) return "育てている野菜がない";
    if (!crop.pests.length) return "害虫がついた野菜がない";
  } else {
    if (!crop) return "育てている野菜がない";
    if (crop.material) return "資材はもうついている";
    if (card.only && !card.only.includes(crop.plant.crop ?? "")) return `${card.name}は${card.only.join("・")}だけ`;
  }
  if (state.plotActed[plotIndex]) return ACTED;
  return undefined;
}

function takeError(state: GameState, plotIndex: number): string | undefined {
  const crop = state.plots[plotIndex]?.crop;
  if (!crop) return "育てている野菜がない";
  if (crop.harvestCard) return "収穫カードはもうある";
  const limit = LEVELS[state.level].fetchPerMonth;
  if (state.fetched >= limit) return limit > 1 ? `今月はもう${limit}枚取った` : "今月はもう取った（来月また取れる）";
  if (!state.tray.some((card) => card.crop === crop.plant.crop)) return "置き場に収穫カードがない";
  return undefined;
}

function harvestError(state: GameState, plotIndex: number): string | undefined {
  const crop = state.plots[plotIndex]?.crop;
  if (!crop) return "育てている野菜がない";
  const turn = currentTurn(state);
  if (turn < crop.windowFrom) return `収穫期間は${windowLabel(state, crop.windowFrom, crop.windowTo)}（あと${crop.windowFrom - turn}か月）`;
  if (turn > crop.windowTo) return "収穫期間が終わった";
  if (!crop.harvestCard) return "収穫カードがまだない（置き場から取ろう）";
  if (state.plotActed[plotIndex]) return ACTED;
  return undefined;
}

export function getMoveError(state: GameState, move: GameMove): string | undefined {
  if (state.gameOver) return "ゲームは終了している";
  if (move.kind === "take") return takeError(state, move.plotIndex);
  if (move.kind === "harvest") return harvestError(state, move.plotIndex);
  const card = state.hand.find((item) => item.instanceId === move.cardId);
  if (!card) return "そのカードは手札にない";
  if (move.kind === "discard") return undefined;
  if (move.kind === "plant") return isPlantCard(card) ? plantError(state, card, move.plotIndex) : "植えられるのは種・苗カードだけ";
  return card.type === "material" ? materialError(state, card, move.plotIndex) : "資材カードではない";
}

function plotIndexes(): number[] {
  return Array.from({ length: PLOT_COUNT }, (_, index) => index);
}

export function getMovesForCard(state: GameState, cardId: string): GameMove[] {
  const card = state.hand.find((item) => item.instanceId === cardId);
  if (!card || state.gameOver) return [];
  const kind = isPlantCard(card) ? "plant" : card.type === "material" ? "material" : undefined;
  if (!kind) return [];
  return plotIndexes().flatMap((plotIndex) => {
    const move: GameMove = { kind, cardId, plotIndex };
    return getMoveError(state, move) ? [] : [move];
  });
}

/** Every move that is legal now. `discard` is always included for each hand card. */
export function getLegalMoves(state: GameState): GameMove[] {
  if (state.gameOver) return [];
  const moves: GameMove[] = [];
  const seen = new Set<string>();
  for (const card of state.hand) {
    // Identical cards give identical moves; list each card id once per definition to keep the list short.
    if (seen.has(card.id)) continue;
    seen.add(card.id);
    moves.push(...getMovesForCard(state, card.instanceId));
  }
  for (const plotIndex of plotIndexes()) {
    if (!takeError(state, plotIndex)) moves.push({ kind: "take", plotIndex });
    if (!harvestError(state, plotIndex)) moves.push({ kind: "harvest", plotIndex });
  }
  for (const card of state.hand) moves.push({ kind: "discard", cardId: card.instanceId });
  return moves;
}

export function getCardAvailability(state: GameState, cardId: string): CardAvailability {
  const card = state.hand.find((item) => item.instanceId === cardId);
  if (!card) return { playable: false, message: "手札にない" };
  if (state.gameOver) return { playable: false, message: "ゲームは終了している" };
  if (getMovesForCard(state, cardId).length) {
    return { playable: true, message: isPlantCard(card) ? "植える区画を選ぼう" : "使う区画を選ぼう" };
  }
  if (isPlantCard(card)) {
    if (!card.plantMonths?.includes(state.month)) return { playable: false, message: `植えどきは${formatMonthRanges(card.plantMonths)}` };
    if (!harvestWindow(card, currentTurn(state), lastTurn(state))) return { playable: false, message: "ゲームが終わるまでに収穫期間が来ない" };
    const empty = plotIndexes().filter((index) => !state.plots[index].crop);
    return { playable: false, message: empty.length ? "空いている区画は今月もう使った" : "空いている区画がない" };
  }
  if (card.type !== "material") return { playable: false, message: "使えないカード" };
  const errors = plotIndexes().map((index) => materialError(state, card, index) ?? "");
  if (card.material === "compost") {
    return { playable: false, message: state.plots.some((plot) => !plot.crop && !plot.soil) ? "空いている区画は今月もう使った" : "空いている区画がない" };
  }
  if (card.material === "ladybug") return { playable: false, message: errors.includes(ACTED) ? ACTED : "害虫がついた野菜がない" };
  if (!state.plots.some((plot) => plot.crop)) return { playable: false, message: "育てている野菜がない" };
  const restricted = errors.find((error) => error.endsWith("だけ"));
  if (restricted) return { playable: false, message: restricted };
  if (errors.includes(ACTED)) return { playable: false, message: ACTED };
  return { playable: false, message: "資材はもうついている" };
}

export function handOverflow(state: Pick<GameState, "hand">): number {
  return Math.max(0, state.hand.length - HAND_LIMIT);
}

export function plotActionUsed(state: GameState, plotIndex: number): boolean {
  return Boolean(state.plotActed[plotIndex]);
}

// ---------------------------------------------------------------------------------------------
// Harvest maths
// ---------------------------------------------------------------------------------------------

export function qualityFromMargin(margin: number): Quality | undefined {
  if (margin >= 3) return "秀";
  if (margin === 2) return "優";
  if (margin === 1) return "良";
  return undefined;
}

export function harvestPointsFor(card: Pick<Card, "harvestPoints">, quality: Quality): number {
  return card.harvestPoints?.[QUALITIES.indexOf(quality)] ?? 0;
}

export function getHarvestModifierBreakdown(state: GameState, plotIndex: number): HarvestModifierBreakdown {
  const crop = state.plots[plotIndex]?.crop;
  const name = crop?.plant.crop ?? "";
  const companions = crop
    ? [plotIndex - 1, plotIndex + 1].flatMap((index) => {
        const other = state.plots[index]?.crop?.plant.crop;
        return other && isCompanionCrop(name, other) ? [other] : [];
      })
    : [];
  const companion = { value: companions.length ? 1 : 0, with: companions };
  const material = crop?.material ? { value: materialHarvestBonus(crop.material, crop.picks), name: crop.material.name } : { value: 0 };
  const pests = { value: -(crop?.pests.length ?? 0), names: crop?.pests.map((card) => card.name) ?? [] };
  const renzaku = { value: crop?.renzaku ? -1 : 0 };
  const weather = crop && state.weather ? { value: -state.weather.penalty, name: state.weather.card.name } : { value: 0 };
  return { companion, material, pests, renzaku, weather, total: companion.value + material.value + pests.value + renzaku.value + weather.value };
}

export function getHarvestModifier(state: GameState, plotIndex: number): number {
  return getHarvestModifierBreakdown(state, plotIndex).total;
}

export function getHarvestOdds(state: GameState, plotIndex: number): HarvestOdds {
  const crop = state.plots[plotIndex]?.crop;
  if (!crop) return { success: 0, 秀: 0, 優: 0, 良: 0, fail: 1 };
  const modifier = getHarvestModifier(state, plotIndex);
  const guaranteed = LEVELS[state.level].guaranteedHarvest;
  const counts = { 秀: 0, 優: 0, 良: 0, fail: 0 };
  for (let die = 1; die <= 6; die += 1) {
    const quality = qualityFromMargin(die + modifier - (crop.plant.difficulty ?? 0)) ?? (guaranteed ? "良" : undefined);
    if (quality) counts[quality] += 1;
    else counts.fail += 1;
  }
  return { success: (6 - counts.fail) / 6, 秀: counts.秀 / 6, 優: counts.優 / 6, 良: counts.良 / 6, fail: counts.fail / 6 };
}

export function getPlotInfo(state: GameState, plotIndex: number): PlotInfo {
  const plot = state.plots[plotIndex];
  const turn = currentTurn(state);
  const crop = plot.crop;
  const takeReason = takeError(state, plotIndex);
  const harvestReason = harvestError(state, plotIndex);
  const info: PlotInfo = {
    plotIndex,
    acted: plotActionUsed(state, plotIndex),
    soil: Boolean(plot.soil),
    take: takeReason ? { ok: false, reason: takeReason } : { ok: true },
    harvest: harvestReason ? { ok: false, reason: harvestReason } : { ok: true },
  };
  if (plot.previous?.crop && plot.previous.family) info.previous = { crop: plot.previous.crop, family: plot.previous.family };
  if (crop) {
    const breakdown = getHarvestModifierBreakdown(state, plotIndex);
    const stage: PlotStage = crop.plantedTurn === turn ? "sprout" : turn < crop.windowFrom ? "growing" : turn >= crop.windowTo ? "lastChance" : "ready";
    info.crop = {
      name: crop.plant.crop ?? crop.plant.name,
      family: crop.plant.family ?? "ナス科",
      kind: crop.plant.type === "seed" ? "seed" : "seedling",
      repeat: Boolean(crop.plant.repeat),
      difficulty: crop.plant.difficulty ?? 0,
      plantedTurn: crop.plantedTurn,
      windowFrom: crop.windowFrom,
      windowTo: crop.windowTo,
      stage,
      monthsToWindow: Math.max(0, crop.windowFrom - turn),
      windowLabel: windowLabel(state, crop.windowFrom, crop.windowTo),
      plant: crop.plant,
      harvestCard: crop.harvestCard,
      material: crop.material,
      pests: crop.pests,
      renzaku: crop.renzaku,
      picks: crop.picks,
      companionWith: breakdown.companion.with,
    };
    if (crop.harvestCard && turn >= crop.windowFrom) {
      info.harvest = { ...info.harvest, odds: getHarvestOdds(state, plotIndex), breakdown };
    }
  }
  return info;
}

// ---------------------------------------------------------------------------------------------
// Moves
// ---------------------------------------------------------------------------------------------

/** Copy everything a move may change; cards themselves are never mutated. */
function draft(state: GameState): GameState {
  const next: GameState = {
    ...state,
    deck: [...state.deck],
    hand: [...state.hand],
    discard: [...state.discard],
    tray: [...state.tray],
    plots: state.plots.map((plot) => {
      const copy: Plot = { ...plot };
      if (plot.crop) copy.crop = { ...plot.crop, pests: [...plot.crop.pests] };
      return copy;
    }),
    plotActed: [...state.plotActed],
    harvests: [...state.harvests],
    withered: [...state.withered],
  };
  if (state.weather) next.weather = { ...state.weather };
  return next;
}

function takeFromHand(state: GameState, cardId: string): Card {
  const index = state.hand.findIndex((card) => card.instanceId === cardId);
  return state.hand.splice(index, 1)[0];
}

function plotLabel(plotIndex: number): string {
  return `区画${plotIndex + 1}`;
}

/** The vegetable leaves the plot: its card becomes 前作, the harvest card returns to the tray, the rest is discarded. */
function clearCrop(state: GameState, plotIndex: number): void {
  const plot = state.plots[plotIndex];
  const crop = plot.crop;
  if (!crop) return;
  if (crop.harvestCard) state.tray.push(crop.harvestCard);
  if (crop.material) state.discard.push(crop.material);
  state.discard.push(...crop.pests);
  if (plot.previous) state.discard.push(plot.previous);
  plot.previous = crop.plant;
  delete plot.crop;
}

export function applyGameMove(state: GameState, move: GameMove): GameTransition {
  const error = getMoveError(state, move);
  if (error) return { state, messages: [error], events: [], error };
  const next = draft(state);
  const messages: string[] = [];
  const events: TransitionEvent[] = [];
  const turn = currentTurn(next);

  if (move.kind === "discard") {
    const card = takeFromHand(next, move.cardId);
    next.discard.push(card);
    events.push({ type: "discarded", card });
    messages.push(`${card.name}を捨てた。`);
  } else if (move.kind === "plant") {
    const card = takeFromHand(next, move.cardId);
    const plot = next.plots[move.plotIndex];
    const window = harvestWindow(card, turn, lastTurn(next))!;
    const soil = plot.soil;
    const renzaku = !soil && Boolean(plot.previous) && plot.previous?.family === card.family;
    if (plot.previous) next.discard.push(plot.previous);
    delete plot.previous;
    delete plot.soil;
    const crop: CropSlot = { plant: card, plantedTurn: turn, windowFrom: window.from, windowTo: window.to, pests: [], renzaku, picks: 0 };
    if (soil) crop.material = soil;
    plot.crop = crop;
    next.plotActed[move.plotIndex] = true;
    events.push({ type: "planted", plotIndex: move.plotIndex, card, windowFrom: window.from, windowTo: window.to, renzaku, soil: Boolean(soil) });
    messages.push(
      `${card.name}を${plotLabel(move.plotIndex)}に植えた。収穫期間は${windowLabel(next, window.from, window.to)}。` +
        (renzaku ? `前作と同じ${card.family}なので連作（−1）。` : "") +
        (soil ? "土づくりのおかげで+1。" : ""),
    );
  } else if (move.kind === "material") {
    const card = takeFromHand(next, move.cardId);
    const plot = next.plots[move.plotIndex];
    if (card.material === "compost") {
      plot.soil = card;
      events.push({ type: "soil", plotIndex: move.plotIndex, card });
      messages.push(`${plotLabel(move.plotIndex)}を${card.name}で土づくりした。次に植える野菜は連作にならず+1。`);
    } else if (card.material === "ladybug") {
      const crop = plot.crop!;
      const removed = crop.pests;
      crop.pests = [];
      next.discard.push(...removed, card);
      events.push({ type: "ladybug", plotIndex: move.plotIndex, card, removed });
      messages.push(`${card.name}が${crop.plant.crop}の${removed.map((pest) => pest.name).join("・")}を食べてくれた。`);
    } else {
      const crop = plot.crop!;
      crop.material = card;
      events.push({ type: "material", plotIndex: move.plotIndex, card });
      messages.push(`${card.name}を${crop.plant.crop}に使った（+${materialHarvestBonus(card, crop.picks)}）。`);
    }
    next.plotActed[move.plotIndex] = true;
  } else if (move.kind === "take") {
    const crop = next.plots[move.plotIndex].crop!;
    const index = next.tray.findIndex((card) => card.crop === crop.plant.crop);
    const card = next.tray.splice(index, 1)[0];
    crop.harvestCard = card;
    next.fetched += 1;
    events.push({ type: "took", plotIndex: move.plotIndex, card });
    messages.push(`${crop.plant.crop}の収穫カードを置き場から取った。`);
  } else {
    const plotIndex = move.plotIndex;
    const crop = next.plots[plotIndex].crop!;
    const breakdown = getHarvestModifierBreakdown(state, plotIndex);
    const random = nextRandom(next.randomState);
    next.randomState = random.state;
    const die = Math.floor(random.value * 6) + 1;
    const difficulty = crop.plant.difficulty ?? 0;
    const total = die + breakdown.total;
    const guaranteed = LEVELS[next.level].guaranteedHarvest;
    const quality = qualityFromMargin(total - difficulty) ?? (guaranteed ? "良" : undefined);
    const points = quality ? harvestPointsFor(crop.plant, quality) : 0;
    const name = crop.plant.crop ?? crop.plant.name;
    const roll: LastRoll = { plotIndex, crop: name, die, modifier: breakdown.total, total, difficulty, success: Boolean(quality), points, guaranteed };
    if (quality) roll.quality = quality;
    next.lastRoll = roll;
    next.plotActed[plotIndex] = true;
    let record: HarvestRecord | undefined;
    if (quality) {
      crop.picks += 1;
      record = { crop: name, quality, points, year: next.year, month: next.month, plotIndex, pick: crop.picks, die, modifier: breakdown.total };
      next.harvests.push(record);
    }
    const repeat = Boolean(crop.plant.repeat);
    const cleared = Boolean(quality) && !repeat;
    const harvestCard = crop.harvestCard!;
    if (cleared) clearCrop(next, plotIndex);
    events.push({ type: "harvest", plotIndex, plant: crop.plant, harvestCard, roll, breakdown, ...(record ? { record } : {}), cleared, repeat, windowTo: crop.windowTo });
    const sum = `出目${die}${breakdown.total >= 0 ? "+" : ""}${breakdown.total}=${total}（難しさ${difficulty}）`;
    if (quality) {
      messages.push(
        `${name}を収穫！${sum}で「${quality}」${points}点。` +
          (repeat ? (turn < crop.windowTo ? "また来月もとれる。" : "今月で収穫期間はおしまい。") : ""),
      );
    } else {
      messages.push(`${name}の収穫は失敗…${sum}。` + (turn < crop.windowTo ? "来月また挑戦できる。" : "今月が最後のチャンスだった。"));
    }
  }
  return { state: next, messages, events };
}

// ---------------------------------------------------------------------------------------------
// Month end and drawing
// ---------------------------------------------------------------------------------------------

export function advanceMonth(state: GameState): GameTransition {
  if (state.gameOver) return { state, messages: ["ゲームは終了している"], events: [], error: "ゲームは終了している" };
  const overflow = handOverflow(state);
  if (overflow > 0) {
    const message = `手札は${HAND_LIMIT}枚まで。あと${overflow}枚すてよう`;
    return { state, messages: [message], events: [], error: message };
  }
  const next = draft(state);
  const messages: string[] = [];
  const events: TransitionEvent[] = [];
  const turn = currentTurn(next);

  next.plots.forEach((plot, plotIndex) => {
    const crop = plot.crop;
    if (!crop || turn < crop.windowTo) return;
    const name = crop.plant.crop ?? crop.plant.name;
    if (crop.picks === 0) {
      next.withered.push({ crop: name, year: next.year, month: next.month, plotIndex });
      events.push({ type: "withered", plotIndex, crop: name, plant: crop.plant });
      messages.push(`${name}は収穫できないまま収穫期間が終わり、枯れてしまった。`);
    } else {
      events.push({ type: "finished", plotIndex, crop: name, picks: crop.picks });
      messages.push(`${name}の収穫期間が終わった（${crop.picks}回収穫）。`);
    }
    clearCrop(next, plotIndex);
  });

  if (next.weather && turn >= next.weather.untilTurn) {
    const card = next.weather.card;
    next.discard.push(card);
    delete next.weather;
    events.push({ type: "weatherEnded", card });
    messages.push(`${card.name}がおさまった。`);
  }

  next.plotActed = next.plotActed.map(() => false);
  next.fetched = 0;

  if (turn >= lastTurn(next)) {
    next.gameOver = true;
    const score = scoreGame(next);
    events.push({ type: "gameOver", score });
    messages.push(`ゲーム終了！合計${score}点。`);
    return { state: next, messages, events };
  }

  if (next.month === LAST_MONTH) {
    next.month = 1;
    next.year += 1;
    events.push({ type: "newYear", year: next.year });
    messages.push(`${next.year}年目のはじまり。`);
  } else {
    next.month += 1;
  }
  for (let count = 0; count < MONTHLY_DRAW_COUNT; count += 1) drawOne(next, events, messages);
  return { state: next, messages, events };
}

function drawOne(state: GameState, events: TransitionEvent[], messages: string[]): void {
  if (!state.deck.length) {
    if (!state.discard.length) return;
    const shuffled = shuffleWithState(state.discard, state.randomState);
    state.deck = shuffled.items;
    state.randomState = shuffled.state;
    state.discard = [];
    events.push({ type: "reshuffled", count: state.deck.length });
    messages.push("山札がなくなったので、捨て札を混ぜて新しい山札にした。");
  }
  const card = state.deck.shift()!;
  if (!isEventCard(card)) {
    state.hand.push(card);
    events.push({ type: "drawn", card });
    return;
  }
  if (card.type === "weather") {
    const replaced = state.weather?.card;
    if (replaced) state.discard.push(replaced);
    state.weather = { card, penalty: card.penalty ?? 1, untilTurn: currentTurn(state) + (card.months ?? 1) - 1 };
    events.push({ type: "weather", card, ...(replaced ? { replaced } : {}) });
    messages.push(`${card.name}！${card.months && card.months > 1 ? "今月と来月" : "今月"}はすべての収穫が−${card.penalty}。`);
    return;
  }
  const growing = plotIndexes().filter((index) => state.plots[index].crop);
  const key = (index: number) => {
    const crop = state.plots[index].crop!;
    return card.event === "aphid" ? crop.plant.difficulty ?? 0 : crop.plantedTurn;
  };
  // Highest key wins; on a tie the upper plot (lower index) wins.
  const target = growing.reduce<number | undefined>((best, index) => (best === undefined || key(index) > key(best) ? index : best), undefined);
  if (target === undefined) {
    state.discard.push(card);
    events.push({ type: "pestNoTarget", card });
    messages.push(`${card.name}が来たけれど、育てている野菜がなかった。`);
    return;
  }
  const crop = state.plots[target].crop!;
  const name = crop.plant.crop ?? crop.plant.name;
  if (crop.material?.guard) {
    const guard = crop.material;
    delete crop.material;
    state.discard.push(guard, card);
    events.push({ type: "pest", card, plotIndex: target, crop: name, blockedBy: guard });
    messages.push(`${card.name}が${name}をねらったけれど、${guard.name}が守ってくれた（${guard.name}は捨て札へ）。`);
    return;
  }
  crop.pests.push(card);
  events.push({ type: "pest", card, plotIndex: target, crop: name });
  messages.push(`${card.name}が${name}（${plotLabel(target)}）についた。収穫−1。`);
}

// ---------------------------------------------------------------------------------------------
// Score and titles
// ---------------------------------------------------------------------------------------------

export function scoreGame(state: Pick<GameState, "harvests">): number {
  return state.harvests.reduce((sum, record) => sum + record.points, 0);
}

export function ranksFor(level: Level): readonly Rank[] {
  return LEVELS[level].ranks;
}

export function evaluateScore(total: number, level: Level): string {
  return [...ranksFor(level)].reverse().find((rank) => total >= rank.min)?.name ?? ranksFor(level)[0].name;
}
