import { cardDefs, expandDeck, isCompanionCrop, type Card, type CardType, type Family, type Quality } from "./cards";
import { createRandomState, nextRandom, shuffleWithState, type RandomState } from "./random";

export const GAME_SCHEMA_VERSION = 2;
export const PLOT_COUNT = 4;
export const LAST_MONTH = 12;
export const STARTING_HAND_SIZE = 7;
export const MONTHLY_DRAW_COUNT = 2;

export type CropSlot = {
  plant: Card;
  plantedMonth: number;
  harvested: boolean;
  pestPenalty: number;
  protectedTurns: number;
};

export type Plot = {
  crop?: CropSlot;
  lastFamily?: Family;
  repeatPenaltyPending: boolean;
};

export type HarvestRecord = {
  crop: string;
  quality: Quality;
  points: number;
  month: number;
  margin: number;
};

export type ActiveWeather = { name: string; turns: number; harvestPenalty: number };
export type ActionRecord = { cardName: string; cardType: CardType; kind: "plant" | "harvest" | "material" };

export type LastRoll = {
  die: number;
  modifier: number;
  total: number;
  difficulty: number;
  quality?: Quality;
  success: boolean;
};

export type GameState = {
  schemaVersion: typeof GAME_SCHEMA_VERSION;
  gameId: string;
  month: number;
  deck: Card[];
  hand: Card[];
  discard: Card[];
  plots: Plot[];
  plotActions: (ActionRecord | undefined)[][];
  lockedEvents: Record<string, number>;
  harvests: HarvestRecord[];
  lastRoll?: LastRoll;
  weather?: ActiveWeather;
  gameOver: boolean;
  randomState: RandomState;
};

export type GameMove =
  | { kind: "plant"; cardId: string; plotIndex: number }
  | { kind: "harvest"; cardId: string; plotIndex: number }
  | { kind: "material"; cardId: string; plotIndex: number }
  | { kind: "discard"; cardId: string };

export type GameTransition = { state: GameState; messages: string[]; error?: string };
export type CardAvailability = { playable: boolean; message: string };

export type HarvestPreview = LastRoll & {
  margin: number;
  points: number;
  cropLost: boolean;
};

export function createGame(options: { seed: number; gameId?: string }): GameState {
  const initialRandomState = createRandomState(options.seed);
  const gameId = options.gameId ?? `game-${initialRandomState}`;
  const cards = expandDeck(cardDefs).map((card) => ({ ...card, instanceId: `${gameId}-${card.instanceId}` }));
  const shuffled = shuffleWithState(cards, initialRandomState);
  const { hand, deck } = dealStartingHand(shuffled.items);

  return {
    schemaVersion: GAME_SCHEMA_VERSION,
    gameId,
    month: 1,
    deck,
    hand,
    discard: [],
    plots: Array.from({ length: PLOT_COUNT }, () => ({ repeatPenaltyPending: false })),
    plotActions: Array.from({ length: PLOT_COUNT }, () => Array.from({ length: LAST_MONTH }, () => undefined)),
    lockedEvents: {},
    harvests: [],
    gameOver: false,
    randomState: shuffled.state,
  };
}

export function getLegalMoves(state: GameState): GameMove[] {
  if (state.gameOver) return [];
  const moves: GameMove[] = [];
  for (const card of state.hand) {
    if ((state.lockedEvents[card.instanceId] ?? 0) > 0) continue;
    if ((card.type === "seed" || card.type === "seedling") && card.plantMonths?.includes(state.month)) {
      state.plots.forEach((plot, plotIndex) => {
        if (!plotActionUsed(state, plotIndex) && (!plot.crop || plot.crop.harvested)) {
          moves.push({ kind: "plant", cardId: card.instanceId, plotIndex });
        }
      });
    }
    if (card.type === "harvest" && card.harvestMonths?.includes(state.month)) {
      state.plots.forEach((plot, plotIndex) => {
        const plant = plot.crop?.plant;
        if (
          !plotActionUsed(state, plotIndex) &&
          plant &&
          !plot.crop?.harvested &&
          (!card.crop || plant.crop === card.crop) &&
          plant.harvestMonths?.includes(state.month)
        ) {
          moves.push({ kind: "harvest", cardId: card.instanceId, plotIndex });
        }
      });
    }
    if (card.type === "material") {
      state.plots.forEach((_, plotIndex) => {
        if (!plotActionUsed(state, plotIndex)) moves.push({ kind: "material", cardId: card.instanceId, plotIndex });
      });
    }
    if (card.type !== "pest" && card.type !== "weather") moves.push({ kind: "discard", cardId: card.instanceId });
  }
  return moves;
}

