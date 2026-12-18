// Balance simulator for rules v2.0. The three players only choose among legal engine moves; every rule runs in engine.ts.
// The policies are ports of tools/rule-lab/veglab.ts (smart = plans ahead, naive = plays whatever fits, random = random legal moves).
import { cropsForLevel, materialHarvestBonus, isCompanionCrop, isPlantCard, LEVELS, QUALITIES, type Card, type Level, type Quality } from "./cards";
import {
  advanceMonth,
  applyGameMove,
  createGame,
  currentTurn,
  getHarvestModifier,
  getMoveError,
  handOverflow,
  harvestPointsFor,
  harvestWindow,
  lastTurn,
  monthOfTurn,
  PLOT_COUNT,
  qualityFromMargin,
  scoreGame,
  type GameMove,
  type GameState,
} from "./engine";
import { createRandomState, nextRandom, type RandomState } from "./random";

export type AiStyle = "smart" | "naive" | "random";
export const AI_STYLES: readonly AiStyle[] = ["smart", "naive", "random"];
export type SimulationOptions = { games?: number; seed?: number; ai?: AiStyle; level?: Level };
export type ScoreStats = { mean: number; sd: number; min: number; p05: number; p10: number; p25: number; median: number; p75: number; p90: number; p95: number; max: number };
export type SimulationSummary = {
  level: Level;
  ai: AiStyle;
  games: number;
  seed: number;
  score: ScoreStats;
  perYear: number;
  plantsPerYear: number;
  rollsPerYear: number;
  picksPerYear: number;
  materialsPerYear: number;
  discardsPerYear: number;
  /** Share of months in which no plot did anything. */
  idleMonthRate: number;
  /** Vegetables that withered without a single harvest, per planted vegetable. */
  witherRate: number;
  /** Vegetables that withered while still waiting for their harvest card, per planted vegetable. */
  noCardWitherRate: number;
  zeroRate: number;
  /** Share of games reaching each title of the level. */
  ranks: { name: string; min: number; rate: number }[];
  /** Average harvests of each quality per game. */
  qualities: Record<Quality, number>;
  /** Per vegetable and year: how often it was planted and the points it brought. */
  crops: Record<string, { planted: number; points: number }>;
};
export type GameResult = {
  state: GameState;
  plants: number;
  rolls: number;
  materials: number;
  discards: number;
  idleMonths: number;
  /** Withered vegetables that never got their harvest card. */
  noCardWithers: number;
  planted: Record<string, number>;
};

/** Seed of the n-th game of a batch (the same spacing as the rule lab). */
export function gameSeed(seed: number, index: number): number {
  return seed + index * 7919;
}

export function runBatch(options: SimulationOptions = {}): SimulationSummary {
  const games = options.games ?? 1000;
  if (!Number.isInteger(games) || games < 1) throw new Error("games must be a positive integer");
  const seed = options.seed ?? 1000;
  const ai = options.ai ?? "smart";
  const level = options.level ?? "normal";
  const results = Array.from({ length: games }, (_, index) => playGame(gameSeed(seed, index), level, ai, `simulation-${index}`));
  const years = LEVELS[level].years;
  const scores = results.map((result) => scoreGame(result.state)).sort((a, b) => a - b);
  const average = (pick: (result: GameResult) => number) => mean(results.map(pick));
  const plants = average((result) => result.plants);
  const qualities = Object.fromEntries(
    QUALITIES.map((quality) => [quality, round(average((result) => result.state.harvests.filter((record) => record.quality === quality).length))]),
  ) as Record<Quality, number>;
  return {
    level,
    ai,
    games,
    seed,
    score: scoreStats(scores),
    perYear: round(mean(scores) / years),
    plantsPerYear: round(plants / years),
    rollsPerYear: round(average((result) => result.rolls) / years),
    picksPerYear: round(average((result) => result.state.harvests.length) / years),
    materialsPerYear: round(average((result) => result.materials) / years),
    discardsPerYear: round(average((result) => result.discards) / years),
    idleMonthRate: round(average((result) => result.idleMonths) / (years * 12), 3),
    witherRate: round(average((result) => result.state.withered.length) / Math.max(1e-9, plants), 3),
    noCardWitherRate: round(average((result) => result.noCardWithers) / Math.max(1e-9, plants), 3),
    zeroRate: round(scores.filter((score) => score === 0).length / games, 3),
    ranks: LEVELS[level].ranks.map((rank) => ({ ...rank, rate: round(scores.filter((score) => score >= rank.min).length / games, 3) })),
    qualities,
    crops: Object.fromEntries(
      cropsForLevel(level).map((crop) => [
        crop.name,
        {
          planted: round(average((result) => result.planted[crop.name] ?? 0) / years),
          points: round(average((result) => result.state.harvests.filter((record) => record.crop === crop.name).reduce((sum, record) => sum + record.points, 0)) / years),
        },
      ]),
    ),
  };
}

