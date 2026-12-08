import type { Card, Level, Quality } from "@engine/cards";
import {
  advanceMonth,
  applyGameMove,
  createGame,
  currentTurn,
  handOverflow,
  windowLabel,
  type GameMove,
  type GameState,
  type HarvestModifierBreakdown,
} from "@engine/engine";

export type HarvestOverlay = {
  kind: "harvest";
  id: number;
  plant: Card;
  harvestCard: Card;
  crop: string;
  plotIndex: number;
  die: number;
  total: number;
  difficulty: number;
  breakdown: HarvestModifierBreakdown;
  quality?: Quality;
  points: number;
  /** 何回目の収穫か（成功したときだけ）。 */
  pick?: number;
  guaranteed: boolean;
  /** The vegetable left the plot (a single-harvest crop that succeeded). */
  cleared: boolean;
  repeat: boolean;
  /** This was the last month of the harvest window. */
  lastChance: boolean;
  /** Last month of the harvest window, e.g. "9月". */
  windowLabel: string;
};

export type DrawnItem = {
  card: Card;
  /** Set when the card was a できごと that happened right away. */
  event?: { tone: "pest" | "guard" | "weather" | "calm"; title: string; text: string };
};

export type MonthOverlay = {
  kind: "month";
  id: number;
  year: number;
  years: number;
  month: number;
  drawn: DrawnItem[];
  notes: string[];
};

export type WitherOverlay = {
  kind: "wither";
  id: number;
  withered: { plotIndex: number; crop: string; window: string; hadCard: boolean }[];
};

export type Overlay = HarvestOverlay | MonthOverlay | WitherOverlay;

export type Screen = "title" | "game" | "result";

export type AppState = {
  screen: Screen;
  game?: GameState;
  log: string[];
  selectedCardId?: string;
  overlays: Overlay[];
  /** Plot that just changed, for the pop animation. */
  flash?: { plotIndex: number; key: number };
  notice?: { key: number; text: string };
  /** The hand is over the limit: the player has to discard before the month can end. */
  discardPrompt?: { need: number };
};

export type AppAction =
  | { type: "newGame"; seed: number; level: Level }
  | { type: "resume"; game: GameState; log: string[] }
  | { type: "toTitle" }
  | { type: "select"; cardId?: string }
  | { type: "play"; move: GameMove }
  | { type: "endMonth" }
  | { type: "discardAndEnd"; cardIds: string[] }
  | { type: "closeDiscard" }
  | { type: "dismissOverlay" }
  | { type: "showResult" };

let sequence = 0;
const nextId = () => {
  sequence += 1;
  return sequence;
};

export const initialAppState: AppState = { screen: "title", log: [], overlays: [] };

function withLog(log: string[], messages: string[]): string[] {
  return [...[...messages].reverse(), ...log].slice(0, 80);
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case "newGame": {
      const game = createGame({ seed: action.seed, level: action.level, gameId: `app-${action.level}-${action.seed}-${Date.now().toString(36)}` });
      return { screen: "game", game, log: ["1月。畑づくりのはじまり。ホウレンソウの種は2月に植えられるよ。"], overlays: [] };
    }
    case "resume":
      return { screen: action.game.gameOver ? "result" : "game", game: action.game, log: action.log, overlays: [] };
    case "toTitle":
      return { ...state, screen: "title", selectedCardId: undefined, overlays: [], discardPrompt: undefined };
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
    case "closeDiscard":
      return { ...state, discardPrompt: undefined };
    case "discardAndEnd": {
      let next: AppState = { ...state, discardPrompt: undefined };
      for (const cardId of action.cardIds) next = play(next, { kind: "discard", cardId });
      return endMonth(next);
    }
    default:
      return state;
  }
}

