import { useEffect, useMemo, useReducer, useState, type DragEvent } from "react";
import { formatMonthRanges, type Card, type CardDef, type CardType } from "./prototype/game/cards";
import {
  advanceMonth,
  applyGameMove,
  createGame,
  evaluateScore,
  getCardAvailability,
  getLegalMoves,
  MONTHLY_DRAW_COUNT,
  plotActionUsed,
  scoreGame,
  type ActionRecord,
  type GameMove,
  type GameState as EngineGameState,
  type GameTransition,
} from "./prototype/game/engine";
import { loadSavedGame, saveGame } from "./prototype/game/storage";

type DropTarget = "crop" | "material" | "discard";
type GameState = EngineGameState & {
  selectedCardId?: string;
  selectedPlot?: number;
  log: string[];
};

type Action =
  | { type: "selectCard"; id?: string }
  | { type: "selectPlot"; index: number }
  | { type: "dropCard"; cardId: string; plotIndex?: number; target: DropTarget }
  | { type: "endMonth" }
  | { type: "restart"; seed: number };

const monthNames = ["", "1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];
const GUIDE_STORAGE_KEY = "yasai-card-game.guide.v1";

function createBrowserSeed(): number {
  return globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
}

function createInitialState(seed?: number): GameState {
  if (seed === undefined) {
    const saved = loadSavedGame(globalThis.localStorage);
    if (saved) {
      return {
        ...saved.state,
        selectedCardId: undefined,
        selectedPlot: undefined,
        log: [`保存した${monthNames[saved.state.month]}の畑から再開した。`, ...saved.log].slice(0, 10),
      };
    }
  }
  return {
    ...createGame({ seed: seed ?? createBrowserSeed() }),
    log: ["1月開始。序盤作物と対応する収穫札を受け取った。1月は計画を立て、準備ができたら月末処理へ。"],
  };
}

function hasSeenGuide(): boolean {
  try {
    return globalThis.localStorage.getItem(GUIDE_STORAGE_KEY) === "seen";
  } catch {
    return false;
  }
}

function reducer(state: GameState, action: Action): GameState {
  if (action.type === "restart") return createInitialState(action.seed);
  if (state.gameOver) return state;

  switch (action.type) {
    case "selectCard":
      return { ...state, selectedCardId: action.id };
    case "selectPlot":
      return { ...state, selectedPlot: action.index };
    case "dropCard":
      return dropCard(state, action.cardId, action.target, action.plotIndex);
    case "endMonth":
      return applyTransition(state, advanceMonth(state), true);
    default:
      return state;
  }
}

function dropCard(state: GameState, cardId: string, target: DropTarget, plotIndex?: number): GameState {
  const card = state.hand.find((item) => item.instanceId === cardId);
  if (!card) return addLog(state, "そのカードは手札にない。");
  const prepared = { ...state, selectedCardId: cardId, selectedPlot: plotIndex };
  if (target === "discard") return applyMove(prepared, { kind: "discard", cardId });
  if (plotIndex === undefined) return addLog(prepared, "区画を選んでからカードを置く。");
  if (card.type === "pest" || card.type === "weather") return addLog(prepared, "病害虫と天候は引いた瞬間に発動するカード。手札から区画へは置かない。");
  if (target === "material") {
    return card.type === "material" ? applyMove(prepared, { kind: "material", cardId, plotIndex }) : addLog(prepared, "資材枠には資材カードを置く。");
  }
  if (card.type === "seed" || card.type === "seedling") return applyMove(prepared, { kind: "plant", cardId, plotIndex });
  if (card.type === "harvest") return applyMove(prepared, { kind: "harvest", cardId, plotIndex });
  return addLog(prepared, "作物枠には種・苗・収穫カードを置く。");
}

function applyMove(state: GameState, move: GameMove): GameState {
  const transition = applyGameMove(state, move);
  return applyTransition(state, transition, !transition.error);
}

function applyTransition(state: GameState, transition: GameTransition, clearSelection: boolean): GameState {
  return {
    ...transition.state,
    selectedCardId: clearSelection ? undefined : state.selectedCardId,
    selectedPlot: clearSelection ? undefined : state.selectedPlot,
    log: [...transition.messages].reverse().concat(state.log).slice(0, 10),
  };
}

function selectedCard(state: GameState): Card | undefined {
  return state.hand.find((card) => card.instanceId === state.selectedCardId);
}

function addLog(state: GameState, message: string): GameState {
  return { ...state, log: [message, ...state.log].slice(0, 10) };
}

function isCardPlayableNow(state: GameState, card: Card): boolean {
  return getLegalMoves(state).some((move) => move.cardId === card.instanceId && move.kind !== "discard");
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
  return formatMonthRanges(months);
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
  const [guideSeen, setGuideSeen] = useState(hasSeenGuide);
  const [showGuide, setShowGuide] = useState(() => !hasSeenGuide());
  const selected = selectedCard(state);
  const totalScore = scoreGame(state);
  const handGroups = useMemo(() => {
    return [...state.hand].sort((a, b) => cardTypeLabel(a.type).localeCompare(cardTypeLabel(b.type), "ja") || a.name.localeCompare(b.name, "ja"));
  }, [state.hand]);
  const draggingCard = state.hand.find((card) => card.instanceId === draggingCardId);
  const playableCount = state.hand.filter((card) => getCardAvailability(state, card.instanceId).playable).length;

  useEffect(() => {
    const { selectedCardId: _selectedCardId, selectedPlot: _selectedPlot, log, ...engineState } = state;
    saveGame(globalThis.localStorage, engineState, log);
  }, [state]);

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
    dispatch({ type: "restart", seed: createBrowserSeed() });
  };

  const closeGuide = () => {
    try {
      globalThis.localStorage.setItem(GUIDE_STORAGE_KEY, "seen");
    } catch {
      // The game remains playable even when browser storage is unavailable.
    }
    setGuideSeen(true);
    setShowGuide(false);
  };

  return (
    <main className="veggie-game">
      <header className="veggie-header">
        <div>
          <p className="veggie-kicker">やさいカードゲーム 商用アルファ 0.3</p>
          <h1>12か月のやさしい農園カードゲーム</h1>
        </div>
        <div className="veggie-header-actions">
          <button className="guide-button" type="button" onClick={() => setShowGuide(true)}>
            遊び方
          </button>
          <div className="save-indicator" aria-label="進行状況は自動保存されます">自動保存</div>
          <div className="veggie-scoreboard">
            <strong>{totalScore}点</strong>
            <span>{evaluateScore(totalScore)}</span>
          </div>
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

      <section className="turn-guide" aria-live="polite">
        <div>
          <strong>{state.month === 1 ? "1月は畑の計画月" : `${monthNames[state.month]}にできること`}</strong>
          <span>
            {state.month === 1
              ? "黄色く光る資材を使うか、手札の植え付け時期を確認して月末処理へ進もう。"
              : playableCount > 0
                ? `今使えるカードは${playableCount}枚。黄色く光るカードを選ぼう。`
                : `今使えるカードはない。月末処理で${MONTHLY_DRAW_COUNT}枚引いて次の月へ進もう。`}
          </span>
        </div>
        <small>スターター作物と対応する収穫札は最初から手札に入っています。</small>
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
            <p className="turn-note">月末に山札から{MONTHLY_DRAW_COUNT}枚。進行状況はこの端末へ自動保存。</p>
          </section>

          <section className="veggie-panel">
            <div className="panel-title compact">
              <h2>選択中</h2>
              <p>{selected ? `${selected.name} / ${cardTypeLabel(selected.type)}` : "手札から選択"}</p>
            </div>
            {selected ? (
              <div className="selected-card-detail">
                {selectedCardDetails(selected)}
                <strong className={`selected-availability ${getCardAvailability(state, selected.instanceId).playable ? "ready" : "waiting"}`}>
                  {getCardAvailability(state, selected.instanceId).message}
                </strong>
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
            <p>ドラッグ、またはカードと区画を順に選んで行動する。</p>
        </div>
        <div className="card-list">
          {handGroups.map((card) => {
            const lock = eventLockText(state, card);
            const availability = getCardAvailability(state, card.instanceId);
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
                <small className={`card-availability ${availability.playable ? "ready" : "waiting"}`}>{availability.message}</small>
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

      {showGuide ? (
        <div className="guide-overlay" role="dialog" aria-modal="true" aria-labelledby="guide-title">
          <div className="guide-dialog">
            <p className="guide-eyebrow">はじめての畑へようこそ</p>
            <h2 id="guide-title">12か月で、野菜を植えて収穫しよう</h2>
            <ol className="guide-steps">
              <li><strong>手札を見る</strong><span>黄色く光るカードは今月使えます。使えない理由もカードに表示されます。</span></li>
              <li><strong>カードと区画を選ぶ</strong><span>ドラッグでも、カード→区画→使用ボタンの順でも遊べます。</span></li>
              <li><strong>月末処理で進む</strong><span>毎月2枚引き、収穫時期に収穫札を使います。進行は自動保存されます。</span></li>
            </ol>
            <div className="guide-goal"><strong>最初の目標</strong><span>5点で見習い農家。まずはスターター作物を1回収穫してみよう。</span></div>
            <button className="primary-action" type="button" onClick={closeGuide}>{guideSeen ? "ゲームに戻る" : "畑へ行く"}</button>
          </div>
        </div>
      ) : null}

      {state.gameOver ? (
        <div className="game-over">
          <div>
            <h2>ゲーム終了</h2>
            <p>
              最終スコアは<strong>{totalScore}点</strong>。評価は<strong>{evaluateScore(totalScore)}</strong>。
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
