import { currentTurn, getCardAvailability, HAND_LIMIT, handOverflow, LAST_MONTH, MONTHLY_DRAW_COUNT, scoreGame, type GameMove, type GameState } from "@engine/engine";
import { LEVELS, type Card } from "@engine/cards";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Icon } from "../art/Icon";
import { CardArt, Mascot, seasonLabel, seasonOf } from "../art/scenery";
import { CardFace, HandCard } from "../components/Cards";
import { PlotBed } from "../components/PlotBed";
import { ConfirmDialog, Sheet } from "../components/Sheet";
import { feedback } from "../lib/feedback";
import { coachMessage, finalHarvests, playableCount, rankProgress, remainingMoves, sortHand, takesLeft, targetsForCard, typeLabel } from "../lib/view";

type Props = {
  game: GameState;
  selectedCardId?: string;
  flash?: { plotIndex: number; key: number };
  notice?: { key: number; text: string };
  onSelect: (cardId?: string) => void;
  onPlay: (move: GameMove) => void;
  onEndMonth: () => void;
  onOpenMenu: () => void;
  onOpenHarvests: () => void;
  onOpenTray: () => void;
};

type Drag = { cardId: string; x: number; y: number; hoverPlot?: number };

/** Never plant in a neighbouring bed just because the decorative ghost is lifted above the finger. */
function plotAt(x: number, y: number): number | undefined {
  const bed = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-plot-index]");
  return bed ? Number(bed.dataset.plotIndex) : undefined;
}