function play(state: AppState, move: GameMove): AppState {
  const game = state.game;
  if (!game || game.gameOver) return state;
  const transition = applyGameMove(game, move);
  if (transition.error) return { ...state, notice: { key: nextId(), text: transition.error } };
  const next = transition.state;
  const base: AppState = {
    ...state,
    game: next,
    log: withLog(state.log, transition.messages),
    selectedCardId: undefined,
    flash: move.kind === "discard" ? state.flash : { plotIndex: move.plotIndex, key: nextId() },
  };
  const harvest = transition.events.find((event) => event.type === "harvest");
  if (harvest?.type !== "harvest") return base;
  const overlay: HarvestOverlay = {
    kind: "harvest",
    id: nextId(),
    plant: harvest.plant,
    harvestCard: harvest.harvestCard,
    crop: harvest.roll.crop,
    plotIndex: harvest.plotIndex,
    die: harvest.roll.die,
    total: harvest.roll.total,
    difficulty: harvest.roll.difficulty,
    breakdown: harvest.breakdown,
    quality: harvest.roll.quality,
    points: harvest.roll.points,
    pick: harvest.record?.pick,
    guaranteed: harvest.roll.guaranteed,
    cleared: harvest.cleared,
    repeat: harvest.repeat,
    lastChance: currentTurn(game) >= harvest.windowTo,
    windowLabel: windowLabel(game, harvest.windowTo, harvest.windowTo),
  };
  return { ...base, overlays: [...state.overlays, overlay] };
}

function endMonth(state: AppState): AppState {
  const game = state.game;
  if (!game || game.gameOver) return state;
  const need = handOverflow(game);
  if (need > 0) return { ...state, selectedCardId: undefined, discardPrompt: { need } };
  const transition = advanceMonth(game);
  if (transition.error) return { ...state, notice: { key: nextId(), text: transition.error } };
  const next = transition.state;
  const log = withLog(state.log, transition.messages);
  if (next.gameOver) {
    return { ...state, game: next, log, selectedCardId: undefined, screen: "result", overlays: [] };
  }
  const plotName = (plotIndex: number) => `区画${plotIndex + 1}`;
  const drawn: DrawnItem[] = [];
  const notes: string[] = [];
  const withered: WitherOverlay["withered"] = [];
  for (const event of transition.events) {
    switch (event.type) {
      case "drawn":
        drawn.push({ card: event.card });
        break;
      case "pest":
        drawn.push({
          card: event.card,
          event: event.blockedBy
            ? { tone: "guard", title: "虫よけが守った", text: `${event.card.name}が${event.crop}（${plotName(event.plotIndex)}）をねらったけれど、${event.blockedBy.name}が守ってくれた。${event.blockedBy.name}は役目を終えたよ。` }
            : { tone: "pest", title: "害虫がついた", text: `${event.card.name}が${event.crop}（${plotName(event.plotIndex)}）についた。収穫−1。` },
        });
        break;
      case "pestNoTarget":
        drawn.push({ card: event.card, event: { tone: "calm", title: "害虫が来たけれど", text: `${event.card.name}が来たけれど、育てている野菜がなかった。` } });
        break;
      case "weather":
        drawn.push({
          card: event.card,
          event: {
            tone: "weather",
            title: "天気のできごと",
            text: `${event.card.name}！${(event.card.months ?? 1) > 1 ? "今月と来月" : "今月"}はすべての収穫が−${event.card.penalty ?? 1}。${event.replaced ? `（${event.replaced.name}はおしまい）` : ""}`,
          },
        });
        break;
      case "weatherEnded":
        notes.push(`${event.card.name}がおさまった。`);
        break;
      case "finished":
        notes.push(`${event.crop}（${plotName(event.plotIndex)}）の収穫期間が終わった。${event.picks}回収穫できたよ。`);
        break;
      case "reshuffled":
        notes.push(`山札がなくなったので、捨て札${event.count}枚を混ぜて新しい山札にした。`);
        break;
      case "withered": {
        const crop = game.plots[event.plotIndex].crop;
        withered.push({
          plotIndex: event.plotIndex,
          crop: event.crop,
          window: crop ? windowLabel(game, crop.windowFrom, crop.windowTo) : "",
          hadCard: Boolean(crop?.harvestCard),
        });
        break;
      }
      default:
        break;
    }
  }
  const overlays: Overlay[] = [...state.overlays];
  // The withering happened at the end of the old month, so it is shown before the new month opens.
  if (withered.length) overlays.push({ kind: "wither", id: nextId(), withered });
  overlays.push({ kind: "month", id: nextId(), year: next.year, years: next.years, month: next.month, drawn, notes });
  return { ...state, game: next, log, selectedCardId: undefined, overlays, discardPrompt: undefined };
}

