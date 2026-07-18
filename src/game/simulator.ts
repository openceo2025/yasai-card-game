import { cardDefs, expandDeck, isCompanionCrop, type Card, type Quality } from "./cards";

type Rng = () => number;
type CropSlot = { plant: Card; plantedMonth: number; harvested: boolean; pestPenalty: number; protectedTurns: number };
type Plot = { crop?: CropSlot; lastFamily?: string; repeatPenaltyPending: boolean };
type Weather = { name: string; turns: number; harvestPenalty: number };
type Harvest = { crop: string; quality: Quality; points: number; month: number; margin: number };
type Move =
  | { kind: "plant"; card: Card; plot: number }
  | { kind: "harvest"; card: Card; plot: number }
  | { kind: "material"; card: Card; plot: number }
  | { kind: "discard"; card: Card };

type State = {
  month: number;
  deck: Card[];
  hand: Card[];
  discard: Card[];
  plots: Plot[];
  plotActions: boolean[][];
  lockedEvents: Record<string, number>;
  harvests: Harvest[];
  weather?: Weather;
  gameOver: boolean;
  riskMoments: number[];
};

export type AiStyle = "steady" | "risky" | "mixed" | "random";
export type SimulationOptions = { games?: number; seed?: number; ai?: AiStyle; noise?: number };
export type SimulationSummary = {
  games: number;
  ai: AiStyle;
  score: Stats;
  harvests: Stats;
  risk: Stats;
  zeroRate: number;
  apprenticeRate: number;
  proRate: number;
  legendaryRate: number;
  qualityCounts: Record<Quality, number>;
  histogram: Record<string, number>;
};
type Stats = { mean: number; sd: number; min: number; p10: number; median: number; p90: number; max: number };

export function runBatch(options: SimulationOptions = {}): SimulationSummary {
  const games = options.games ?? 1000;
  const rng = mulberry32(options.seed ?? 1);
  const ai = options.ai ?? "mixed";
  const rows = Array.from({ length: games }, () => playGame(rng, ai, options.noise ?? 0.15));
  const scores = rows.map((row) => row.score);
  const harvestCounts = rows.map((row) => row.harvests);
  const risks = rows.map((row) => row.risk);
  const qualityCounts = rows.reduce<Record<Quality, number>>(
    (acc, row) => ({ 秀: acc.秀 + row.qualityCounts.秀, 優: acc.優 + row.qualityCounts.優, 良: acc.良 + row.qualityCounts.良 }),
    { 秀: 0, 優: 0, 良: 0 },
  );
  return {
    games,
    ai,
    score: stats(scores),
    harvests: stats(harvestCounts),
    risk: stats(risks),
    zeroRate: rate(scores, (score) => score === 0),
    apprenticeRate: rate(scores, (score) => score >= 10),
    proRate: rate(scores, (score) => score >= 20),
    legendaryRate: rate(scores, (score) => score >= 40),
    qualityCounts,
    histogram: histogram(scores, 5),
  };
}

function playGame(rng: Rng, ai: AiStyle, noise: number) {
  let state = draw(createState(rng), rng);
  while (!state.gameOver) {
    while (true) {
      const moves = legalMoves(state);
      const plotMoves = moves.filter((move) => move.kind !== "discard");
      if (!plotMoves.length) break;
      const chosen = chooseMove(state, moves, ai, noise, rng);
      if (chosen.kind === "discard" && plotMoves.length) break;
      state = applyMove(state, chosen, rng);
    }
    state = endMonth(state, rng);
  }
  return {
    score: score(state.harvests),
    harvests: state.harvests.length,
    risk: average(state.riskMoments),
    qualityCounts: {
      秀: state.harvests.filter((h) => h.quality === "秀").length,
      優: state.harvests.filter((h) => h.quality === "優").length,
      良: state.harvests.filter((h) => h.quality === "良").length,
    },
  };
}

function createState(rng: Rng): State {
  let deck = shuffle(expandDeck(cardDefs), rng);
  const hand: Card[] = [];
  while (hand.length < 5 && deck.length) {
    const card = deck.shift()!;
    if (card.type === "pest" || card.type === "weather") {
      deck.push(card);
      deck = shuffle(deck, rng);
    } else {
      hand.push(card);
    }
  }
  return {
    month: 1,
    deck,
    hand,
    discard: [],
    plots: Array.from({ length: 4 }, () => ({ repeatPenaltyPending: false })),
    plotActions: Array.from({ length: 4 }, () => Array.from({ length: 12 }, () => false)),
    lockedEvents: {},
    harvests: [],
    gameOver: false,
    riskMoments: [],
  };
}