/** Plays one whole game with the given policy. The policy's own coin flips use a separate seeded stream, never the dice. */
export function playGame(seed: number, level: Level, ai: AiStyle, gameId?: string): GameResult {
  const game: Sim = {
    state: createGame({ seed, level, ...(gameId ? { gameId } : {}) }),
    plants: 0,
    rolls: 0,
    materials: 0,
    discards: 0,
    idleMonths: 0,
    noCardWithers: 0,
    planted: {},
    policyRandom: createRandomState(seed ^ 0x5bd1e995),
  };
  let guard = 0;
  while (!game.state.gameOver) {
    const before = game.plants + game.rolls + game.materials;
    playMonth(game, ai);
    if (game.plants + game.rolls + game.materials === before) game.idleMonths += 1;
    const transition = advanceMonth(game.state);
    if (transition.error) throw new Error(`advanceMonth failed: ${transition.error}`);
    for (const event of transition.events) {
      if (event.type === "withered" && !game.state.plots[event.plotIndex].crop?.harvestCard) game.noCardWithers += 1;
    }
    game.state = transition.state;
    if ((guard += 1) > 12 * 3 + 1) throw new Error("game did not end");
  }
  const { policyRandom: _policyRandom, ...result } = game;
  return result;
}

// ---------------------------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------------------------

type Sim = GameResult & { policyRandom: RandomState };
type Option = { value: number; move: GameMove };

const RENT = 0.8;
const SUPPORT = 0.5;
const monthCost = (month: number) => (month === 12 || month <= 2 ? 0.1 : RENT);

function apply(game: Sim, move: GameMove): void {
  const transition = applyGameMove(game.state, move);
  if (transition.error) throw new Error(`illegal move ${JSON.stringify(move)}: ${transition.error}`);
  if (move.kind === "plant") {
    const name = game.state.hand.find((card) => card.instanceId === move.cardId)?.crop ?? "";
    game.plants += 1;
    game.planted[name] = (game.planted[name] ?? 0) + 1;
  }
  if (move.kind === "harvest") game.rolls += 1;
  if (move.kind === "material") game.materials += 1;
  if (move.kind === "discard") game.discards += 1;
  game.state = transition.state;
}

const legal = (state: GameState, move: GameMove) => !getMoveError(state, move);
const plots = () => Array.from({ length: PLOT_COUNT }, (_, index) => index);
const guaranteed = (state: GameState) => LEVELS[state.level].guaranteedHarvest;
const fetchLimit = (state: GameState) => LEVELS[state.level].fetchPerMonth;

function rollEV(card: Card, modifier: number, sure: boolean): number {
  let sum = 0;
  for (let die = 1; die <= 6; die += 1) {
    const quality = qualityFromMargin(die + modifier - (card.difficulty ?? 0)) ?? (sure ? "良" : undefined);
    if (quality) sum += harvestPointsFor(card, quality);
  }
  return sum / 6;
}

function successChance(card: Card, modifier: number, sure: boolean): number {
  if (sure) return 1;
  let count = 0;
  for (let die = 1; die <= 6; die += 1) if (die + modifier > (card.difficulty ?? 0)) count += 1;
  return count / 6;
}

/** Expected points from monthly rolls; a repeat crop may lose its first-pick bonus after its first success. */
function totalEV(card: Card, modifier: number, tries: number, sure: boolean, afterSuccess = modifier): number {
  if (tries <= 0) return 0;
  const per = rollEV(card, modifier, sure);
  if (card.repeat && afterSuccess === modifier) return per * tries;
  const chance = successChance(card, modifier, sure);
  const firstTries = chance > 0 ? (1 - (1 - chance) ** tries) / chance : tries;
  return per * firstTries + (card.repeat ? rollEV(card, afterSuccess, sure) * (tries - firstTries) : 0);
}