export function getMovesForCard(state: GameState, cardId: string): GameMove[] {
  return getLegalMoves(state).filter((move) => move.cardId === cardId);
}

export function getCardAvailability(state: GameState, cardId: string): CardAvailability {
  const card = state.hand.find((item) => item.instanceId === cardId);
  if (!card) return { playable: false, message: "手札にないカード" };
  if (state.gameOver) return { playable: false, message: "ゲーム終了" };
  const locked = state.lockedEvents[card.instanceId] ?? 0;
  if (locked > 0) return { playable: false, message: `発動中・残り${locked}か月` };
  if (card.type === "pest" || card.type === "weather") return { playable: false, message: "引いたとき自動発動" };
  const playableMoves = getMovesForCard(state, cardId).filter((move) => move.kind !== "discard");
  if (playableMoves.length > 0) {
    return {
      playable: true,
      message: card.type === "material" ? "今使える・資材枠へ" : card.type === "harvest" ? "今収穫できる" : "今植えられる",
    };
  }
  if (state.plots.every((_, plotIndex) => plotActionUsed(state, plotIndex))) {
    return { playable: false, message: "今月は全区画が行動済み" };
  }
  if (card.type === "seed" || card.type === "seedling") {
    if (!card.plantMonths?.includes(state.month)) return { playable: false, message: `植え付けは${formatMonths(card.plantMonths)}` };
    return { playable: false, message: "空き区画がない" };
  }
  if (card.type === "harvest") {
    const matchingCrop = state.plots.some((plot) => Boolean(plot.crop && plot.crop.plant.crop === card.crop && !plot.crop.harvested));
    if (!matchingCrop) return { playable: false, message: `${card.crop ?? "対応作物"}を先に育てる` };
    return { playable: false, message: `収穫時期は${formatMonths(card.harvestMonths)}` };
  }
  return { playable: false, message: "今は使えない" };
}

export function getMoveError(state: GameState, move: GameMove): string | undefined {
  if (state.gameOver) return "ゲームは終了している。";
  const card = state.hand.find((item) => item.instanceId === move.cardId);
  if (!card) return "そのカードは手札にない。";
  const locked = state.lockedEvents[card.instanceId] ?? 0;
  if (locked > 0) return `${card.name}は発動中。残り${locked}か月は使えない。`;
  if (move.kind === "discard") {
    if (card.type === "pest" || card.type === "weather") return `${card.name}は発動中のイベントなので廃棄できない。`;
    return undefined;
  }
  const plot = state.plots[move.plotIndex];
  if (!plot) return "存在しない区画。";
  if (plotActionUsed(state, move.plotIndex)) return `区画${move.plotIndex + 1}の${state.month}月はすでに行動済み。`;
  if (move.kind === "plant") {
    if (card.type !== "seed" && card.type !== "seedling") return "種カードか苗カードを選ぶ。";
    if (plot.crop && !plot.crop.harvested) return "その区画では作物が育っている。先に収穫しよう。";
    if (!card.plantMonths?.includes(state.month)) return `${card.name}の植え付け時期ではない。`;
    return undefined;
  }
  if (move.kind === "harvest") {
    if (card.type !== "harvest") return "収穫カードを選ぶ。";
    if (!plot.crop || plot.crop.harvested) return "その区画に収穫できる作物がない。";
    if (card.crop && plot.crop.plant.crop !== card.crop) return "対応する作物の収穫カードではない。";
    if (!card.harvestMonths?.includes(state.month) || !plot.crop.plant.harvestMonths?.includes(state.month)) {
      return `${card.crop ?? card.name}の収穫時期ではない。`;
    }
    return undefined;
  }
  if (card.type !== "material") return "資材カードを選ぶ。";
  return undefined;
}

