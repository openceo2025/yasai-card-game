import { formatMonthRanges, type Card, type CardDef } from "@engine/cards";
import type { PointerEvent } from "react";
import { Icon } from "../art/Icon";
import { CardArt, CardBack } from "../art/scenery";
import { cropNotes, materialRule, thingNotes } from "../content/cardInfo";
import { typeLabel } from "../lib/view";

type CardLike = Pick<CardDef, "id" | "name" | "type" | "family" | "crop" | "plantMonths" | "harvestMonths" | "difficulty" | "effect" | "companion" | "durationMonths" | "points">;

const hiddenFamilies = new Set(["資材", "天候", "病害虫"]);

export function HandCard({
  card,
  playable,
  message,
  locked,
  selected,
  onSelect,
  onPointerDown,
  style,
}: {
  card: Card;
  playable: boolean;
  message: string;
  locked: number;
  selected: boolean;
  onSelect: () => void;
  onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
  style?: React.CSSProperties;
}) {
  const longName = card.name.length >= 8;
  return (
    <button
      type="button"
      className={`hand-card type-${card.type}${playable ? " is-playable" : ""}${locked ? " is-locked" : ""}${selected ? " is-selected" : ""}`}
      aria-pressed={selected}
      aria-label={`${card.name}（${typeLabel[card.type]}）。${locked ? `発動中・残り${locked}か月` : message}`}
      onClick={onSelect}
      onPointerDown={onPointerDown}
      data-card-id={card.instanceId}
      style={style}
    >
      <span className="hc-top">
        <span className="hc-type">{typeLabel[card.type]}</span>
        {!hiddenFamilies.has(card.family) ? <span className="hc-family">{card.family}</span> : null}
      </span>
      <span className="hc-art">
        <CardArt card={card} />
      </span>
      <span className={`hc-name${longName ? " is-long" : ""}`}>{card.name}</span>
      <span className="hc-status">
        {locked ? (
          <>
            <Icon name="lock" size={11} /> 残り{locked}か月
          </>
        ) : (
          message
        )}
      </span>
    </button>
  );
}

export function MiniCardBack({ className = "" }: { className?: string }) {
  return (
    <span className={`mini-back ${className}`}>
      <CardBack />
    </span>
  );
}

export function Stars({ value, max = 5 }: { value: number; max?: number }) {
  return (
    <span className="stars" aria-label={`難易度${value}`}>
      {Array.from({ length: max }, (_, index) => (
        <Icon key={index} name="star" size={13} filled={index < value} className={index < value ? "on" : "off"} />
      ))}
    </span>
  );
}

/** Twelve-month bar that teaches when to plant (green) and harvest (orange). */
export function SeasonBar({ plantMonths = [], harvestMonths = [], current }: { plantMonths?: number[]; harvestMonths?: number[]; current?: number }) {
  return (
    <div className="season-bar" aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => {
        const month = index + 1;
        const plant = plantMonths.includes(month);
        const harvest = harvestMonths.includes(month);
        return (
          <span key={month} className={`${plant ? "plant" : ""} ${harvest ? "harvest" : ""} ${current === month ? "current" : ""}`}>
            <em>{month}</em>
          </span>
        );
      })}
    </div>
  );
}

/** Full-size card face used in the detail sheet and the field guide. */
export function CardFace({ card, availability, current }: { card: CardLike; availability?: { playable: boolean; message: string }; current?: number }) {
  const crop = card.crop ? cropNotes[card.crop] : undefined;
  const thing = thingNotes[card.id];
  const isCrop = card.type === "seed" || card.type === "seedling" || card.type === "harvest";
  return (
    <article className={`card-face type-${card.type}`}>
      <header className="cf-head">
        <h3>{card.name}</h3>
        <span className="cf-family">{isCrop ? card.family : thing?.category ?? card.family}</span>
      </header>
      <div className="cf-tags">
        <span className="cf-type">{typeLabel[card.type]}カード</span>
        {card.difficulty ? (
          <span className="cf-diff">
            難易度 <Stars value={card.difficulty} />
          </span>
        ) : null}
        {card.durationMonths ? <span className="cf-diff">{card.durationMonths}か月つづく</span> : null}
      </div>
      <div className="cf-window">
        <CardArt card={card} className="cf-art" mood="joy" />
      </div>
      {availability ? <p className={`cf-availability ${availability.playable ? "ready" : "waiting"}`}>{availability.message}</p> : null}
      {isCrop ? (
        <>
          <dl className="cf-facts">
            {card.type !== "harvest" ? (
              <div>
                <dt>{card.type === "seed" ? "種まき" : "植え付け"}</dt>
                <dd>{formatMonthRanges(card.plantMonths)}</dd>
              </div>
            ) : null}
            <div>
              <dt>収穫</dt>
              <dd>{formatMonthRanges(card.harvestMonths)}</dd>
            </div>
            {crop ? (
              <div>
                <dt>育つまで</dt>
                <dd>{crop.days}</dd>
              </div>
            ) : null}
          </dl>
          <SeasonBar plantMonths={card.type === "harvest" ? [] : card.plantMonths} harvestMonths={card.harvestMonths} current={current} />
          <p className="season-legend">
            {card.type !== "harvest" ? <span className="lg-plant">{card.type === "seed" ? "種まき" : "植え付け"}</span> : null}
            <span className="lg-harvest">収穫</span>
            {current ? <span className="lg-now">いまの月</span> : null}
          </p>
          <section className="cf-section">
            <h4>ゲームでの使い方</h4>
            <p>
              {card.type === "harvest"
                ? `${card.crop}が育っている区画に、収穫時期（${formatMonthRanges(card.harvestMonths)}）に使うと収穫判定。サイコロ＋補正が難易度${card.difficulty}をこえたら成功。`
                : `${formatMonthRanges(card.plantMonths)}に空いている区画へ植える。あとで対応する「${card.crop}収穫」カードで収穫しよう。`}
              {card.points ? ` 大物ボーナス：成功すると+${card.points}点。` : ""}
            </p>
          </section>
          {crop ? (
            <section className="cf-section">
              <h4>そだてかたのヒント</h4>
              <p>{crop.hint}</p>
            </section>
          ) : null}
          {card.companion?.length ? (
            <section className="cf-section companion">
              <h4>相性のよい野菜</h4>
              <p>{card.companion.join("・")}（上下のとなりの区画で育てると収穫値+1）</p>
            </section>
          ) : null}
          {crop ? (
            <section className="cf-section learn">
              <h4>
                <Icon name="book" size={14} /> 学べるポイント
              </h4>
              <p>{crop.learn}</p>
            </section>
          ) : null}
        </>
      ) : (
        <>
          <section className="cf-section">
            <h4>{card.type === "material" ? "使うと" : "起きること"}</h4>
            <p>{card.type === "material" ? materialRule[card.id] ?? card.effect : card.effect}</p>
          </section>
          {card.type === "material" && card.effect ? (
            <section className="cf-section">
              <h4>そだてかたのヒント</h4>
              <p>{card.effect}</p>
            </section>
          ) : null}
          {thing ? (
            <section className="cf-section learn">
              <h4>
                <Icon name="book" size={14} /> 学べるポイント
              </h4>
              <p>{thing.learn}</p>
            </section>
          ) : null}
        </>
      )}
    </article>
  );
}
