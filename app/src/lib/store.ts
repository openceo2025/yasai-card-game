import type { Card, Level, Quality } from "@engine/cards";
import {
  advanceMonth,
  applyGameMove,
  createGame,
  getHarvestModifierBreakdown,
  type GameMove,
  type GameState,
  type HarvestModifierBreakdown,
} from "@engine/engine";
import { isEvent } from "./view";

export type HarvestOverlay = {
  kind: "harvest";
  id: number;
  card: Card;
  crop: string;
  plotIndex: number;
  die: number;
  total: number;
  difficulty: number;
  breakdown: HarvestModifierBreakdown;
  repeatPenalty: boolean;
  quality?: Quality;
  points: number;
  cropLost: boolean;
  message: string;
};

export type MonthOverlay = {
  kind: "month";
  id: number;
  year: number;
  years: number;
  month: number;
  drawn: Card[];
  events: { card: Card; message: string }[];
  notes: string[];
};

export type WitherOverlay = {
  kind: "wither";
  id: number;
  withered: { plotIndex: number; crop: string; harvestMonths: number[] }[];
};

export type Overlay = HarvestOverlay | MonthOverlay | WitherOverlay;

export type Screen = "title" | "game" | "result";

export type AppState = {
  screen: Screen;
  game?: GameState;
  log: string[];
  selectedCardId?: string;
  overlays: Overlay[];
  /** Plot that just received a card, for the pop animation. */
  flash?: { plotIndex: number; key: number };
  notice?: { key: number; text: string };
};

export type AppAction =
  | { type: "newGame"; seed: number; level: Level }
  | { type: "resume"; game: GameState; log: string[] }
  | { type: "toTitle" }
  | { type: "select"; cardId?: string }
  | { type: "play"; move: GameMove }
  | { type: "endMonth" }
  | { type: "dismissOverlay" }
  | { type: "showResult" };

let sequence = 0;
const nextId = () => {
  sequence += 1;
  return sequence;
};

export const initialAppState: AppState = { screen: "title", log: [], overlays: [] };

function withLog(log: string[], messages: string[]): string[] {
  return [...[...messages].reverse(), ...log].slice(0, 60);
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "newGame": {
      const game = createGame({ seed: action.seed, level: action.level, gameId: `app-${action.level}-${action.seed}-${Date.now().toString(36)}` });
      const starter = game.hand.find((card) => (card.type === "seed" || card.type === "seedling") && card.plantMonths?.includes(2));
      const opening = starter ? `スターター作物の${starter.crop}は2月に植えられるよ。` : "植え付け時期を確かめよう。";
      return { screen: "game", game, log: [`1月。畑づくりのはじまり。${opening}`], overlays: [] };
    }
    case "resume":
      return { screen: action.game.gameOver ? "result" : "game", game: action.game, log: action.log, overlays: [] };
    case "toTitle":
      return { ...state, screen: "title", selectedCardId: undefined, overlays: [] };
    case "showResult":
      return { ...state, screen: "result", overlays: [], selectedCardId: undefined };
    case "select":
      return { ...state, selectedCardId: action.cardId === state.selectedCardId ? undefined : action.cardId };
    case "dismissOverlay":
      return { ...state, overlays: state.overlays.slice(1) };
    case "play":
      return play(state, action.move);
    case "endMonth":
      return endMonth(state);
    default:
      return state;
  }
}

function play(state: AppState, move: GameMove): AppState {
  const game = state.game;
  if (!game || game.gameOver) return state;
  const card = game.hand.find((item) => item.instanceId === move.cardId);
  if (!card) return state;
  const plotBefore = move.kind === "discard" ? undefined : game.plots[move.plotIndex];
  const breakdown = move.kind === "harvest" ? getHarvestModifierBreakdown(game, move.plotIndex) : undefined;
  const transition = applyGameMove(game, move);
  if (transition.error) {
    return { ...state, notice: { key: nextId(), text: transition.error } };
  }
  const next = transition.state;
  const base: AppState = {
    ...state,
    game: next,
    log: withLog(state.log, transition.messages),
    selectedCardId: undefined,
    flash: move.kind === "discard" ? state.flash : { plotIndex: move.plotIndex, key: nextId() },
  };
  if (move.kind !== "harvest" || !breakdown || !next.lastRoll) return base;
  const roll = next.lastRoll;
  const newHarvest = next.harvests.length > game.harvests.length ? next.harvests[next.harvests.length - 1] : undefined;
  const overlay: HarvestOverlay = {
    kind: "harvest",
    id: nextId(),
    card,
    crop: plotBefore?.crop?.plant.crop ?? card.crop ?? card.name,
    plotIndex: move.plotIndex,
    die: roll.die,
    total: roll.total,
    difficulty: roll.difficulty,
    breakdown,
    repeatPenalty: Boolean(plotBefore?.repeatPenaltyPending),
    quality: roll.quality,
    points: newHarvest?.points ?? 0,
    cropLost: !roll.quality && Boolean(plotBefore?.crop) && !next.plots[move.plotIndex].crop,
    message: transition.messages[0] ?? "",
  };
  return { ...base, overlays: [...state.overlays, overlay] };
}

function endMonth(state: AppState): AppState {
  const game = state.game;
  if (!game || game.gameOver) return state;
  const transition = advanceMonth(game);
  if (transition.error) return state;
  const next = transition.state;
  const log = withLog(state.log, transition.messages);
  if (next.gameOver) {
    return { ...state, game: next, log, selectedCardId: undefined, screen: "result", overlays: [] };
  }
  const before = new Set(game.hand.map((card) => card.instanceId));
  const drawn = next.hand.filter((card) => !before.has(card.instanceId));
  const events = drawn.filter(isEvent).map((card) => ({
    card,
    message: transition.messages.find((message) => message.startsWith(`${card.name}が発生`) || message.startsWith(`${card.name}発生`)) ?? `${card.name}が発生した。`,
  }));
  const notes = transition.messages.filter((message) => message.includes("山札が空"));
  const withered = game.plots.flatMap((plot, plotIndex) =>
    plot.crop && !plot.crop.harvested && !next.plots[plotIndex].crop
      ? [{ plotIndex, crop: plot.crop.plant.crop ?? plot.crop.plant.name, harvestMonths: plot.crop.plant.harvestMonths ?? [] }]
      : [],
  );
  const overlays: Overlay[] = [...state.overlays];
  // The withering happened at the end of the old month, so it is shown before the new month opens.
  if (withered.length) overlays.push({ kind: "wither", id: nextId(), withered });
  overlays.push({ kind: "month", id: nextId(), year: next.year, years: next.years, month: next.month, drawn, events, notes });
  return { ...state, game: next, log, selectedCardId: undefined, overlays };
}