export function applyGameMove(state: GameState, move: GameMove): GameTransition {
  const error = getMoveError(state, move);
  if (error) return { state, messages: [error], error };
  const card = state.hand.find((item) => item.instanceId === move.cardId)!;

  if (move.kind === "discard") {
    return {
      state: removeCard({ ...state, discard: [...state.discard, card] }, card),
      messages: [`${card.name}を廃棄した。`],
    };
  }

  if (move.kind === "plant") {
    const plot = state.plots[move.plotIndex];
    const repeatPenaltyPending = plot.lastFamily === card.family;
    const plots = state.plots.map((item, index) =>
      index === move.plotIndex
        ? {
            ...item,
            crop: { plant: card, plantedMonth: state.month, harvested: false, pestPenalty: 0, protectedTurns: 0 },
            repeatPenaltyPending,
            lastFamily: card.family,
          }
        : item,
    );
    const next = markPlotAction(removeCard({ ...state, plots }, card), move.plotIndex, actionRecordFor(card));
    const repeatText = repeatPenaltyPending ? " 同じ科の連作なので、収穫時に品質が1段階下がる。" : "";
    return { state: next, messages: [`区画${move.plotIndex + 1}に${card.name}を植えた。${repeatText}`] };
  }

  if (move.kind === "material") {
    const plots = state.plots.map((plot, index) => {
      if (index !== move.plotIndex) return plot;
      if (card.id === "compost") return { ...plot, repeatPenaltyPending: false };
      if (plot.crop && card.id === "ladybug") {
        return { ...plot, crop: { ...plot.crop, pestPenalty: 0, protectedTurns: Math.max(plot.crop.protectedTurns, 1) } };
      }
      if (plot.crop && ["tunnel", "mulch", "support-net", "hand-pollination", "spring-cover", "autumn-cover"].includes(card.id)) {
        return { ...plot, crop: { ...plot.crop, protectedTurns: Math.max(plot.crop.protectedTurns, 2) } };
      }
      return plot;
    });
    const next = markPlotAction(
      removeCard({ ...state, plots, discard: [...state.discard, card] }, card),
      move.plotIndex,
      actionRecordFor(card),
    );
    return { state: next, messages: [`区画${move.plotIndex + 1}に${card.name}を使った。${card.effect ?? ""}`] };
  }

  const random = nextRandom(state.randomState);
  const die = Math.floor(random.value * 6) + 1;
  const preview = previewHarvest(state, card, move.plotIndex, die);
  const plot = state.plots[move.plotIndex];
  const plots = state.plots.map((item, index) => {
    if (index !== move.plotIndex || !item.crop) return item;
    if (preview.cropLost) return { ...item, crop: undefined, repeatPenaltyPending: false };
    if (!preview.success) return item;
    return { ...item, crop: { ...item.crop, harvested: true }, repeatPenaltyPending: false };
  });
  const harvests = preview.quality
    ? [
        ...state.harvests,
        {
          crop: plot.crop?.plant.crop ?? card.crop ?? card.name,
          quality: preview.quality,
          points: preview.points,
          month: state.month,
          margin: preview.margin,
        },
      ]
    : state.harvests;
  const next = markPlotAction(
    removeCard(
      {
        ...state,
        randomState: random.state,
        plots,
        discard: [...state.discard, card],
        harvests,
        lastRoll: preview,
      },
      card,
    ),
    move.plotIndex,
    actionRecordFor(card),
  );
  const message = preview.quality
    ? `${card.crop}を収穫。出目${die}、補正${modifierText(preview.modifier)}、収穫値${preview.total}。品質は${preview.quality}、${preview.points}点。`
    : preview.cropLost
      ? `${card.crop}の収穫大失敗。収穫値${preview.total}。難しい作物だったので株ごと失った。`
      : plot.repeatPenaltyPending && preview.total > preview.difficulty
        ? `${card.crop}は判定に成功したが、連作障害で品質が良から失敗へ下がった。収穫時期内なら再挑戦できる。`
        : `${card.crop}の収穫失敗。収穫値${preview.total}。収穫時期内なら別の月に再挑戦できる。`;
  return { state: next, messages: [message] };
}

export function advanceMonth(state: GameState): GameTransition {
  if (state.gameOver) return { state, messages: ["ゲームは終了している。"], error: "ゲームは終了している。" };
  const nextMonth = state.month + 1;
  const weather = state.weather ? (state.weather.turns > 1 ? { ...state.weather, turns: state.weather.turns - 1 } : undefined) : undefined;
  const plots = state.plots.map((plot) =>
    plot.crop && plot.crop.protectedTurns > 0
      ? { ...plot, crop: { ...plot.crop, protectedTurns: plot.crop.protectedTurns - 1 } }
      : plot,
  );
  const eventTick = tickLockedEvents(state);
  if (nextMonth > LAST_MONTH) {
    return {
      state: { ...state, ...eventTick, plots, weather, lastRoll: undefined, gameOver: true },
      messages: [`12月終了。最終スコアは${scoreGame(state)}点。`],
    };
  }
  const prepared: GameState = {
    ...state,
    ...eventTick,
    month: nextMonth,
    plots,
    weather,
    lastRoll: undefined,
  };
  const drawn = drawCards(prepared, MONTHLY_DRAW_COUNT);
  return {
    state: drawn.state,
    messages: [`${nextMonth}月開始。月末処理で山札を${MONTHLY_DRAW_COUNT}枚引く。`, ...drawn.messages],
  };
}

