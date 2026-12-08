import { cardDefsForLevel, expandDeck, formatMonthRanges, isCompanionCrop, LEVELS, type Card, type Level, type CardType, type Family, type Quality } from "./cards";
import { createRandomState, nextRandom, shuffleWithState, type RandomState } from "./random";

export const GAME_SCHEMA_VERSION = 4;
export const PLOT_COUNT = 4;
export const LAST_MONTH = 12;
export const STARTING_HAND_SIZE = 7;
export const MONTHLY_DRAW_COUNT = 2;

export type CropSlot = {
  plant: Card;
  plantedMonth: number;
  /** Absolute month count since the game began ((year - 1) * 12 + month). */
  plantedTurn: number;
  /** Kept for saved-state compatibility; a harvested crop now leaves the plot. */
  harvested: boolean;
  pestPenalty: number;
  protectedTurns: number;
};

/** Something a card did to a plot, kept so the field can say what is going on in words. */
export type PlotEffect = {
  cardId: string;
  source: string;
  kind: "protect" | "pest" | "blocked" | "soil";
  text: string;
  year: number;
  month: number;
};

export type Plot = {
  crop?: CropSlot;
  lastFamily?: Family;
  repeatPenaltyPending: boolean;
  /** 牛糞たい肥 used on an empty plot: the next planting skips the repeat-planting penalty. */
  soilPrepared?: boolean;
  effects?: PlotEffect[];
};