function draw(state: State, rng: Rng): State {
  if (state.deck.length === 0) return state;
  const [card, ...deck] = state.deck;
  const next = { ...state, deck, hand: [...state.hand, card] };
  return card.type === "pest" || card.type === "weather" ? triggerEvent(next, card, rng) : next;
}

function legalMoves(state: State): Move[] {
  const moves: Move[] = [];
  state.hand.forEach((card) => {
    const locked = (state.lockedEvents[card.instanceId] ?? 0) > 0;
    if ((card.type === "seed" || card.type === "seedling") && card.plantMonths?.includes(state.month)) {
      state.plots.forEach((plot, plotIndex) => {
        if (!plotActionUsed(state, plotIndex) && (!plot.crop || plot.crop.harvested)) moves.push({ kind: "plant", card, plot: plotIndex });
      });
    }
    if (card.type === "harvest" && card.harvestMonths?.includes(state.month)) {
      state.plots.forEach((plot, plotIndex) => {
        const plant = plot.crop?.plant;
        if (!plotActionUsed(state, plotIndex) && plant && !plot.crop?.harvested && (!card.crop || plant.crop === card.crop) && plant.harvestMonths?.includes(state.month)) {
          moves.push({ kind: "harvest", card, plot: plotIndex });
        }
      });
    }
    if (card.type === "material") {
      state.plots.forEach((_, plotIndex) => {
        if (!plotActionUsed(state, plotIndex)) moves.push({ kind: "material", card, plot: plotIndex });
      });
    }
    if (!locked) moves.push({ kind: "discard", card });
  });
  return moves;
}

function chooseMove(state: State, moves: Move[], ai: AiStyle, noise: number, rng: Rng): Move {
  if (ai === "random") return moves[Math.floor(rng() * moves.length)];
  const scored = moves.map((move) => ({ move, value: moveValue(state, move, ai) + (rng() * 2 - 1) * noise }));
  scored.sort((a, b) => b.value - a.value);
  return scored[0].move;
}

function moveValue(state: State, move: Move, ai: AiStyle): number {
  if (move.kind === "harvest") {
    const plot = state.plots[move.plot];
    const ev = harvestExpectedValue(state, move.card, plot, move.plot);
    const variance = harvestVariance(state, move.card, plot, move.plot);
    return ai === "risky" ? ev + variance * 0.55 : ev - variance * 0.2;
  }
  if (move.kind === "plant") {
    const base = move.card.difficulty ? 7 - move.card.difficulty : 3;
    const jackpot = ai === "risky" ? (move.card.difficulty ?? 0) * 0.7 : 0;
    return base + jackpot + futureHarvestWindow(state.month, move.card.harvestMonths);
  }
  if (move.kind === "material") return materialValue(state, move.card, move.plot, ai);
  return -0.2;
}

function applyMove(state: State, move: Move, rng: Rng): State {
  if (move.kind === "plant") {
    const plots = state.plots.map((plot, index) => {
      if (index !== move.plot) return plot;
      return {
        ...plot,
        crop: { plant: move.card, plantedMonth: state.month, harvested: false, pestPenalty: 0, protectedTurns: 0 },
        repeatPenaltyPending: plot.lastFamily === move.card.family,
        lastFamily: move.card.family,
      };
    });
    return markPlotAction(removeCard({ ...state, plots }, move.card), move.plot);
  }
  if (move.kind === "harvest") return markPlotAction(harvest(state, move, rng), move.plot);
  if (move.kind === "material") return markPlotAction(useMaterial(state, move), move.plot);
  return removeCard({ ...state, discard: [...state.discard, move.card] }, move.card);
}

function harvest(state: State, move: Extract<Move, { kind: "harvest" }>, rng: Rng): State {
  const plot = state.plots[move.plot];
  if (!plot.crop) return state;
  const die = Math.floor(rng() * 6) + 1;
  const difficulty = move.card.difficulty ?? plot.crop.plant.difficulty ?? 3;
  const modifier = modifierFor(state, plot, move.plot);
  const margin = die + modifier - difficulty;
  const quality = margin > 0 ? applyRepeatPenalty(qualityFromMargin(margin), plot.repeatPenaltyPending) : undefined;
  const risk = harvestVariance(state, move.card, plot, move.plot);
  const cropLost = !quality && difficulty >= 4 && margin <= -2;
  if (!quality) {
    const plots = cropLost ? state.plots.map((p, i) => (i === move.plot ? { ...p, crop: undefined, repeatPenaltyPending: false } : p)) : state.plots;
    return removeCard({ ...state, plots, discard: [...state.discard, move.card], riskMoments: [...state.riskMoments, risk + (cropLost ? 2 : 0)] }, move.card);
  }
  const plots = state.plots.map((p, i) => (i === move.plot && p.crop ? { ...p, crop: { ...p.crop, harvested: true }, repeatPenaltyPending: false } : p));
  const harvests = [...state.harvests, { crop: plot.crop.plant.crop ?? move.card.crop ?? move.card.name, quality, points: harvestPoints(move.card, quality), month: state.month, margin }];
  return removeCard({ ...state, plots, discard: [...state.discard, move.card], harvests, riskMoments: [...state.riskMoments, risk] }, move.card);
}