export function drawCards(state: GameState, count: number): GameTransition {
  let next = state;
  const messages: string[] = [];
  for (let index = 0; index < count; index += 1) {
    if (next.deck.length === 0) {
      if (index === 0) messages.push("山札が空。今月はカードを引けなかった。");
      break;
    }
    const drawn = drawCard(next);
    next = drawn.state;
    messages.push(...drawn.messages);
  }
  return { state: next, messages };
}

export function drawCard(state: GameState): GameTransition {
  if (state.deck.length === 0) return { state, messages: ["山札が空。今月はカードを引けなかった。"] };
  const [card, ...deck] = state.deck;
  const next = { ...state, deck, hand: [...state.hand, card] };
  const triggered = card.type === "pest" || card.type === "weather" ? triggerEvent(next, card) : { state: next, messages: [] };
  return {
    state: triggered.state,
    messages: [
      `${card.name}を引いた${card.type === "pest" || card.type === "weather" ? "。すぐに発動し、期間中は手札に残る" : "。"}`,
      ...triggered.messages,
    ],
  };
}

export function previewHarvest(state: GameState, card: Card, plotIndex: number, die: number): HarvestPreview {
  if (!Number.isInteger(die) || die < 1 || die > 6) throw new Error("die must be an integer from 1 to 6");
  const plot = state.plots[plotIndex];
  if (!plot?.crop) throw new Error("plot has no crop");
  const modifier = getHarvestModifier(state, plotIndex);
  const difficulty = card.difficulty ?? plot.crop.plant.difficulty ?? 3;
  const total = die + modifier;
  const margin = total - difficulty;
  const baseQuality = margin > 0 ? qualityFromMargin(margin) : undefined;
  const quality = baseQuality ? applyRepeatPenalty(baseQuality, plot.repeatPenaltyPending) : undefined;
  const cropLost = !baseQuality && difficulty >= 4 && margin <= -2;
  return {
    die,
    modifier,
    total,
    difficulty,
    quality,
    success: Boolean(quality),
    margin,
    points: quality ? harvestPoints(card, quality) : 0,
    cropLost,
  };
}

export function getHarvestModifier(state: GameState, plotIndex: number): number {
  const plot = state.plots[plotIndex];
  if (!plot) return 0;
  const crop = plot.crop?.plant.crop;
  const companionBonus =
    crop &&
    [state.plots[plotIndex - 1], state.plots[plotIndex + 1]]
      .filter(Boolean)
      .some((neighbor) => neighbor.crop?.plant.crop && isCompanionCrop(crop, neighbor.crop.plant.crop))
      ? 1
      : 0;
  return companionBonus + (plot.crop?.protectedTurns ? 1 : 0) - (plot.crop?.pestPenalty ?? 0) - (state.weather?.harvestPenalty ?? 0);
}

export function plotActionUsed(state: GameState, plotIndex: number): boolean {
  return Boolean(state.plotActions[plotIndex]?.[state.month - 1]);
}

export function qualityFromMargin(margin: number): Quality {
  if (margin >= 3) return "秀";
  if (margin === 2) return "優";
  return "良";
}

export function applyRepeatPenalty(quality: Quality, penalty: boolean): Quality | undefined {
  if (!penalty) return quality;
  if (quality === "秀") return "優";
  if (quality === "優") return "良";
  return undefined;
}

export function qualityPoints(quality: Quality): number {
  return quality === "秀" ? 5 : quality === "優" ? 3 : 1;
}

export function harvestPoints(card: Card, quality: Quality): number {
  return qualityPoints(quality) + (card.points ?? 0);
}

export function scoreGame(state: Pick<GameState, "harvests">): number {
  return state.harvests.reduce((total, harvest) => total + harvest.points, 0);
}

export function evaluateScore(total: number): string {
  if (total >= 25) return "伝説の農家";
  if (total >= 15) return "名人農家";
  if (total >= 10) return "一人前農家";
  if (total >= 5) return "見習い農家";
  return "芽が出たばかり";
}