function hasCompanion(state: GameState, plotIndex: number, name: string): boolean {
  return [plotIndex - 1, plotIndex + 1].some((index) => {
    const other = state.plots[index]?.crop?.plant.crop;
    return Boolean(other && isCompanionCrop(name, other));
  });
}

/** Plots whose vegetable still needs its harvest card. */
function fetchCandidates(state: GameState): number[] {
  return plots().filter((index) => {
    const crop = state.plots[index].crop;
    return Boolean(crop && !crop.harvestCard);
  });
}

function canTake(state: GameState): boolean {
  return state.fetched < fetchLimit(state);
}

// ---------------------------------------------------------------------------------------------
// smart
// ---------------------------------------------------------------------------------------------

/** Month in which a vegetable with this window would get its harvest card, handing cards out earliest-deadline-first. */
function serviceMonth(state: GameState, extra: { from: number; to: number }): number | undefined {
  const tasks = [
    ...fetchCandidates(state).map((index) => ({ to: state.plots[index].crop!.windowTo, extra: false })),
    { to: extra.to, extra: true },
  ];
  let found: number | undefined;
  const turn = currentTurn(state);
  for (let month = turn; tasks.length && month <= lastTurn(state); month += 1) {
    let slots = month === turn ? fetchLimit(state) - state.fetched : fetchLimit(state);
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

function plantValue(state: GameState, card: Card, plotIndex: number): number {
  const turn = currentTurn(state);
  const window = harvestWindow(card, turn, lastTurn(state));
  if (!window) return -99;
  const plot = state.plots[plotIndex];
  const sure = guaranteed(state);
  const modifier =
    (hasCompanion(state, plotIndex, card.crop ?? "") ? 1 : 0) + (plot.soil ? 1 : 0) - (plot.previous?.family === card.family && !plot.soil ? 1 : 0);
  const served = serviceMonth(state, window);
  if (served === undefined) return -50;
  const start = Math.max(served, window.from);
  const tries = window.to - start + 1;
  const chance = successChance(card, modifier, sure);
  const end = card.repeat ? window.to : start + (chance > 0 ? Math.min(tries - 1, (1 - chance) / chance) : tries - 1);
  let cost = 0;
  for (let t = turn; t <= end; t += 1) cost += monthCost(monthOfTurn(t));
  // A 資材 will probably be available for it later, and a companion next door gains from it too.
  let value = (1 - SUPPORT) * totalEV(card, modifier, tries, sure) + SUPPORT * totalEV(card, modifier + 1, tries, sure);
  for (const other of [plotIndex - 1, plotIndex + 1]) {
    const neighbour = state.plots[other]?.crop;
    if (!neighbour || !isCompanionCrop(card.crop ?? "", neighbour.plant.crop ?? "") || hasCompanion(state, other, neighbour.plant.crop ?? "")) continue;
    const shared = Math.min(neighbour.windowTo, window.to) - Math.max(neighbour.windowFrom, turn + 1) + 1;
    const modifierThere = getHarvestModifier(state, other);
    value += totalEV(neighbour.plant, modifierThere + 1, shared, sure) - totalEV(neighbour.plant, modifierThere, shared, sure);
  }
  return value - cost;
}

/** How much the smart player wants to keep a card when the hand is over the limit. */
function keepValue(state: GameState, card: Card, handIndex: number): number {
  const turn = currentTurn(state);
  if (isPlantCard(card)) {
    let wait = 99;
    for (let t = 0; t < 12; t += 1)
      if (card.plantMonths?.includes(monthOfTurn(turn + t))) {
        wait = t;
        break;
      }
    const window = turn + wait <= lastTurn(state) ? harvestWindow(card, turn + wait, lastTurn(state)) : undefined;
    if (!window) return -5;
    const base = totalEV(card, 0, window.to - window.from + 1, guaranteed(state)) + 1;
    const time = wait === 0 ? 1 : wait === 1 ? 0.9 : wait === 2 ? 0.75 : wait === 3 ? 0.6 : wait <= 6 ? 0.35 : 0.15;
    const copies = state.hand.filter((other, index) => index !== handIndex && other.id === card.id).length;
    return base * time - copies * 0.7;
  }
  if (card.material === "ladybug") return state.plots.some((plot) => (plot.crop?.pests.length ?? 0) > 0) ? 5 : 1.5;
  const only = card.only;
  const usable =
    !only ||
    state.plots.some((plot) => plot.crop && only.includes(plot.crop.plant.crop ?? "")) ||
    state.hand.some((other) => isPlantCard(other) && only.includes(other.crop ?? ""));
  const same = state.hand.filter((other, index) => other.type === "material" && other.material !== "ladybug" && index < handIndex).length;
  return (usable ? [3.5, 2.5, 1.5, 0.5][Math.min(3, same)] : 0.3) + (card.material === "compost" && state.plots.some((plot) => plot.crop?.renzaku) ? 2 : 0);
}

function smartOptions(state: GameState): Option[] {
  const options: Option[] = [];
  const sure = guaranteed(state);
  const turn = currentTurn(state);
  for (const plotIndex of plots()) {
    if (state.plotActed[plotIndex]) continue;
    const plot = state.plots[plotIndex];
    const crop = plot.crop;
    if (!crop) {
      const seen = new Set<string>();
      for (const card of state.hand) {
        if (!isPlantCard(card) || seen.has(card.id)) continue;
        const move: GameMove = { kind: "plant", cardId: card.instanceId, plotIndex };
        if (!legal(state, move)) continue;
        seen.add(card.id);
        options.push({ value: plantValue(state, card, plotIndex), move });
      }
      const compost = state.hand.find((card) => card.material === "compost");
      if (compost && !plot.soil) {
        const soon = (card: Card) => isPlantCard(card) && [0, 1, 2, 3].some((d) => card.plantMonths?.includes(monthOfTurn(turn + d)));
        const repeatRisk = state.hand.some((card) => soon(card) && card.family === plot.previous?.family);
        options.push({ value: 0.6 + (repeatRisk ? 1 : 0), move: { kind: "material", cardId: compost.instanceId, plotIndex } });
      }
      continue;
    }
    const modifier = getHarvestModifier(state, plotIndex);
    // What the rest of this vegetable's window is worth if the plot does nothing this month.
    const weatherEnds = state.weather && state.weather.untilTurn <= turn ? state.weather.penalty : 0;
    const later = modifier + weatherEnds;
    const triesAfter = crop.windowTo - Math.max(crop.windowFrom, turn + 1) + 1;
    const firstOnly = crop.material ? materialHarvestBonus(crop.material, crop.picks) - 1 : 0;
    const idle = totalEV(crop.plant, later, triesAfter, sure, later - firstOnly);
    const harvest: GameMove = { kind: "harvest", plotIndex };
    if (legal(state, harvest)) {
      const now = rollEV(crop.plant, modifier, sure);
      const chance = successChance(crop.plant, modifier, sure);
      const ifSuccess = crop.plant.repeat ? totalEV(crop.plant, later - firstOnly, triesAfter, sure) : 0;
      const total = now + (1 - chance) * idle + chance * ifSuccess;
      options.push({ value: total - idle + 0.001, move: harvest });
    }
    const seen = new Set<string>();
    for (const card of state.hand) {
      if (card.type !== "material" || seen.has(card.id)) continue;
      const move: GameMove = { kind: "material", cardId: card.instanceId, plotIndex };
      if (!legal(state, move)) continue;
      seen.add(card.id);
      const after = later + (card.material === "ladybug" ? crop.pests.length : materialHarvestBonus(card, crop.picks));
      const dropAfterSuccess = card.material === "ladybug" ? firstOnly : materialHarvestBonus(card, crop.picks) - 1;
      // Prefer the specialised card when several would do; keep the guards for levels with pests.
      const tie = (card.only ? 0.03 : 0) + (Boolean(card.guard) === LEVELS[state.level].events ? 0.02 : 0);
      options.push({ value: totalEV(crop.plant, after, triesAfter, sure, after - dropAfterSuccess) - idle + tie, move });
    }
  }
  return options;
}

function smartFetch(game: Sim): void {
  while (canTake(game.state)) {
    const state = game.state;
    const candidates = fetchCandidates(state);
    if (!candidates.length) return;
    const turn = currentTurn(state);
    const sure = guaranteed(state);
    const loss = (plotIndex: number) => {
      const crop = state.plots[plotIndex].crop!;
      const modifier = getHarvestModifier(state, plotIndex);
      const start = Math.max(crop.windowFrom, turn);
      const tries = crop.windowTo - start + 1;
      return (totalEV(crop.plant, modifier, tries, sure) - totalEV(crop.plant, modifier, tries - 1, sure) + 0.01 * (crop.windowTo - start)) / (1 + start - turn);
    };
    const best = [...candidates].sort((a, b) => loss(b) - loss(a))[0];
    apply(game, { kind: "take", plotIndex: best });
  }
}

// ---------------------------------------------------------------------------------------------
// Month loop
// ---------------------------------------------------------------------------------------------

function playMonth(game: Sim, ai: AiStyle): void {
  if (ai === "smart") {
    smartFetch(game);
    for (;;) {
      const best = smartOptions(game.state).sort((a, b) => b.value - a.value)[0];
      if (!best || best.value <= 0) break;
      apply(game, best.move);
      smartFetch(game);
    }
  } else if (ai === "naive") {
    naiveFetch(game);
    for (const plotIndex of plots()) {
      const state = game.state;
      if (state.plotActed[plotIndex]) continue;
      if (state.plots[plotIndex].crop) {
        if (legal(state, { kind: "harvest", plotIndex })) apply(game, { kind: "harvest", plotIndex });
        else firstLegal(game, "material", plotIndex);
      } else if (!firstLegal(game, "plant", plotIndex)) {
        firstLegal(game, "material", plotIndex);
      }
    }
    naiveFetch(game);
  } else {
    for (;;) {
      const state = game.state;
      const moves: GameMove[] = [];
      if (canTake(state)) for (const plotIndex of fetchCandidates(state)) moves.push({ kind: "take", plotIndex });
      for (const plotIndex of plots()) {
        if (state.plotActed[plotIndex]) continue;
        if (legal(state, { kind: "harvest", plotIndex })) moves.push({ kind: "harvest", plotIndex });
        for (const card of state.hand) {
          for (const kind of ["plant", "material"] as const) {
            const move: GameMove = { kind, cardId: card.instanceId, plotIndex };
            if (legal(state, move)) moves.push(move);
          }
        }
      }
      if (!moves.length) break;
      apply(game, moves[Math.floor(policyRoll(game) * moves.length)]);
    }
  }
  while (handOverflow(game.state) > 0) {
    const hand = game.state.hand;
    let victim: Card;
    if (ai === "smart") {
      const values = hand.map((card, index) => keepValue(game.state, card, index));
      victim = hand[values.indexOf(Math.min(...values))];
    } else if (ai === "naive") victim = hand[hand.length - 1];
    else victim = hand[Math.floor(policyRoll(game) * hand.length)];
    apply(game, { kind: "discard", cardId: victim.instanceId });
  }
}

function naiveFetch(game: Sim): void {
  while (canTake(game.state)) {
    const state = game.state;
    const candidates = fetchCandidates(state);
    if (!candidates.length) return;
    const turn = currentTurn(state);
    apply(game, { kind: "take", plotIndex: candidates.find((index) => turn >= state.plots[index].crop!.windowFrom) ?? candidates[0] });
  }
}

/** Plays the first card in hand order that is legal here. */
function firstLegal(game: Sim, kind: "plant" | "material", plotIndex: number): boolean {
  for (const card of game.state.hand) {
    const move: GameMove = { kind, cardId: card.instanceId, plotIndex };
    if (legal(game.state, move)) {
      apply(game, move);
      return true;
    }
  }
  return false;
}

function policyRoll(game: Sim): number {
  const random = nextRandom(game.policyRandom);
  game.policyRandom = random.state;
  return random.value;
}

// ---------------------------------------------------------------------------------------------
// Statistics
// ---------------------------------------------------------------------------------------------

function mean(values: readonly number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
}

function round(value: number, digits = 2): number {
  return Number(value.toFixed(digits));
}

function scoreStats(sorted: readonly number[]): ScoreStats {
  const average = mean(sorted);
  const pick = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
  return {
    mean: round(average),
    sd: round(Math.sqrt(mean(sorted.map((value) => (value - average) ** 2)))),
    min: sorted[0],
    p05: pick(0.05),
    p10: pick(0.1),
    p25: pick(0.25),
    median: pick(0.5),
    p75: pick(0.75),
    p90: pick(0.9),
    p95: pick(0.95),
    max: sorted[sorted.length - 1],
  };
}