function useMaterial(state: State, move: Extract<Move, { kind: "material" }>): State {
  const card = move.card;
  const plots = state.plots.map((plot, index) => {
    if (index !== move.plot) return plot;
    if (card.id === "compost") return { ...plot, repeatPenaltyPending: false };
    if (plot.crop && card.id === "ladybug") return { ...plot, crop: { ...plot.crop, pestPenalty: 0, protectedTurns: Math.max(plot.crop.protectedTurns, 1) } };
    if (plot.crop && ["tunnel", "mulch", "support-net", "hand-pollination", "spring-cover", "autumn-cover"].includes(card.id)) {
      return { ...plot, crop: { ...plot.crop, protectedTurns: Math.max(plot.crop.protectedTurns, 2) } };
    }
    return plot;
  });
  return removeCard({ ...state, plots, discard: [...state.discard, card] }, card);
}

function triggerEvent(state: State, card: Card, rng: Rng): State {
  const duration = card.durationMonths ?? 1;
  const lockedEvents = { ...state.lockedEvents, [card.instanceId]: duration };
  if (card.type === "weather") {
    const harvestPenalty = card.harvestPenalty ?? (card.id === "typhoon" ? 2 : 1);
    return { ...state, lockedEvents, weather: { name: card.name, turns: duration, harvestPenalty }, riskMoments: [...state.riskMoments, harvestPenalty] };
  }
  const candidates = state.plots.map((plot, index) => ({ plot, index })).filter(({ plot }) => plot.crop && !plot.crop.harvested);
  if (!candidates.length) return { ...state, lockedEvents };
  const sorted = [...candidates].sort((a, b) => {
    const aDifficulty = a.plot.crop?.plant.difficulty ?? 0;
    const bDifficulty = b.plot.crop?.plant.difficulty ?? 0;
    const aAge = state.month - (a.plot.crop?.plantedMonth ?? state.month);
    const bAge = state.month - (b.plot.crop?.plantedMonth ?? state.month);
    return card.id === "cutworm" ? aAge - bAge || bDifficulty - aDifficulty : bDifficulty - aDifficulty;
  });
  const chosen = sorted[Math.floor(rng() * Math.min(2, sorted.length))];
  const plots = state.plots.map((plot, index) => {
    if (index !== chosen.index || !plot.crop) return plot;
    if (plot.crop.protectedTurns > 0) return { ...plot, crop: { ...plot.crop, protectedTurns: plot.crop.protectedTurns - 1 } };
    const extra = card.id === "cutworm" && (plot.crop.plant.difficulty ?? 0) >= 4 ? 2 : card.pestPenalty ?? 1;
    return { ...plot, crop: { ...plot.crop, pestPenalty: plot.crop.pestPenalty + extra } };
  });
  return { ...state, plots, lockedEvents, riskMoments: [...state.riskMoments, card.id === "cutworm" ? 2 : 1] };
}

function endMonth(state: State, rng: Rng): State {
  const month = state.month + 1;
  const weather = state.weather ? (state.weather.turns > 1 ? { ...state.weather, turns: state.weather.turns - 1 } : undefined) : undefined;
  const plots = state.plots.map((plot) => (plot.crop && plot.crop.protectedTurns > 0 ? { ...plot, crop: { ...plot.crop, protectedTurns: plot.crop.protectedTurns - 1 } } : plot));
  const { hand, discard, lockedEvents } = tickLockedEvents({ hand: state.hand, discard: state.discard, lockedEvents: state.lockedEvents });
  if (month > 12) return { ...state, hand, discard, lockedEvents, plots, weather, gameOver: true };
  return draw({ ...state, hand, discard, lockedEvents, month, plots, weather }, rng);
}

function plotActionUsed(state: State, plotIndex: number): boolean {
  return state.plotActions[plotIndex][state.month - 1];
}

function markPlotAction(state: State, plotIndex: number): State {
  return {
    ...state,
    plotActions: state.plotActions.map((row, index) => (index === plotIndex ? row.map((used, monthIndex) => (monthIndex === state.month - 1 ? true : used)) : row)),
  };
}

function tickLockedEvents(state: Pick<State, "hand" | "discard" | "lockedEvents">): Pick<State, "hand" | "discard" | "lockedEvents"> {
  let discard = state.discard;
  const lockedEvents: Record<string, number> = {};
  const hand = state.hand.filter((card) => {
    const remaining = state.lockedEvents[card.instanceId];
    if (!remaining) return true;
    if (remaining <= 1) {
      discard = [...discard, card];
      return false;
    }
    lockedEvents[card.instanceId] = remaining - 1;
    return true;
  });
  return { hand, discard, lockedEvents };
}