function triggerEvent(state: GameState, card: Card): GameTransition {
  const duration = card.durationMonths ?? 1;
  const lockedEvents = { ...state.lockedEvents, [card.instanceId]: duration };
  if (card.type === "weather") {
    const harvestPenalty = card.harvestPenalty ?? (card.id === "typhoon" ? 2 : 1);
    return {
      state: { ...state, lockedEvents, weather: { name: card.name, turns: duration, harvestPenalty } },
      messages: [`${card.name}が発生。${duration}か月のあいだ収穫判定-${harvestPenalty}。`],
    };
  }

  const candidates = state.plots.map((plot, index) => ({ plot, index })).filter(({ plot }) => plot.crop && !plot.crop.harvested);
  if (!candidates.length) {
    return { state: { ...state, lockedEvents }, messages: [`${card.name}が発生したが、対象になる作物はなかった。`] };
  }
  const sorted = [...candidates].sort((a, b) => {
    const aDifficulty = a.plot.crop?.plant.difficulty ?? 0;
    const bDifficulty = b.plot.crop?.plant.difficulty ?? 0;
    const aAge = state.month - (a.plot.crop?.plantedMonth ?? state.month);
    const bAge = state.month - (b.plot.crop?.plantedMonth ?? state.month);
    return card.id === "cutworm" ? aAge - bAge || bDifficulty - aDifficulty : bDifficulty - aDifficulty;
  });
  const random = nextRandom(state.randomState);
  const chosen = sorted[Math.floor(random.value * Math.min(2, sorted.length))];
  const wasProtected = Boolean(chosen.plot.crop?.protectedTurns);
  const plots = state.plots.map((plot, index) => {
    if (index !== chosen.index || !plot.crop) return plot;
    if (plot.crop.protectedTurns > 0) {
      return { ...plot, crop: { ...plot.crop, protectedTurns: plot.crop.protectedTurns - 1 } };
    }
    const extra = card.id === "cutworm" && (plot.crop.plant.difficulty ?? 0) >= 4 ? 2 : card.pestPenalty ?? 1;
    return { ...plot, crop: { ...plot.crop, pestPenalty: plot.crop.pestPenalty + extra } };
  });
  const protectedText = wasProtected
    ? "保護効果で軽減した。"
    : card.id === "cutworm" && (chosen.plot.crop?.plant.difficulty ?? 0) >= 4
      ? "収穫値-2。"
      : "収穫値-1。";
  return {
    state: { ...state, plots, lockedEvents, randomState: random.state },
    messages: [`${card.name}発生。区画${chosen.index + 1}に影響。${protectedText}`],
  };
}

function tickLockedEvents(state: GameState): Pick<GameState, "hand" | "discard" | "lockedEvents"> {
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

function markPlotAction(state: GameState, plotIndex: number, record: ActionRecord): GameState {
  return {
    ...state,
    plotActions: state.plotActions.map((row, index) =>
      index === plotIndex ? row.map((value, monthIndex) => (monthIndex === state.month - 1 ? record : value)) : row,
    ),
  };
}

function actionRecordFor(card: Card): ActionRecord {
  return {
    cardName: card.name,
    cardType: card.type,
    kind: card.type === "material" ? "material" : card.type === "harvest" ? "harvest" : "plant",
  };
}

function removeCard(state: GameState, card: Card): GameState {
  return { ...state, hand: state.hand.filter((item) => item.instanceId !== card.instanceId) };
}

function modifierText(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

function formatMonths(months?: readonly number[]): string {
  if (!months?.length) return "未設定";
  return `${months.map((month) => `${month}月`).join("・")}`;
}

function dealStartingHand(cards: readonly Card[]): { hand: Card[]; deck: Card[] } {
  const isEasyPlant = (card: Card) => (card.type === "seed" || card.type === "seedling") && (card.difficulty ?? 6) <= 2;
  const starterPlant =
    cards.find((card) => isEasyPlant(card) && card.plantMonths?.includes(2)) ??
    cards.find((card) => isEasyPlant(card) && card.plantMonths?.includes(3));
  const starterHarvest = starterPlant?.crop
    ? cards.find((card) => card.type === "harvest" && card.crop === starterPlant.crop)
    : undefined;
  const selectedIds = new Set<string>();
  const hand: Card[] = [];
  for (const card of [starterPlant, starterHarvest]) {
    if (card && !selectedIds.has(card.instanceId)) {
      hand.push(card);
      selectedIds.add(card.instanceId);
    }
  }
  for (const card of cards) {
    if (hand.length >= STARTING_HAND_SIZE) break;
    const isEvent = card.type === "pest" || card.type === "weather";
    if (!isEvent && !selectedIds.has(card.instanceId)) {
      hand.push(card);
      selectedIds.add(card.instanceId);
    }
  }
  return { hand, deck: cards.filter((card) => !selectedIds.has(card.instanceId)) };
}
