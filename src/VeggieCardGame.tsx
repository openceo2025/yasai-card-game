import { useMemo, useReducer, useState, type DragEvent } from "react";
import { cardDefs, isCompanionCrop, type Card, type CardDef, type CardType, type Family, type Quality } from "./game/cards";

type CropSlot = {
  plant: Card;
  plantedMonth: number;
  harvested: boolean;
  pestPenalty: number;
  protectedTurns: number;
};
type Plot = {
  crop?: CropSlot;
  lastFamily?: Family;
  repeatPenaltyPending: boolean;
};
type HarvestRecord = { crop: string; quality: Quality; points: number; month: number };
type ActiveWeather = { name: string; turns: number; harvestPenalty: number };
type ActionRecord = { cardName: string; cardType: CardType; kind: "plant" | "harvest" | "material" };
type DropTarget = "crop" | "material" | "discard";

type GameState = {
  gameId: number;
  month: number;
  deck: Card[];
  hand: Card[];
  discard: Card[];
  plots: Plot[];
  plotActions: (ActionRecord | undefined)[][];
  lockedEvents: Record<string, number>;
  harvests: HarvestRecord[];
  selectedCardId?: string;
  selectedPlot?: number;
  lastRoll?: { die: number; modifier: number; total: number; difficulty: number; quality?: Quality; success: boolean };
  weather?: ActiveWeather;
  log: string[];
  gameOver: boolean;
};

type Action =
  | { type: "selectCard"; id?: string }
  | { type: "selectPlot"; index: number }
  | { type: "dropCard"; cardId: string; plotIndex?: number; target: DropTarget }
  | { type: "endMonth" }
  | { type: "restart" };

