import { cardDefs, cardDefsForLevel, LEVELS, type CardDef, type Level } from "@engine/cards";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../art/Icon";
import { CardArt } from "../art/scenery";
import type { Profile } from "../lib/persistence";
import { typeLabel } from "../lib/view";
import { CardFace } from "./Cards";
import { Sheet } from "./Sheet";

type Tab = "plant" | "harvest" | "event" | "material";

const tabs: { key: Tab; label: string; match: (card: CardDef) => boolean }[] = [
  { key: "plant", label: "種・苗", match: (card) => card.type === "seed" || card.type === "seedling" },
  { key: "harvest", label: "収穫", match: (card) => card.type === "harvest" },
  { key: "event", label: "できごと", match: (card) => card.type === "pest" || card.type === "weather" },
  { key: "material", label: "資材", match: (card) => card.type === "material" },
];

const levelOrder: Level[] = ["easy", "normal", "hard"];
/** Every card in book order: seeds and seedlings, harvests, events, materials. */
const bookOrder: CardDef[] = tabs.flatMap((tab) => cardDefs.filter(tab.match));
const tabOf = (card: CardDef): Tab => tabs.find((tab) => tab.match(card))!.key;
const qualityClass = { 秀: "best", 優: "great", 良: "good" } as const;

/** Every card in the game, grouped by kind, with the levels it appears in and what you have harvested. */
export function CardBookSheet({ profile, onClose, month }: { profile: Profile; onClose: () => void; month?: number }) {
  const [tab, setTab] = useState<Tab>("plant");
  const [detailIndex, setDetailIndex] = useState<number>();
  const detail = detailIndex === undefined ? undefined : bookOrder[detailIndex];
  const swipe = useRef<{ x: number; y: number } | undefined>(undefined);
  const [slide, setSlide] = useState<"left" | "right">();

  const go = (step: number) => {
    if (detailIndex === undefined) return;
    const next = (detailIndex + step + bookOrder.length) % bookOrder.length;
    setSlide(step > 0 ? "left" : "right");
    setDetailIndex(next);
    setTab(tabOf(bookOrder[next]));
  };

  useEffect(() => {
    if (detailIndex === undefined) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") go(1);
      if (event.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const levelsOf = useMemo(() => {
    const map = new Map<string, Level[]>();
    for (const level of levelOrder) for (const card of cardDefsForLevel(level)) map.set(card.id, [...(map.get(card.id) ?? []), level]);
    return map;
  }, []);
  const harvestedKinds = new Set(Object.keys(profile.collection));
  const cropKinds = new Set(cardDefs.flatMap((card) => (card.crop ? [card.crop] : [])));

  if (detail && detailIndex !== undefined) {
    const category = tabs.find((item) => item.key === tabOf(detail))!.label;
    return (
      <Sheet title="カード図鑑" onClose={onClose} className="detail-sheet">
        <div className="book-nav">
          <button type="button" className="btn btn-ghost btn-small" onClick={() => setDetailIndex(undefined)}>
            <Icon name="back" size={16} /> 一覧へ
          </button>
          <span className="book-count">
            {category}・{detailIndex + 1} / {bookOrder.length}
          </span>
        </div>
        <div className="book-pager">
          <button type="button" className="pager-arrow prev" onClick={() => go(-1)} aria-label="前のカード">
            <Icon name="back" size={22} />
          </button>
          <button type="button" className="pager-arrow next" onClick={() => go(1)} aria-label="次のカード">
            <Icon name="next" size={22} />
          </button>
        </div>
        <div
          className={`book-swipe${slide ? ` slide-${slide}` : ""}`}
          key={detail.id}
          onPointerDown={(event) => {
            swipe.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerUp={(event) => {
            const start = swipe.current;
            swipe.current = undefined;
            if (!start) return;
            const dx = event.clientX - start.x;
            const dy = event.clientY - start.y;
            if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1);
          }}
          onPointerCancel={() => (swipe.current = undefined)}
        >
        <p className="book-levels">
          登場する難易度：
          {(levelsOf.get(detail.id) ?? []).map((level) => (
            <span key={level} className={`level-chip lv-${level}`}>
              {LEVELS[level].name}
            </span>
          ))}
          ・山札に{detail.copies}枚
        </p>
        <CardFace card={detail} current={month} />
        </div>
      </Sheet>
    );
  }

  const current = tabs.find((item) => item.key === tab)!;
  const list = cardDefs.filter(current.match);
  return (
    <Sheet title="カード図鑑" onClose={onClose} className="guide-sheet">
      <p className="sheet-lead">
        全{cardDefs.length}種類のカード。収穫した野菜：<b>{[...harvestedKinds].filter((kind) => cropKinds.has(kind)).length}</b> / {cropKinds.size}種類。タップで育て方や効果が読めるよ。
      </p>
      <div className="tabs four" role="tablist">
        {tabs.map((item) => (
          <button key={item.key} type="button" role="tab" aria-selected={tab === item.key} className={tab === item.key ? "on" : ""} onClick={() => setTab(item.key)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="book-grid">
        {list.map((card) => {
          const entry = card.crop ? profile.collection[card.crop] : undefined;
          const levels = levelsOf.get(card.id) ?? [];
          return (
            <button key={card.id} type="button" className={`book-card type-${card.type}`} onClick={() => setDetailIndex(bookOrder.indexOf(card))}>
              <span className="hc-top">
                <span className="hc-type">{typeLabel[card.type]}</span>
                {entry ? <span className={`book-best q-${qualityClass[entry.best]}`}>{entry.best}</span> : null}
              </span>
              <span className="hc-art">
                <CardArt card={card} />
              </span>
              <span className={`hc-name${card.name.length >= 8 ? " is-long" : ""}`}>{card.name}</span>
              <span className="book-card-levels">
                {levelOrder.map((level) => (
                  <i key={level} className={levels.includes(level) ? `on lv-${level}` : ""} title={LEVELS[level].name}>
                    {LEVELS[level].name.slice(0, 1)}
                  </i>
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <p className="fine-print">カード下の「初・中・上」は、その難易度の山札に入っているかを表します。</p>
    </Sheet>
  );
}
