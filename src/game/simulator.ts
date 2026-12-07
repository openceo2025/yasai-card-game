import { LEVELS, type Card, type Level, type Quality } from "./cards";
import {
  advanceMonth,
  applyGameMove,
  createGame,
  getLegalMoves,
  previewHarvest,
  scoreGame,
  type GameMove,
  type GameState,
  type Plot,
} from "./engine";
import { createRandomState, nextRandom, type RandomState } from "./random";

type Rng = () => number;
export type AiStyle = "steady" | "risky" | "mixed" | "random";
export type SimulationOptions = { games?: number; seed?: number; ai?: AiStyle; noise?: number; level?: Level };
export type SimulationSummary = {
  games: number;
  ai: AiStyle;
  score: Stats;
  harvests: Stats;
  risk: Stats;
  zeroRate: number;
  apprenticeRate: number;
  proRate: number;
  masterRate: number;
  legendaryRate: number;
  qualityCounts: Record<Quality, number>;
  histogram: Record<string, number>;
};
type Stats = { mean: number; sd: number; min: number; p10: number; median: number; p90: number; max: number };

export function runBatch(options: SimulationOptions = {}): SimulationSummary {
  const games = options.games ?? 1000;
  if (!Number.isInteger(games) || games < 1) throw new Error("games must be a positive integer");
  const ai = options.ai ?? "mixed";
  const rng = createRng(options.seed ?? 1);
  const rows = Array.from({ length: games }, (_, index) => {
    const gameSeed = Math.floor(rng() * 4294967296);
    return playGame(gameSeed, index, ai, options.noise ?? 0.15, rng, options.level ?? "hard");
  });
  const years = LEVELS[options.level ?? "hard"].years;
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
    apprenticeRate: rate(scores, (score) => score >= 5 * years),
    proRate: rate(scores, (score) => score >= 10 * years),
    masterRate: rate(scores, (score) => score >= 15 * years),
    legendaryRate: rate(scores, (score) => score >= 25 * years),
    qualityCounts,
    histogram: histogram(scores, 5),
  };
}

function playGame(seed: number, gameIndex: number, ai: AiStyle, noise: number, rng: Rng, level: Level) {
  let state = createGame({ seed, gameId: `simulation-${gameIndex}`, level });
  const riskMoments: number[] = [];
  while (!state.gameOver) {
    while (true) {
      const moves = getLegalMoves(state);
      const plotMoves = moves.filter((move) => move.kind !== "discard");
      if (!plotMoves.length) break;
      const chosen = chooseMove(state, moves, ai, noise, rng);
      if (chosen.kind === "discard") break;
      if (chosen.kind === "harvest") riskMoments.push(harvestVariance(state, chosen));
      state = applyGameMove(state, chosen).state;
    }
    state = advanceMonth(state).state;
  }
  return {
    score: scoreGame(state),
    harvests: state.harvests.length,
    risk: average(riskMoments),
    qualityCounts: {
      秀: state.harvests.filter((harvest) => harvest.quality === "秀").length,
      優: state.harvests.filter((harvest) => harvest.quality === "優").length,
      良: state.harvests.filter((harvest) => harvest.quality === "良").length,
    },
  };
}

function chooseMove(state: GameState, moves: GameMove[], ai: AiStyle, noise: number, rng: Rng): GameMove {
  if (ai === "random") return moves[Math.floor(rng() * moves.length)];
  const scored = moves.map((move) => ({ move, value: moveValue(state, move, ai) + (rng() * 2 - 1) * noise }));
  scored.sort((a, b) => b.value - a.value);
  return scored[0].move;
}

function moveValue(state: GameState, move: GameMove, ai: AiStyle): number {
  const card = cardForMove(state, move);
  if (move.kind === "harvest") {
    const expectedValue = harvestExpectedValue(state, move);
    const variance = harvestVariance(state, move);
    return ai === "risky" ? expectedValue + variance * 0.55 : expectedValue - variance * 0.2;
  }
  if (move.kind === "plant") {
    const base = card.difficulty ? 7 - card.difficulty : 3;
    const jackpot = ai === "risky" ? (card.difficulty ?? 0) * 0.7 : 0;
    return base + jackpot + futureHarvestWindow(state.month, card.harvestMonths);
  }
  if (move.kind === "material") return materialValue(state.plots[move.plotIndex], card, ai);
  return -0.2;
}

function harvestExpectedValue(state: GameState, move: Extract<GameMove, { kind: "harvest" }>): number {
  const card = cardForMove(state, move);
  return [1, 2, 3, 4, 5, 6].reduce((sum, die) => sum + previewHarvest(state, card, move.plotIndex, die).points / 6, 0);
}

function harvestVariance(state: GameState, move: Extract<GameMove, { kind: "harvest" }>): number {
  const card = cardForMove(state, move);
  const values = [1, 2, 3, 4, 5, 6].map((die) => {
    const preview = previewHarvest(state, card, move.plotIndex, die);
    return preview.points || (preview.cropLost ? -2 : 0);
  });
  const mean = average(values);
  return average(values.map((value) => (value - mean) ** 2));
}

function materialValue(plot: Plot, card: Card, ai: AiStyle): number {
  if (card.id === "compost") return plot.repeatPenaltyPending ? 3 : 0.4;
  if (!plot.crop) return -0.5;
  if (card.id === "ladybug") return plot.crop.pestPenalty > 0 ? 4 : 1.1;
  const difficulty = plot.crop.plant.difficulty ?? 2;
  return (ai === "risky" && difficulty >= 4 ? 2.6 : 1.5) + (plot.crop.pestPenalty > 0 ? 1 : 0);
}

function cardForMove(state: GameState, move: GameMove): Card {
  const card = state.hand.find((item) => item.instanceId === move.cardId);
  if (!card) throw new Error(`card not found for move: ${move.cardId}`);
  return card;
}

function futureHarvestWindow(month: number, months?: number[]): number {
  if (!months?.length) return 0;
  return months.some((item) => item >= month) ? 1.5 : -2;
}

function createRng(seed: number): Rng {
  let state: RandomState = createRandomState(seed);
  return () => {
    const next = nextRandom(state);
    state = next.state;
    return next.value;
  };
}

function stats(values: number[]): Stats {
  const sorted = [...values].sort((a, b) => a - b);
  const mean = average(sorted);
  const sd = Math.sqrt(average(sorted.map((value) => (value - mean) ** 2)));
  return {
    mean: round(mean),
    sd: round(sd),
    min: sorted[0],
    p10: percentile(sorted, 0.1),
    median: percentile(sorted, 0.5),
    p90: percentile(sorted, 0.9),
    max: sorted[sorted.length - 1],
  };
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