const monthNames = ["", "1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];
let nextGameId = 1;

function buildDeck(gameId: number): Card[] {
  const cards = cardDefs.flatMap((def) =>
    Array.from({ length: def.copies }, (_, index) => ({ ...def, instanceId: `${gameId}-${def.id}-${index + 1}` })),
  );
  return shuffle(cards);
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createInitialState(): GameState {
  const gameId = nextGameId++;
  let deck = buildDeck(gameId);
  const hand = deck.splice(0, 5).filter((card) => card.type !== "pest" && card.type !== "weather");

  return {
    gameId,
    month: 1,
    deck,
    hand,
    discard: [],
    plots: Array.from({ length: 4 }, () => ({ repeatPenaltyPending: false })),
    plotActions: Array.from({ length: 4 }, () => Array.from({ length: 12 }, () => undefined)),
    lockedEvents: {},
    harvests: [],
    log: ["1月開始。土づくりは省略され、4区画すべてが最初から使える。カードを区画へドラッグして行動する。"],
    gameOver: false,
  };
}

function reducer(state: GameState, action: Action): GameState {
  if (action.type === "restart") return createInitialState();
  if (state.gameOver) return state;

  switch (action.type) {
    case "selectCard":
      return { ...state, selectedCardId: action.id };
    case "selectPlot":
      return { ...state, selectedPlot: action.index };
    case "dropCard":
      return dropCard(state, action.cardId, action.target, action.plotIndex);
    case "endMonth":
      return endMonth(state);
    default:
      return state;
  }
}

function dropCard(state: GameState, cardId: string, target: DropTarget, plotIndex?: number): GameState {
  const card = state.hand.find((item) => item.instanceId === cardId);
  if (!card) return addLog(state, "そのカードは手札にない。");
  const prepared = { ...state, selectedCardId: cardId, selectedPlot: plotIndex };

  if (target === "discard") return discardCard(prepared, card);
  if (plotIndex === undefined) return addLog(prepared, "区画を選んでからカードを置く。");
  if (card.type === "pest" || card.type === "weather") return addLog(prepared, "病害虫と天候は引いた瞬間に発動するカード。手札から区画へは置かない。");
  if (target === "material") return card.type === "material" ? takePlotAction(prepared, plotIndex, useMaterial) : addLog(prepared, "資材枠には資材カードを置く。");
  if (card.type === "seed" || card.type === "seedling") return takePlotAction(prepared, plotIndex, plantCrop);
  if (card.type === "harvest") return takePlotAction(prepared, plotIndex, harvestCrop);
  return addLog(prepared, "作物枠には種・苗・収穫カードを置く。");
}

function takePlotAction(state: GameState, plotIndex: number, fn: (state: GameState, plotIndex: number) => GameState): GameState {
  if (plotActionUsed(state, plotIndex)) return addLog(state, `区画${plotIndex + 1}の${monthNames[state.month]}はすでに行動済み。`);
  const beforeCard = selectedCard(state);
  const next = fn(state, plotIndex);
  if (!beforeCard || !didMateriallyChange(state, next)) return next;
  return markPlotAction(next, plotIndex, actionRecordFor(beforeCard));
}

function didMateriallyChange(before: GameState, after: GameState): boolean {
  return (
    before.hand !== after.hand ||
    before.discard !== after.discard ||
    before.plots !== after.plots ||
    before.harvests !== after.harvests ||
    before.lastRoll !== after.lastRoll ||
    before.weather !== after.weather
  );
}

function drawCard(state: GameState): GameState {
  if (state.deck.length === 0) return addLog(state, "山札が空。今月はカードを引けなかった。");
  const [card, ...deck] = state.deck;
  let next: GameState = { ...state, deck, hand: [...state.hand, card] };
  if (card.type === "pest" || card.type === "weather") next = triggerDrawEvent(next, card);
  return addLog(next, `${card.name}を引いた${card.type === "pest" || card.type === "weather" ? "。すぐに発動し、期間中は手札に残る" : "。"}`);
}

function plantCrop(state: GameState, plotIndex: number): GameState {
  const card = selectedCard(state);
  if (!card || (card.type !== "seed" && card.type !== "seedling")) return addLog(state, "種カードか苗カードを選ぶ。");
  const plot = state.plots[plotIndex];
  if (plot.crop && !plot.crop.harvested) return addLog(state, "その区画では作物が育っている。先に収穫しよう。");
  if (!card.plantMonths?.includes(state.month)) return addLog(state, `${card.name}の植え付け時期ではない。`);
  const repeatPenaltyPending = plot.lastFamily === card.family;
  const crop: CropSlot = { plant: card, plantedMonth: state.month, harvested: false, pestPenalty: 0, protectedTurns: 0 };
  const plots = state.plots.map((item, index) =>
    index === plotIndex ? { ...item, crop, repeatPenaltyPending, lastFamily: card.family } : item,
  );
  const repeatText = repeatPenaltyPending ? " 同じ科の連作なので、収穫時に品質が1段階下がる。" : "";
  return removeFromHand(addLog({ ...state, plots }, `区画${plotIndex + 1}に${card.name}を植えた。${repeatText}`), card);
}

function harvestCrop(state: GameState, plotIndex: number): GameState {
  const card = selectedCard(state);
  if (!card || card.type !== "harvest") return addLog(state, "収穫カードを選ぶ。");
  const plot = state.plots[plotIndex];
  if (!plot.crop || plot.crop.harvested) return addLog(state, "その区画に収穫できる作物がない。");
  if (card.crop && plot.crop.plant.crop !== card.crop) return addLog(state, "対応する作物の収穫カードではない。");
  if (!card.harvestMonths?.includes(state.month) || !plot.crop.plant.harvestMonths?.includes(state.month)) return addLog(state, `${card.crop}の収穫時期ではない。`);

  const die = Math.floor(Math.random() * 6) + 1;
  const modifier = getCompanionBonus(state.plots, plotIndex) + (plot.crop.protectedTurns > 0 ? 1 : 0) - plot.crop.pestPenalty - (state.weather?.harvestPenalty ?? 0);
  const difficulty = card.difficulty ?? plot.crop.plant.difficulty ?? 3;
  const total = die + modifier;
  const margin = total - difficulty;
  const success = total > difficulty;
  const baseQuality = success ? qualityFromMargin(margin) : undefined;
  const quality = baseQuality ? applyRepeatPenalty(baseQuality, plot.repeatPenaltyPending) : undefined;
  const points = quality ? harvestPoints(card, quality) : 0;
  const cropLost = !quality && difficulty >= 4 && margin <= -2;

  const plots = state.plots.map((item, index) => {
    if (index !== plotIndex || !item.crop) return item;
    if (cropLost) return { ...item, crop: undefined, repeatPenaltyPending: false };
    if (!success) return item;
    return { ...item, crop: { ...item.crop, harvested: true }, repeatPenaltyPending: false };
  });
  const harvests = quality ? [...state.harvests, { crop: plot.crop.plant.crop ?? card.crop ?? card.name, quality, points, month: state.month }] : state.harvests;
  const text = success
    ? `${card.crop}を収穫。出目${die}、補正${modifierText(modifier)}、収穫値${total}。品質は${quality}、${points}点。`
    : cropLost
      ? `${card.crop}の収穫大失敗。収穫値${total}。難しい作物だったので株ごと失った。`
      : `${card.crop}の収穫失敗。収穫値${total}。収穫時期内なら別の月に再挑戦できる。`;
  return removeFromHand(addLog({ ...state, plots, discard: [...state.discard, card], harvests, lastRoll: { die, modifier, total, difficulty, quality, success } }, text), card);
}

function useMaterial(state: GameState, plotIndex: number): GameState {
  const card = selectedCard(state);
  if (!card || card.type !== "material") return addLog(state, "資材カードを選ぶ。");
  const plots = state.plots.map((plot, index) => {
    if (index !== plotIndex) return plot;
    if (card.id === "compost") return { ...plot, repeatPenaltyPending: false };
    if (plot.crop && card.id === "ladybug") return { ...plot, crop: { ...plot.crop, pestPenalty: 0, protectedTurns: Math.max(plot.crop.protectedTurns, 1) } };
    if (plot.crop && ["tunnel", "mulch", "support-net", "hand-pollination", "spring-cover", "autumn-cover"].includes(card.id)) {
      return { ...plot, crop: { ...plot.crop, protectedTurns: Math.max(plot.crop.protectedTurns, 2) } };
    }
    return plot;
  });
  return removeFromHand(addLog({ ...state, plots, discard: [...state.discard, card] }, `区画${plotIndex + 1}に${card.name}を使った。${card.effect ?? ""}`), card);
}

function triggerDrawEvent(state: GameState, card: Card): GameState {
  const duration = card.durationMonths ?? 1;
  const lockedEvents = { ...state.lockedEvents, [card.instanceId]: duration };
  if (card.type === "weather") {
    const harvestPenalty = card.harvestPenalty ?? (card.id === "typhoon" ? 2 : 1);
    return addLog(
      { ...state, lockedEvents, weather: { name: card.name, turns: duration, harvestPenalty } },
      `${card.name}が発生。${duration}か月のあいだ収穫判定-${harvestPenalty}。`,
    );
  }
  return applyPest({ ...state, lockedEvents }, card);
}

function applyPest(state: GameState, card: Card): GameState {
  const candidates = state.plots.map((plot, index) => ({ plot, index })).filter(({ plot }) => plot.crop && !plot.crop.harvested);
  if (!candidates.length) return addLog(state, `${card.name}が発生したが、対象になる作物はなかった。`);
  const sorted = [...candidates].sort((a, b) => {
    const aDifficulty = a.plot.crop?.plant.difficulty ?? 0;
    const bDifficulty = b.plot.crop?.plant.difficulty ?? 0;
    const aAge = state.month - (a.plot.crop?.plantedMonth ?? state.month);
    const bAge = state.month - (b.plot.crop?.plantedMonth ?? state.month);
    return card.id === "cutworm" ? aAge - bAge || bDifficulty - aDifficulty : bDifficulty - aDifficulty;
  });
  const chosen = sorted[Math.floor(Math.random() * Math.min(2, sorted.length))];
  const plots = state.plots.map((plot, index) => {
    if (index !== chosen.index || !plot.crop) return plot;
    if (plot.crop.protectedTurns > 0) return { ...plot, crop: { ...plot.crop, protectedTurns: plot.crop.protectedTurns - 1 } };
    const extra = card.id === "cutworm" && (plot.crop.plant.difficulty ?? 0) >= 4 ? 2 : card.pestPenalty ?? 1;
    return { ...plot, crop: { ...plot.crop, pestPenalty: plot.crop.pestPenalty + extra } };
  });
  const protectedText = chosen.plot.crop?.protectedTurns ? "保護効果で軽減した。" : card.id === "cutworm" && (chosen.plot.crop?.plant.difficulty ?? 0) >= 4 ? "収穫値-2。" : "収穫値-1。";
  return addLog({ ...state, plots }, `${card.name}発生。区画${chosen.index + 1}に影響。${protectedText}`);
}

function discardCard(state: GameState, card: Card): GameState {
  if ((state.lockedEvents[card.instanceId] ?? 0) > 0) return addLog(state, `${card.name}は発動中。残り${state.lockedEvents[card.instanceId]}か月は廃棄できない。`);
  return removeFromHand(addLog({ ...state, discard: [...state.discard, card] }, `${card.name}を廃棄した。`), card);
}

function endMonth(state: GameState): GameState {
  const nextMonth = state.month + 1;
  const weather = state.weather ? (state.weather.turns > 1 ? { ...state.weather, turns: state.weather.turns - 1 } : undefined) : undefined;
  const plots = state.plots.map((plot) => (plot.crop && plot.crop.protectedTurns > 0 ? { ...plot, crop: { ...plot.crop, protectedTurns: plot.crop.protectedTurns - 1 } } : plot));
  const eventTick = tickLockedEvents(state);
  if (nextMonth > 12) {
    return addLog({ ...state, ...eventTick, plots, weather, gameOver: true }, `12月終了。最終スコアは${score(state.harvests)}点。`);
  }
  return drawCard(
    addLog(
      {
        ...state,
        ...eventTick,
        month: nextMonth,
        plots,
        weather,
        selectedCardId: undefined,
        selectedPlot: undefined,
        lastRoll: undefined,
      },
      `${monthNames[nextMonth]}開始。月末処理で山札を自動的に1枚引く。`,
    ),
  );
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

function selectedCard(state: GameState): Card | undefined {
  return state.hand.find((card) => card.instanceId === state.selectedCardId);
}

function removeFromHand(state: GameState, card: Card): GameState {
  return { ...state, hand: state.hand.filter((item) => item.instanceId !== card.instanceId), selectedCardId: undefined };
}

function addLog(state: GameState, message: string): GameState {
  return { ...state, log: [message, ...state.log].slice(0, 10) };
}

function plotActionUsed(state: GameState, plotIndex: number): boolean {
  return Boolean(state.plotActions[plotIndex][state.month - 1]);
}

function isCardPlayableNow(state: GameState, card: Card): boolean {
  if (state.gameOver) return false;
  if ((state.lockedEvents[card.instanceId] ?? 0) > 0) return false;
  if (card.type === "pest" || card.type === "weather") return false;

  const actionOpenPlots = state.plots
    .map((plot, plotIndex) => ({ plot, plotIndex }))
    .filter(({ plotIndex }) => !plotActionUsed(state, plotIndex));

  if (card.type === "material") return actionOpenPlots.length > 0;

  if (card.type === "seed" || card.type === "seedling") {
    if (!card.plantMonths?.includes(state.month)) return false;
    return actionOpenPlots.some(({ plot }) => !plot.crop || plot.crop.harvested);
  }

  if (card.type === "harvest") {
    if (!card.harvestMonths?.includes(state.month)) return false;
    return actionOpenPlots.some(({ plot }) => {
      const crop = plot.crop;
      if (!crop || crop.harvested) return false;
      if (card.crop && crop.plant.crop !== card.crop) return false;
      return Boolean(crop.plant.harvestMonths?.includes(state.month));
    });
  }

  return false;
}

function markPlotAction(state: GameState, plotIndex: number, record: ActionRecord): GameState {
  return {
    ...state,
    plotActions: state.plotActions.map((row, index) => (index === plotIndex ? row.map((value, monthIndex) => (monthIndex === state.month - 1 ? record : value)) : row)),
  };
}

function actionRecordFor(card: Card): ActionRecord {
  return {
    cardName: card.name,
    cardType: card.type,
    kind: card.type === "material" ? "material" : card.type === "harvest" ? "harvest" : "plant",
  };
}

function getCompanionBonus(plots: Plot[], plotIndex: number): number {
  const crop = plots[plotIndex].crop?.plant.crop;
  if (!crop) return 0;
  const neighbors = [plots[plotIndex - 1], plots[plotIndex + 1]].filter(Boolean);
  return neighbors.some((plot) => plot.crop?.plant.crop && isCompanionCrop(crop, plot.crop.plant.crop)) ? 1 : 0;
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

function score(harvests: HarvestRecord[]): number {
  return harvests.reduce((total, harvest) => total + harvest.points, 0);
}

function modifierText(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

function cardTypeLabel(type: CardType): string {
  const labels: Record<CardType, string> = {
    seed: "種",
    seedling: "苗",
    harvest: "収穫",
    pest: "病害虫",
    weather: "天候",
    material: "資材",
  };
  return labels[type];
}

function monthRange(months?: number[]): string {
  if (!months?.length) return "-";
  return `${months[0]}〜${months[months.length - 1]}月`;
}

function evaluation(total: number): string {
  if (total >= 40) return "伝説の農家";
  if (total >= 30) return "名人農家";
  if (total >= 20) return "一人前農家";
  if (total >= 10) return "見習い農家";
  return "芽が出たばかり";
}

function eventLockText(state: GameState, card: Card): string | undefined {
  const remaining = state.lockedEvents[card.instanceId];
  return remaining ? `発動中 残${remaining}か月` : undefined;
}

function shortActionLabel(record?: ActionRecord): string {
  if (!record) return "";
  if (record.kind === "plant") return "植";
  if (record.kind === "harvest") return "収";
  return "資";
}

function selectedCardDetails(card?: CardDef) {
  if (!card) return null;
  return (
    <dl>
      <div>
        <dt>科</dt>
        <dd>{card.family}</dd>
      </div>
      <div>
        <dt>植え付け</dt>
        <dd>{monthRange(card.plantMonths)}</dd>
      </div>
      <div>
        <dt>収穫</dt>
        <dd>{monthRange(card.harvestMonths)}</dd>
      </div>
      <div>
        <dt>難易度</dt>
        <dd>{card.difficulty ?? "-"}</dd>
      </div>
    </dl>
  );
}

export default function VeggieCardGame() {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialState);
  const [draggingCardId, setDraggingCardId] = useState<string>();
  const [dragOver, setDragOver] = useState<{ plotIndex?: number; target: DropTarget }>();
  const selected = selectedCard(state);
  const totalScore = score(state.harvests);
  const handGroups = useMemo(() => {
    return [...state.hand].sort((a, b) => cardTypeLabel(a.type).localeCompare(cardTypeLabel(b.type), "ja") || a.name.localeCompare(b.name, "ja"));
  }, [state.hand]);
  const draggingCard = state.hand.find((card) => card.instanceId === draggingCardId);

  const startDragging = (event: DragEvent<HTMLButtonElement>, card: Card) => {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", card.instanceId);
    setDraggingCardId(card.instanceId);
  };

  const allowDrop = (event: DragEvent<HTMLElement>, target: DropTarget, plotIndex?: number) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    setDragOver({ plotIndex, target });
  };

  const dropCardOn = (event: DragEvent<HTMLElement>, target: DropTarget, plotIndex?: number) => {
    event.preventDefault();
    const cardId = event.dataTransfer.getData("text/plain") || draggingCardId;
    setDraggingCardId(undefined);
    setDragOver(undefined);
    if (cardId) dispatch({ type: "dropCard", cardId, plotIndex, target });
  };

  const dropClass = (target: DropTarget, plotIndex?: number) => (dragOver?.plotIndex === plotIndex && dragOver?.target === target ? "drag-over" : "");

  const restartGame = () => {
    setDraggingCardId(undefined);
    setDragOver(undefined);
    dispatch({ type: "restart" });
  };

  return (
    <main className="veggie-game">
      <header className="veggie-header">
        <div>
          <p className="veggie-kicker">やさいカードゲーム 試作版</p>
          <h1>12か月の農園カードプロトタイプ</h1>
        </div>
        <div className="veggie-scoreboard">
          <strong>{totalScore}点</strong>
          <span>{evaluation(totalScore)}</span>
        </div>
      </header>

      <section className="veggie-status" aria-label="現在の状況">
        <div>
          <span>現在</span>
          <strong>{monthNames[state.month] ?? "終了"}</strong>
        </div>
        <div>
          <span>山札</span>
          <strong>{state.deck.length}枚</strong>
        </div>
        <div>
          <span>手札</span>
          <strong>{state.hand.length}枚</strong>
        </div>
        <div>
          <span>廃棄</span>
          <strong>{state.discard.length}枚</strong>
        </div>
        <div>
          <span>天候</span>
          <strong>{state.weather ? `${state.weather.name} 残${state.weather.turns}` : "なし"}</strong>
        </div>
      </section>

      <div className="veggie-layout">
        <section className="veggie-panel veggie-board" aria-label="耕作エリア">
          <div className="panel-title">
            <h2>耕作エリア</h2>
            <p>4区画は最初から使用可能。同じ区画・同じ月には1回だけ行動できる。</p>
          </div>
          <div className="drop-guide" aria-live="polite">
            {draggingCard
              ? `${draggingCard.name}を移動中。${draggingCard.type === "material" ? "資材" : draggingCard.type === "pest" || draggingCard.type === "weather" ? "発動中カードは廃棄箱" : "作物"}の枠へ。`
              : "種・苗・収穫カードは作物枠へ、資材カードは資材枠へ。不要な手札は廃棄箱へドラッグ。"}
          </div>
          <div className="plot-grid">
            {state.plots.map((plot, index) => (
              <div
                className={`plot-row ${state.selectedPlot === index ? "selected" : ""}`}
                key={`${state.gameId}-${index}`}
                onClick={() => dispatch({ type: "selectPlot", index })}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") dispatch({ type: "selectPlot", index });
                }}
              >
                <div className="plot-index">
                  <strong>区画{index + 1}</strong>
                  <span>{plotActionUsed(state, index) ? "今月済" : "今月可"}</span>
                </div>
                <div
                  className={`plot-crop drop-zone ${dropClass("crop", index)}`}
                  onDragOver={(event) => allowDrop(event, "crop", index)}
                  onDragLeave={() => setDragOver(undefined)}
                  onDrop={(event) => dropCardOn(event, "crop", index)}
                >
                  <small>作物・収穫</small>
                  {plot.crop ? (
                    <>
                      <strong>{plot.crop.plant.crop}</strong>
                      <span>
                        {plot.crop.harvested ? "収穫済み" : `${plot.crop.plantedMonth}月植え`} / {plot.crop.plant.family}
                      </span>
                      <small>
                        害虫-{plot.crop.pestPenalty} 保護{plot.crop.protectedTurns} 連作{plot.repeatPenaltyPending ? "あり" : "なし"}
                      </small>
                    </>
                  ) : (
                    <span>種・苗カードを置く</span>
                  )}
                </div>
                <div
                  className={`plot-material drop-zone ${dropClass("material", index)}`}
                  onDragOver={(event) => allowDrop(event, "material", index)}
                  onDragLeave={() => setDragOver(undefined)}
                  onDrop={(event) => dropCardOn(event, "material", index)}
                >
                  <small>資材</small>
                  <strong>資材カードを使う</strong>
                  <span>{plot.crop ? `保護 ${plot.crop.protectedTurns}` : "作物なしでも連作対策可"}</span>
                </div>
                <div className="plot-months">
                  {Array.from({ length: 12 }, (_, monthIndex) => {
                    const record = state.plotActions[index][monthIndex];
                    return (
                      <span
                        key={monthIndex}
                        className={`${state.month === monthIndex + 1 ? "current" : ""} ${record ? `used type-${record.cardType}` : ""}`}
                        title={record ? `${monthIndex + 1}月 ${record.cardName}` : `${monthIndex + 1}月`}
                      >
                        {record ? shortActionLabel(record) : monthIndex + 1}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          {/* Mobile click-to-use fallback: appears when card + plot are both selected */}
          {selected && state.selectedPlot !== undefined && !state.gameOver ? (
            <div className="mobile-use-actions">
              <button className="mobile-use-btn-crop" type="button"
                onClick={() => dispatch({ type: "dropCard", cardId: selected.instanceId, plotIndex: state.selectedPlot, target: "crop" })}>
                {selected.name}を作物枠へ
              </button>
              <button className="mobile-use-btn-material" type="button"
                onClick={() => dispatch({ type: "dropCard", cardId: selected.instanceId, plotIndex: state.selectedPlot, target: "material" })}>
                資材枠へ
              </button>
              <button className="mobile-use-btn-discard" type="button"
                onClick={() => dispatch({ type: "dropCard", cardId: selected.instanceId, target: "discard" })}>
                廃棄
              </button>
            </div>
          ) : null}
        </section>

        <aside className="side-stack">
          <section className="veggie-panel">
            <div className="panel-title compact">
              <h2>操作</h2>
            </div>
            <div className="turn-actions">
              <button className="primary-action" type="button" onClick={() => dispatch({ type: "endMonth" })} disabled={state.gameOver}>
                月末処理
              </button>
              <button type="button" onClick={restartGame}>
                最初から
              </button>
            </div>
          </section>

          <section className="veggie-panel">
            <div className="panel-title compact">
              <h2>選択中</h2>
              <p>{selected ? `${selected.name} / ${cardTypeLabel(selected.type)}` : "手札から選択"}</p>
            </div>
            {selected ? (
              <div className="selected-card-detail">
                {selectedCardDetails(selected)}
                <p>{eventLockText(state, selected) ?? selected.effect ?? "対応する作物と月を見て使う。"}</p>
              </div>
            ) : null}
            {state.lastRoll ? (
              <div className="roll-box">
                <strong>直近の収穫判定</strong>
                <span>
                  出目{state.lastRoll.die} + 補正{modifierText(state.lastRoll.modifier)} = {state.lastRoll.total} / 難易度{state.lastRoll.difficulty}
                </span>
                <span>{state.lastRoll.success ? `成功 ${state.lastRoll.quality}` : "失敗"}</span>
              </div>
            ) : null}
          </section>

          <section
            className={`veggie-panel discard-zone drop-zone ${dropClass("discard")}`}
            onDragOver={(event) => allowDrop(event, "discard")}
            onDragLeave={() => setDragOver(undefined)}
            onDrop={(event) => dropCardOn(event, "discard")}
          >
            <div className="panel-title compact">
              <h2>廃棄箱</h2>
              <p>{state.discard.length}枚</p>
            </div>
            <span>不要な手札をここへドラッグ</span>
          </section>
        </aside>
      </div>

      <section className="veggie-panel veggie-hand" aria-label="手札">
        <div className="panel-title">
          <h2>手札</h2>
          <p>ボタン操作は廃止。カードをドラッグして行動する。</p>
        </div>
        <div className="card-list">
          {handGroups.map((card) => {
            const lock = eventLockText(state, card);
            return (
              <button
                type="button"
                key={card.instanceId}
                className={`prototype-card ${state.selectedCardId === card.instanceId ? "selected" : ""} ${draggingCardId === card.instanceId ? "dragging" : ""} type-${card.type} ${lock ? "locked" : ""} ${isCardPlayableNow(state, card) ? "playable-now" : ""}`}
                onClick={() => dispatch({ type: "selectCard", id: card.instanceId })}
                draggable={!state.gameOver}
                onDragStart={(event) => startDragging(event, card)}
                onDragEnd={() => {
                  setDraggingCardId(undefined);
                  setDragOver(undefined);
                }}
              >
                <span>{cardTypeLabel(card.type)}</span>
                <strong>{card.name}</strong>
                <small>
                  {lock ?? `${card.crop ?? card.family} / 植${monthRange(card.plantMonths)} / 収${monthRange(card.harvestMonths)}`}
                </small>
                <em>{card.effect ?? "収穫条件を満たした作物に使う。"}</em>
              </button>
            );
          })}
        </div>
      </section>

      <div className="veggie-bottom">
        <section className="veggie-panel">
          <div className="panel-title compact">
            <h2>収穫箱</h2>
            <p>秀5点、優3点、良1点。</p>
          </div>
          <div className="harvest-list">
            {state.harvests.length ? (
              state.harvests.map((harvest, index) => (
                <span key={`${harvest.crop}-${index}`}>
                  {harvest.month}月 {harvest.crop} {harvest.quality} {harvest.points}点
                </span>
              ))
            ) : (
              <span>まだ収穫なし</span>
            )}
          </div>
        </section>

        <section className="veggie-panel">
          <div className="panel-title compact">
            <h2>ログ</h2>
          </div>
          <ol className="game-log">
            {state.log.map((item, index) => (
              <li key={`${item}-${index}`}>{item}</li>
            ))}
          </ol>
        </section>
      </div>

      {state.gameOver ? (
        <div className="game-over">
          <div>
            <h2>ゲーム終了</h2>
            <p>
              最終スコアは<strong>{totalScore}点</strong>。評価は<strong>{evaluation(totalScore)}</strong>。
            </p>
            <button type="button" onClick={restartGame}>
              もう一度遊ぶ
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}