export type HarvestRecord = {
  crop: string;
  quality: Quality;
  points: number;
  year?: number;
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
  level: Level;
  year: number;
  years: number;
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

export function createGame(options: { seed: number; gameId?: string; level?: Level }): GameState {
  const initialRandomState = createRandomState(options.seed);
  const gameId = options.gameId ?? `game-${initialRandomState}`;
  const level = options.level ?? "hard";
  const cards = expandDeck(cardDefsForLevel(level)).map((card) => ({ ...card, instanceId: `${gameId}-${card.instanceId}` }));
  const shuffled = shuffleWithState(cards, initialRandomState);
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
        if (!plotActionUsed(state, plotIndex) && materialHasTarget(state, card, plotIndex)) moves.push({ kind: "material", cardId: card.instanceId, plotIndex });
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
  if (card.type === "material") return { playable: false, message: "野菜が育っている区画に使う" };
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
  if (!materialHasTarget(state, card, move.plotIndex)) return `${card.name}は野菜が育っている区画に使う。`;
  return undefined;
}

/** 牛糞たい肥 also prepares an empty plot; every other material needs a growing crop to act on. */
export function materialHasTarget(state: GameState, card: Card, plotIndex: number): boolean {
  const plot = state.plots[plotIndex];
  if (!plot) return false;
  if (card.id === "compost") return true;
  return Boolean(plot.crop && !plot.crop.harvested);
}

export function currentTurn(state: Pick<GameState, "year" | "month">): number {
  return (state.year - 1) * LAST_MONTH + state.month;
}

function effectAt(state: GameState, card: Card, kind: PlotEffect["kind"], text: string): PlotEffect {
  return { cardId: card.id, source: card.name, kind, text, year: state.year, month: state.month };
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
    const sameFamily = plot.lastFamily === card.family;
    const repeatPenaltyPending = sameFamily && !plot.soilPrepared;
    const effects: PlotEffect[] = plot.soilPrepared
      ? [
          {
            cardId: "compost",
            source: "牛糞たい肥",
            kind: "soil",
            text: sameFamily ? "土づくり済み：連作障害を防いだ" : "土づくり済みのふかふかの土",
            year: state.year,
            month: state.month,
          },
        ]
      : [];
    const plots = state.plots.map((item, index) =>
      index === move.plotIndex
        ? {
            ...item,
            crop: { plant: card, plantedMonth: state.month, plantedTurn: currentTurn(state), harvested: false, pestPenalty: 0, protectedTurns: 0 },
            repeatPenaltyPending,
            soilPrepared: false,
            effects,
            lastFamily: card.family,
          }
        : item,
    );
    const next = markPlotAction(removeCard({ ...state, plots }, card), move.plotIndex, actionRecordFor(card));
    const repeatText = repeatPenaltyPending
      ? " 同じ科の連作なので、収穫時に品質が1段階下がる。"
      : sameFamily && plot.soilPrepared
        ? " 同じ科だが、たい肥の土づくりで連作障害を防いだ。"
        : "";
    return { state: next, messages: [`区画${move.plotIndex + 1}に${card.name}を植えた。${repeatText}`] };
  }

  if (move.kind === "material") {
    let resultText = "";
    const plots = state.plots.map((plot, index) => {
      if (index !== move.plotIndex) return plot;
      const effects = plot.effects ?? [];
      if (card.id === "compost") {
        if (!plot.crop) {
          resultText = "土づくりをした。次に植える野菜は連作障害にならない。";
          return { ...plot, soilPrepared: true, effects: [effectAt(state, card, "soil", "土づくり：次に植える野菜の連作障害を防ぐ")] };
        }
        if (plot.repeatPenaltyPending) {
          resultText = "連作障害をなくした。";
          return { ...plot, repeatPenaltyPending: false, effects: [...effects, effectAt(state, card, "soil", "連作障害をなくした")] };
        }
        resultText = "土が元気になり、1か月のあいだ収穫値+1。";
        return {
          ...plot,
          crop: { ...plot.crop, protectedTurns: Math.max(plot.crop.protectedTurns, 1) },
          effects: [...effects, effectAt(state, card, "protect", "土づくり：収穫値+1")],
        };
      }
      if (plot.crop && card.id === "ladybug") {
        const hadPest = plot.crop.pestPenalty > 0;
        resultText = hadPest ? "害虫を食べてくれた。1か月保護する。" : "1か月、害虫から守ってくれる。";
        return {
          ...plot,
          crop: { ...plot.crop, pestPenalty: 0, protectedTurns: Math.max(plot.crop.protectedTurns, 1) },
          effects: [
            ...effects.filter((effect) => effect.kind !== "pest"),
            effectAt(state, card, "protect", hadPest ? "害虫を退治・保護で収穫値+1" : "害虫から守る・保護で収穫値+1"),
          ],
        };
      }
      if (plot.crop) {
        resultText = "2か月のあいだ保護する（収穫値+1・害虫を1回防ぐ）。";
        return {
          ...plot,
          crop: { ...plot.crop, protectedTurns: Math.max(plot.crop.protectedTurns, 2) },
          effects: [...effects, effectAt(state, card, "protect", "保護：収穫値+1・害虫を1回防ぐ")],
        };
      }
      return plot;
    });
    const next = markPlotAction(
      removeCard({ ...state, plots, discard: [...state.discard, card] }, card),
      move.plotIndex,
      actionRecordFor(card),
    );
    return { state: next, messages: [`区画${move.plotIndex + 1}に${card.name}を使った。${resultText}`] };
  }

  const random = nextRandom(state.randomState);
  const die = Math.floor(random.value * 6) + 1;
  const preview = previewHarvest(state, card, move.plotIndex, die);
  const plot = state.plots[move.plotIndex];
  const plots = state.plots.map((item, index) => {
    if (index !== move.plotIndex || !item.crop) return item;
    if (preview.cropLost) return { ...item, crop: undefined, repeatPenaltyPending: false, effects: [] };
    if (!preview.success) return item;
    // A harvested crop leaves the plot; the family stays recorded for the repeat-planting rule.
    return { ...item, crop: undefined, repeatPenaltyPending: false, effects: [] };
  });
  const harvests = preview.quality
    ? [
        ...state.harvests,
        {
          crop: plot.crop?.plant.crop ?? card.crop ?? card.name,
          quality: preview.quality,
          points: preview.points,
          year: state.year,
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
  const years = state.years ?? 1;
  const finished = state.month >= LAST_MONTH && state.year >= years;
  const newYear = state.month >= LAST_MONTH && !finished;
  const nextMonth = newYear ? 1 : state.month + 1;
  const nextYear = newYear ? state.year + 1 : state.year;
  const nextTurn = currentTurn(state) + 1;
  const lastTurn = years * LAST_MONTH;
  const weather = state.weather ? (state.weather.turns > 1 ? { ...state.weather, turns: state.weather.turns - 1 } : undefined) : undefined;
  const witherMessages: string[] = [];
  const plots = state.plots.map((plot, index) => {
    if (plot.crop && !finished && isCropPastSeason(plot.crop, nextTurn, lastTurn)) {
      witherMessages.push(`区画${index + 1}の${plot.crop.plant.crop}は収穫時期を過ぎて枯れた。畑を片付けた。`);
      return { ...plot, crop: undefined, repeatPenaltyPending: false, effects: [] };
    }
    if (plot.crop && plot.crop.protectedTurns > 0) {
      const protectedTurns = plot.crop.protectedTurns - 1;
      // Protection that has run out no longer needs to be listed on the plot.
      const effects = protectedTurns > 0 ? plot.effects : (plot.effects ?? []).filter((effect) => effect.kind !== "protect");
      return { ...plot, crop: { ...plot.crop, protectedTurns }, effects };
    }
    return plot;
  });
  const eventTick = tickLockedEvents(state);
  if (finished) {
    return {
      state: { ...state, ...eventTick, plots, weather, lastRoll: undefined, gameOver: true },
      messages: [`${years > 1 ? `${state.year}年目の` : ""}12月終了。最終スコアは${scoreGame(state)}点。`],
    };
  }
  const prepared: GameState = {
    ...state,
    ...eventTick,
    year: nextYear,
    month: nextMonth,
    plots,
    weather,
    lastRoll: undefined,
    plotActions: newYear ? state.plotActions.map((row) => row.map(() => undefined)) : state.plotActions,
  };
  const drawn = drawCards(prepared, MONTHLY_DRAW_COUNT);
  return {
    state: drawn.state,
    messages: [`${newYear ? `${nextYear}年目の` : ""}${nextMonth}月開始。月末処理で山札を${MONTHLY_DRAW_COUNT}枚引く。`, ...witherMessages, ...drawn.messages],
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
  const guaranteed = LEVELS[state.level ?? "hard"].guaranteedHarvest;
  const quality = (baseQuality ? applyRepeatPenalty(baseQuality, plot.repeatPenaltyPending) : undefined) ?? (guaranteed ? "良" : undefined);
  const cropLost = !quality && difficulty >= 4 && margin <= -2;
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

export type HarvestModifierBreakdown = {
  companion: number;
  companionWith?: string;
  protection: number;
  pest: number;
  weather: number;
  total: number;
};

export function getHarvestModifierBreakdown(state: GameState, plotIndex: number): HarvestModifierBreakdown {
  const plot = state.plots[plotIndex];
  if (!plot) return { companion: 0, protection: 0, pest: 0, weather: 0, total: 0 };
  const crop = plot.crop?.plant.crop;
  const partner = crop
    ? [state.plots[plotIndex - 1], state.plots[plotIndex + 1]]
        .filter(Boolean)
        .map((neighbor) => neighbor.crop?.plant.crop)
        .find((neighborCrop) => neighborCrop && isCompanionCrop(crop, neighborCrop))
    : undefined;
  const companion = partner ? 1 : 0;
  const protection = plot.crop?.protectedTurns ? 1 : 0;
  const pest = -(plot.crop?.pestPenalty ?? 0);
  const weather = -(state.weather?.harvestPenalty ?? 0);
  return { companion, companionWith: partner, protection, pest, weather, total: companion + protection + pest + weather };
}

export function getHarvestModifier(state: GameState, plotIndex: number): number {
  return getHarvestModifierBreakdown(state, plotIndex).total;
}

export type HarvestOdds = { success: number; 秀: number; 優: number; 良: number };

/** Probability of each outcome over the six die faces, without consuming randomness. */
export function getHarvestOdds(state: GameState, cardId: string, plotIndex: number): HarvestOdds {
  const card = state.hand.find((item) => item.instanceId === cardId);
  const odds: HarvestOdds = { success: 0, 秀: 0, 優: 0, 良: 0 };
  if (!card || !state.plots[plotIndex]?.crop) return odds;
  for (let die = 1; die <= 6; die += 1) {
    const quality = previewHarvest(state, card, plotIndex, die).quality;
    if (quality) {
      odds[quality] += 1;
      odds.success += 1;
    }
  }
  return { success: odds.success / 6, 秀: odds.秀 / 6, 優: odds.優 / 6, 良: odds.良 / 6 };
}

/**
 * A crop withers when no harvest month is left in its life: from `turn` up to 12 months after planting
 * (and not past the end of the game).
 */
export function isCropPastSeason(crop: CropSlot, turn: number, lastTurn: number = LAST_MONTH): boolean {
  if (crop.harvested) return false;
  const planted = crop.plantedTurn ?? crop.plantedMonth;
  const end = Math.min(planted + LAST_MONTH - 1, lastTurn);
  for (let t = turn; t <= end; t += 1) {
    if (crop.plant.harvestMonths?.includes(((t - 1) % LAST_MONTH) + 1)) return false;
  }
  return true;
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

/** Solo rating ladder, lowest first. */
export const RANKS = [
  { min: 0, name: "芽が出たばかり" },
  { min: 5, name: "見習い農家" },
  { min: 10, name: "一人前農家" },
  { min: 15, name: "名人農家" },
  { min: 25, name: "伝説の農家" },
] as const;

/** The ladder scales with the length of the game: each year of play raises every line. */
export function ranksFor(years = 1): { min: number; name: string }[] {
  return RANKS.map((rank) => ({ min: rank.min * years, name: rank.name }));
}

export function evaluateScore(total: number, years = 1): string {
  return [...ranksFor(years)].reverse().find((rank) => total >= rank.min)?.name ?? RANKS[0].name;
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
    const aAge = currentTurn(state) - (a.plot.crop?.plantedTurn ?? currentTurn(state));
    const bAge = currentTurn(state) - (b.plot.crop?.plantedTurn ?? currentTurn(state));
    return card.id === "cutworm" ? aAge - bAge || bDifficulty - aDifficulty : bDifficulty - aDifficulty;
  });
  const random = nextRandom(state.randomState);
  const chosen = sorted[Math.floor(random.value * Math.min(2, sorted.length))];
  const wasProtected = Boolean(chosen.plot.crop?.protectedTurns);
  const plots = state.plots.map((plot, index) => {
    if (index !== chosen.index || !plot.crop) return plot;
    const effects = plot.effects ?? [];
    if (plot.crop.protectedTurns > 0) {
      const protectedTurns = plot.crop.protectedTurns - 1;
      const guard = [...effects].reverse().find((effect) => effect.kind === "protect");
      const kept = protectedTurns > 0 ? effects : effects.filter((effect) => effect.kind !== "protect");
      return {
        ...plot,
        crop: { ...plot.crop, protectedTurns },
        effects: [...kept, effectAt(state, card, "blocked", `${guard ? guard.source : "保護"}で被害を防いだ`)],
      };
    }
    const extra = card.id === "cutworm" && (plot.crop.plant.difficulty ?? 0) >= 4 ? 2 : card.pestPenalty ?? 1;
    return {
      ...plot,
      crop: { ...plot.crop, pestPenalty: plot.crop.pestPenalty + extra },
      effects: [...effects, effectAt(state, card, "pest", `収穫値−${extra}（てんとう虫で退治できる）`)],
    };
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
  return formatMonthRanges(months);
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