export function GameScreen({ game, selectedCardId, flash, notice, onSelect, onPlay, onEndMonth, onOpenMenu, onOpenHarvests, onOpenTray }: Props) {
  const [detailCard, setDetailCard] = useState<Card>();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState<Card>();
  const [toast, setToast] = useState<string>();
  const [drag, setDrag] = useState<Drag>();
  const pending = useRef<{ cardId: string; x: number; y: number; pointerId: number; dragging: boolean } | undefined>(undefined);
  const suppressClick = useRef(false);
  const handRef = useRef<HTMLDivElement>(null);

  const score = scoreGame(game);
  const rank = rankProgress(score, game.level);
  const lastMonthOfGame = game.month >= LAST_MONTH && game.year >= game.years;
  const yearEnd = game.month >= LAST_MONTH && !lastMonthOfGame;
  const nextLabel = lastMonthOfGame ? "畑づくりをしめくくる" : yearEnd ? `${game.year + 1}年目へ` : "次の月へ";
  const nextSub = lastMonthOfGame ? "最終スコアへ" : `${yearEnd ? 1 : game.month + 1}月・${MONTHLY_DRAW_COUNT}枚引く`;
  const season = seasonOf(game.month);
  const hand = useMemo(() => sortHand(game), [game]);
  const activeCardId = drag?.cardId ?? selectedCardId;
  const selected = game.hand.find((card) => card.instanceId === activeCardId);
  const targets = useMemo(() => targetsForCard(game, activeCardId), [game, activeCardId]);
  const coach = coachMessage(game, selected, targets);
  const usable = playableCount(game);
  const remaining = remainingMoves(game);
  const overflow = handOverflow(game);
  const takes = takesLeft(game);
  const lastPicks = useMemo(() => finalHarvests(game), [game]);

  useEffect(() => {
    if (!notice) return;
    setToast(notice.text);
    const timer = window.setTimeout(() => setToast(undefined), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (flash) feedback.place();
  }, [flash]);

  const [handEdges, setHandEdges] = useState({ left: false, right: false });
  const updateHandEdges = () => {
    const hand = handRef.current;
    if (!hand) return;
    const left = hand.scrollLeft > 4;
    const right = hand.scrollLeft + hand.clientWidth < hand.scrollWidth - 4;
    setHandEdges((current) => (current.left === left && current.right === right ? current : { left, right }));
  };
  const scrollHand = (direction: -1 | 1) => {
    const hand = handRef.current;
    if (!hand) return;
    feedback.tap();
    hand.scrollBy({ left: direction * Math.max(120, hand.clientWidth * 0.7), behavior: "smooth" });
  };

  // Arrows appear only when the hand is wider than the tray.
  useEffect(() => {
    updateHandEdges();
    const hand = handRef.current;
    if (!hand || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateHandEdges);
    observer.observe(hand);
    return () => observer.disconnect();
  }, [game.hand.length]);

  // A new month reshuffles which cards glow; show the start of the hand where playable cards sit.
  useEffect(() => {
    handRef.current?.scrollTo({ left: 0 });
  }, [game.month]);

  // Keep the chosen card visible inside the horizontally scrolling hand.
  useEffect(() => {
    if (!selectedCardId) return;
    const hand = handRef.current;
    const element = hand?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(selectedCardId)}"]`);
    if (!hand || !element) return;
    const left = element.offsetLeft - hand.offsetLeft;
    if (left < hand.scrollLeft + 8) hand.scrollTo({ left: left - 14, behavior: "smooth" });
    else if (left + element.offsetWidth > hand.scrollLeft + hand.clientWidth - 8) {
      hand.scrollTo({ left: left + element.offsetWidth - hand.clientWidth + 14, behavior: "smooth" });
    }
  }, [selectedCardId]);

  const selectCard = (card: Card, pointerClick: boolean) => {
    if (pointerClick && suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    feedback.select();
    onSelect(card.instanceId);
  };

  const activatePlot = (plotIndex: number) => {
    if (!selected) {
      feedback.tap();
      return;
    }
    const target = targets.get(plotIndex);
    if (target) onPlay(target.move);
    else setToast(targets.size ? "その区画には使えない。光っている区画を選ぼう。" : getCardAvailability(game, selected.instanceId).message);
  };

  // A gesture is tracked synchronously, not through the frame-rate dependent rendered ghost.
  const startPointer = (event: ReactPointerEvent<HTMLButtonElement>, card: Card) => {
    if (event.button !== 0 || !event.isPrimary || pending.current) return;
    suppressClick.current = false;
    pending.current = { cardId: card.instanceId, x: event.clientX, y: event.clientY, pointerId: event.pointerId, dragging: false };
  };

  useEffect(() => {
    const cancel = () => {
      if (pending.current) suppressClick.current = true;
      pending.current = undefined;
      setDrag(undefined);
    };
    const move = (event: PointerEvent) => {
      const start = pending.current;
      if (!start || event.pointerId !== start.pointerId) return;
      if (!start.dragging) {
        const dx = event.clientX - start.x, dy = event.clientY - start.y;
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy)) { cancel(); return; }
        if (dy >= -14 || Math.abs(dy) <= Math.abs(dx)) return;
        start.dragging = true;
        feedback.select();
      }
      event.preventDefault();
      setDrag({ cardId: start.cardId, x: event.clientX, y: event.clientY, hoverPlot: plotAt(event.clientX, event.clientY) });
    };
    const up = (event: PointerEvent) => {
      const start = pending.current;
      if (!start || event.pointerId !== start.pointerId) return;
      pending.current = undefined;
      if (!start.dragging) return;
      suppressClick.current = true;
      const index = plotAt(event.clientX, event.clientY);
      const target = index === undefined ? undefined : targetsForCard(game, start.cardId).get(index);
      setDrag(undefined);
      if (target) onPlay(target.move);
      else if (index !== undefined) setToast("その区画には使えない。カードは手札のままです。");
    };
    const lost = (event: PointerEvent) => { if (event.pointerId === pending.current?.pointerId) cancel(); };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.repeat || event.defaultPrevented || document.querySelector('[aria-modal="true"]')) return;
      const wasDragging = Boolean(pending.current);
      cancel();
      if (selectedCardId) onSelect(undefined);
      else if (!wasDragging) onOpenMenu();
    };
    window.addEventListener("pointermove", move, { passive: false });
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", lost);
    window.addEventListener("blur", cancel);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", lost);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("keydown", escape);
    };
  }, [game, selectedCardId, onPlay, onSelect, onOpenMenu]);

  const requestEndMonth = () => {
    feedback.tap();
    if (lastPicks.length || (overflow === 0 && remaining > 0)) setConfirmEnd(true);
    else onEndMonth();
  };

  const dragCard = drag ? game.hand.find((card) => card.instanceId === drag.cardId) : undefined;
  const selectedAvailability = selected ? getCardAvailability(game, selected.instanceId) : undefined;
  const canDiscard = Boolean(selected);
  const weatherLeft = game.weather ? game.weather.untilTurn - currentTurn(game) : 0;

  return (
    <div className={`game-screen season-${season}${drag ? " is-dragging" : ""}`}>
      <header className="topbar">
        <div className={`month-medal season-${season}`} aria-label={`${game.years > 1 ? `${game.year}年目 ` : ""}${game.month}月（${seasonLabel[season]}）`}>
          {game.years > 1 ? <i className="medal-year">{game.year}年目</i> : null}
          <span>{seasonLabel[season]}</span>
          <strong>{game.month}</strong>
          <em>月</em>
        </div>
        <button type="button" className="rank-ribbon" onClick={onOpenHarvests} aria-label={`${rank.name}、${score}点。収穫箱を見る`}>
          <span className="rank-name">{rank.name}</span>
          <span className="rank-score">
            <b key={score}>{score}</b>点
          </span>
          <span className="rank-bar" aria-hidden="true">
            <i style={{ width: `${Math.round(rank.progress * 100)}%` }} />
          </span>
          <small>{rank.nextName ? `${rank.nextName}まであと${rank.toNext}点` : "最高の称号！"}</small>
        </button>
        <button type="button" className="icon-button menu-button menu-control" onClick={onOpenMenu} aria-label="メニュー" aria-haspopup="dialog">
          <Icon name="menu" size={22} />
        </button>
      </header>

      <div className="status-strip">
        <span className={`status-pill level lv-${game.level}`}>{LEVELS[game.level].name}</span>
        <span className="status-pill" aria-label={`山札${game.deck.length}枚`}>
          <Icon name="deck" size={15} /> 山札 <b>{game.deck.length}</b>
        </span>
        <span
          className={`status-pill weather${game.weather ? " active" : ""}`}
          aria-label={game.weather ? `${game.weather.card.name}、収穫−${game.weather.penalty}、${weatherLeft > 0 ? "来月まで" : "今月まで"}` : "天気はおだやか"}
        >
          <Icon name={game.weather ? "cloud" : "sun"} size={15} />
          {game.weather ? (
            <>
              {game.weather.card.name} <b>−{game.weather.penalty}</b>
              <small>{weatherLeft > 0 ? "来月まで" : "今月まで"}</small>
            </>
          ) : (
            "おだやか"
          )}
        </span>
        <button type="button" className={`status-pill tray-pill${takes ? " active" : ""}`} onClick={onOpenTray} aria-label={`収穫カード置き場。今月あと${takes}枚取れる`}>
          <Icon name="basket" size={15} /> 収穫カード <b>あと{takes}</b>
        </button>
      </div>

      <div className="coach" aria-live="polite">
        <Mascot mood={coach.mood} className="coach-mascot" />
        <p key={coach.text}>{coach.text}</p>
      </div>

      <main className="field" aria-label="畑">
        {game.plots.map((_, index) => (
          <PlotBed
            key={index}
            game={game}
            index={index}
            target={targets.get(index)}
            dimmed={Boolean(selected) && !targets.has(index)}
            hovered={drag?.hoverPlot === index}
            flashKey={flash?.plotIndex === index ? flash.key : undefined}
            onActivate={() => activatePlot(index)}
            onTake={() => onPlay({ kind: "take", plotIndex: index })}
            onHarvest={() => onPlay({ kind: "harvest", plotIndex: index })}
          />
        ))}
      </main>

      <footer className="tray">
        {selected && !drag ? (
          <div className="selection-bar">
            <span className={`sel-art type-${selected.type}`}>
              <CardArt card={selected} />
            </span>
            <span className="sel-text">
              <strong>{selected.name}</strong>
              <small className={selectedAvailability?.playable ? "ready" : ""}>{selectedAvailability?.message}</small>
            </span>
            <button type="button" className="chip-button" onClick={() => setDetailCard(selected)}>
              <Icon name="info" size={15} /> 詳しく
            </button>
            {canDiscard ? (
              <button type="button" className="chip-button" onClick={() => setConfirmDiscard(selected)} aria-label="このカードを捨てる">
                <Icon name="trash" size={15} />
              </button>
            ) : null}
            <button type="button" className="chip-button" onClick={() => onSelect(undefined)} aria-label="選択をやめる">
              <Icon name="close" size={15} />
            </button>
          </div>
        ) : (
          <div className="tray-head">
            <span className="tray-count">
              <strong className={overflow ? "over" : ""}>
                手札 {game.hand.length}/{HAND_LIMIT}枚
              </strong>
              <span className={usable ? "usable" : ""}>{usable ? `今使える ${usable}枚` : "使えるカードなし"}</span>
            </span>
            <button type="button" className={`next-month${remaining === 0 ? " is-ready" : ""}`} onClick={requestEndMonth}>
              <span>
                <strong>{nextLabel}</strong>
                <small>{nextSub}</small>
              </span>
              <Icon name="next" size={20} />
            </button>
          </div>
        )}
        <div className="hand-wrap">
          <button
            type="button"
            className="hand-arrow left"
            onClick={() => scrollHand(-1)}
            disabled={!handEdges.left}
            aria-label="手札を左へ"
            tabIndex={handEdges.left ? 0 : -1}
          >
            <Icon name="back" size={20} />
          </button>
        <div className="hand" ref={handRef} onScroll={updateHandEdges}>
          {hand.map(({ card, playable, message }) => (
            <HandCard
              key={card.instanceId}
              card={card}
              playable={playable}
              message={message}
              selected={card.instanceId === activeCardId}
              onSelect={(event) => selectCard(card, event.detail !== 0)}
              onPointerDown={(event) => startPointer(event, card)}
            />
          ))}
        </div>
          <button
            type="button"
            className="hand-arrow right"
            onClick={() => scrollHand(1)}
            disabled={!handEdges.right}
            aria-label="手札を右へ"
            tabIndex={handEdges.right ? 0 : -1}
          >
            <Icon name="next" size={20} />
          </button>
        </div>
      </footer>

      {drag && dragCard ? (
        <div className="drag-ghost" style={{ transform: `translate(${drag.x}px, ${drag.y}px)` }} aria-hidden="true">
          <div className={`ghost-card type-${dragCard.type}`}>
            <CardArt card={dragCard} />
            <span>{dragCard.name}</span>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="toast" role="status" key={toast}>
          {toast}
        </div>
      ) : null}

      {detailCard ? (
        <Sheet
          title={`${typeLabel[detailCard.type]}カード`}
          onClose={() => setDetailCard(undefined)}
          className="detail-sheet"
          footer={
            <button type="button" className="btn btn-primary btn-wide" onClick={() => setDetailCard(undefined)}>
              {getCardAvailability(game, detailCard.instanceId).playable ? "区画を選ぶ" : "とじる"}
            </button>
          }
        >
          <CardFace card={detailCard} availability={getCardAvailability(game, detailCard.instanceId)} current={game.month} />
        </Sheet>
      ) : null}

      {confirmEnd ? (
        <ConfirmDialog
          title={lastMonthOfGame ? "畑づくりをしめくくる？" : `${nextLabel.replace("次の月へ", `${game.month + 1}月へ`)}進む？`}
          body={lastPicks.length ? (
            <>
              <p><strong>今月が最後の収穫チャンスです。</strong></p>
              <ul>{lastPicks.map((label) => <li key={label}>{label}</li>)}</ul>
              <p>{overflow ? "手札を整理して先へ進むと、" : "先へ進むと、"}この収穫の機会は戻りません。</p>
            </>
          ) : <p>今月はまだ畑でできることがあります。そのまま進みますか？</p>}
          confirmLabel="進む"
          cancelLabel="畑にもどる"
          preferCancel={lastPicks.length > 0}
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => {
            setConfirmEnd(false);
            onEndMonth();
          }}
        />
      ) : null}

      {confirmDiscard ? (
        <ConfirmDialog
          title="カードを捨てる？"
          body={<p>「{confirmDiscard.name}」を捨て札へ。区画の行動は使いません。</p>}
          confirmLabel="捨てる"
          tone="danger"
          onCancel={() => setConfirmDiscard(undefined)}
          onConfirm={() => {
            onPlay({ kind: "discard", cardId: confirmDiscard.instanceId });
            setConfirmDiscard(undefined);
          }}
        />
      ) : null}
    </div>
  );
}