function modifierFor(state: State, plot: Plot, plotIndex: number): number {
  const companionBonus =
    plot.crop?.plant.crop &&
    [state.plots[plotIndex - 1], state.plots[plotIndex + 1]].filter(Boolean).some((neighbor) => neighbor.crop?.plant.crop && isCompanionCrop(plot.crop!.plant.crop!, neighbor.crop.plant.crop))
      ? 1
      : 0;
  return companionBonus + (plot.crop?.protectedTurns ? 1 : 0) - (plot.crop?.pestPenalty ?? 0) - (state.weather?.harvestPenalty ?? 0);
}

function materialValue(state: State, card: Card, plotIndex: number, ai: AiStyle): number {
  const plot = state.plots[plotIndex];
  if (card.id === "compost") return plot.repeatPenaltyPending ? 3 : 0.4;
  if (!plot.crop) return -0.5;
  if (card.id === "ladybug") return plot.crop.pestPenalty > 0 ? 4 : 1.1;
  const difficulty = plot.crop.plant.difficulty ?? 2;
  return (ai === "risky" && difficulty >= 4 ? 2.6 : 1.5) + (plot.crop.pestPenalty > 0 ? 1 : 0);
}

function harvestExpectedValue(state: State, card: Card, plot: Plot, plotIndex: number): number {
  return [1, 2, 3, 4, 5, 6].reduce((sum, die) => {
    const margin = die + modifierFor(state, plot, plotIndex) - (card.difficulty ?? plot.crop?.plant.difficulty ?? 3);
    const quality = margin > 0 ? applyRepeatPenalty(qualityFromMargin(margin), plot.repeatPenaltyPending) : undefined;
    return sum + (quality ? harvestPoints(card, quality) : 0) / 6;
  }, 0);
}

function harvestVariance(state: State, card: Card, plot: Plot, plotIndex: number): number {
  const values = [1, 2, 3, 4, 5, 6].map((die) => {
    const margin = die + modifierFor(state, plot, plotIndex) - (card.difficulty ?? plot.crop?.plant.difficulty ?? 3);
    const quality = margin > 0 ? applyRepeatPenalty(qualityFromMargin(margin), plot.repeatPenaltyPending) : undefined;
    const cropLostCost = !quality && (card.difficulty ?? plot.crop?.plant.difficulty ?? 3) >= 4 && margin <= -2 ? -2 : 0;
    return quality ? harvestPoints(card, quality) : cropLostCost;
  });
  const mean = average(values);
  return average(values.map((value) => (value - mean) ** 2));
}

function removeCard(state: State, card: Card): State {
  return { ...state, hand: state.hand.filter((item) => item.instanceId !== card.instanceId) };
}

function futureHarvestWindow(month: number, months?: number[]): number {
  if (!months?.length) return 0;
  return months.some((item) => item >= month) ? 1.5 : -2;
}

function qualityFromMargin(margin: number): Quality {
  if (margin >= 3) return "秀";
  if (margin === 2) return "優";
  return "良";
}

function applyRepeatPenalty(quality: Quality, penalty: boolean): Quality | undefined {
  if (!penalty) return quality;
  if (quality === "秀") return "優";
  if (quality === "優") return "良";
  return undefined;
}

function qualityPoints(quality: Quality): number {
  return quality === "秀" ? 5 : quality === "優" ? 3 : 1;
}

function harvestPoints(card: Card, quality: Quality): number {
  return qualityPoints(quality) + (card.points ?? 0);
}

function score(harvests: Harvest[]): number {
  return harvests.reduce((total, harvest) => total + harvest.points, 0);
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function stats(values: number[]): Stats {
  const sorted = [...values].sort((a, b) => a - b);
  const mean = average(sorted);
  const sd = Math.sqrt(average(sorted.map((value) => (value - mean) ** 2)));
  return { mean: round(mean), sd: round(sd), min: sorted[0], p10: percentile(sorted, 0.1), median: percentile(sorted, 0.5), p90: percentile(sorted, 0.9), max: sorted[sorted.length - 1] };
}

function histogram(values: number[], bucketSize: number): Record<string, number> {
  return values.reduce<Record<string, number>>((acc, value) => {
    const start = Math.floor(value / bucketSize) * bucketSize;
    const key = `${start}-${start + bucketSize - 1}`;
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
}

function percentile(sorted: number[], p: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
}

function average(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

function rate(values: number[], predicate: (value: number) => boolean): number {
  return round((values.filter(predicate).length / values.length) * 100);
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function mulberry32(seed: number): Rng {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
