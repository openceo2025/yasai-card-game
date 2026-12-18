import { formatMonthRanges, QUALITIES, type Card, type CardDef } from "@engine/cards";
import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { Icon } from "../art/Icon";
import { CardArt, CardBack } from "../art/scenery";
import { cropNotes, familyNotes, thingNotes } from "../content/cardInfo";
import { typeLabel } from "../lib/view";

type CardLike = Omit<CardDef, "copies" | "levels"> & Partial<Pick<CardDef, "copies" | "levels">>;

export function HandCard({
  card,
  playable,
  message,
  selected,
  onSelect,
  onPointerDown,
  style,
}: {
  card: Card;
  playable: boolean;
  message: string;
  selected: boolean;
  onSelect: (event: MouseEvent<HTMLButtonElement>) => void;
  onPointerDown?: (event: PointerEvent<HTMLButtonElement>) => void;
  style?: CSSProperties;
}) {
  const longName = card.name.length >= 8;
  return (
    <button
      type="button"
      className={`hand-card type-${card.type}${playable ? " is-playable" : ""}${selected ? " is-selected" : ""}`}
      aria-pressed={selected}
      aria-label={`${card.name}（${typeLabel[card.type]}）。${message}`}
      onClick={onSelect}
      onPointerDown={onPointerDown}
      data-card-id={card.instanceId}
      style={style}
    >
      <span className="hc-top">
        <span className="hc-type">{typeLabel[card.type]}</span>
        {card.family ? <span className="hc-family">{card.family}</span> : null}
      </span>
      <span className="hc-art">
        <CardArt card={card} />
      </span>
      <span className={`hc-name${longName ? " is-long" : ""}`}>{card.name}</span>
      <span className="hc-status">{message}</span>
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
    <span className="stars" aria-label={`難しさ${value}`}>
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

/** "出目＋補正が4で良 4点" rows printed on a harvest card. */
export function PointsTable({ difficulty, points }: { difficulty: number; points: readonly [number, number, number] }) {
  return (
    <table className="points-table">
      <thead>
        <tr>
          <th scope="col">出目＋補正</th>
          <th scope="col">品質</th>
          <th scope="col">点数</th>
        </tr>
      </thead>
      <tbody>
        {QUALITIES.map((quality, index) => (
          <tr key={quality} className={`q-row q-${index}`}>
            <td>
              {difficulty + 1 + index}
              {index === 2 ? "以上" : ""}
            </td>
            <td>{quality}</td>
            <td>
              <b>{points[index]}</b>点
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Section({ title, children, className = "" }: { title: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`cf-section ${className}`}>
      <h4>{title}</h4>
      <p>{children}</p>
    </section>
  );
}

/** Full-size card face used in the detail sheet and the field guide. */
export function CardFace({ card, availability, current }: { card: CardLike; availability?: { playable: boolean; message: string }; current?: number }) {
  const note = card.crop ? cropNotes[card.crop] : undefined;
  const thing = thingNotes[card.id];
  const isPlant = card.type === "seed" || card.type === "seedling";
  const isCrop = isPlant || card.type === "harvest";
  const harvestName = `${card.crop}の収穫`;
  return (
    <article className={`card-face type-${card.type}`}>
      <header className="cf-head">
        <h3>{card.name}</h3>
        <span className="cf-family">{isCrop ? card.family : thing?.category}</span>
      </header>
      <div className="cf-tags">
        <span className="cf-type">{typeLabel[card.type]}カード</span>
        {card.difficulty ? (
          <span className="cf-diff">
            難しさ <Stars value={card.difficulty} />
          </span>
        ) : null}
        {isCrop && card.repeat ? <span className="cf-diff">くり返し収穫</span> : null}
        {card.overwinter ? <span className="cf-diff">冬越し</span> : null}
        {card.guard ? <span className="cf-diff">虫よけ</span> : null}
        {card.type === "weather" ? <span className="cf-diff">{(card.months ?? 1) > 1 ? "今月と来月" : "今月だけ"}</span> : null}
      </div>
      <div className="cf-window">
        <CardArt card={card} className="cf-art" mood="joy" />
      </div>
      {availability ? <p className={`cf-availability ${availability.playable ? "ready" : "waiting"}`}>{availability.message}</p> : null}
      {isCrop ? (
        <>
          <dl className="cf-facts">
            {isPlant ? (
              <div>
                <dt>{card.type === "seed" ? "種まき" : "植え付け"}</dt>
                <dd>{formatMonthRanges(card.plantMonths)}</dd>
              </div>
            ) : null}
            <div>
              <dt>育つまで</dt>
              <dd>{card.growMonths}か月</dd>
            </div>
            <div>
              <dt>とりどき</dt>
              <dd>{formatMonthRanges(card.harvestMonths)}</dd>
            </div>
          </dl>
          <SeasonBar plantMonths={isPlant ? card.plantMonths : []} harvestMonths={card.harvestMonths} current={current} />
          <p className="season-legend">
            {isPlant ? <span className="lg-plant">{card.type === "seed" ? "種まき" : "植え付け"}</span> : null}
            <span className="lg-harvest">とりどき</span>
            {current ? <span className="lg-now">いまの月</span> : null}
          </p>
          {card.type === "harvest" && card.difficulty && card.harvestPoints ? <PointsTable difficulty={card.difficulty} points={card.harvestPoints} /> : null}
          <Section title="ゲームでの使い方">
            {isPlant
              ? `植えどきに空いている区画へ植える。${card.growMonths}か月たつと収穫期間。置き場から「${harvestName}」カードを取ってペアにしたら、収穫できる。`
              : `置き場から取って、育っている${card.crop}の上に置く（ペア）。収穫期間に「収穫する」でサイコロ。出目＋補正が難しさ${card.difficulty}より大きければ成功。`}
            {card.repeat ? " くり返し収穫：収穫期間のあいだ、毎月とれる。" : " 1回とれたら、畑を片付ける。"}
            {card.overwinter ? " 秋に植えて冬をこし、次の年の春にとれる。" : ""}
          </Section>
          {note && isPlant ? (
            <>
              <Section title="育て方のヒント">{note.grow}</Section>
              <Section title="育つまでの目安">{`${note.days}（一般地の目安）`}</Section>
            </>
          ) : null}
          {note && !isPlant ? (
            <>
              <Section title="とり方のコツ">{note.harvest}</Section>
              <Section title="食べ方・保存">{note.eat}</Section>
            </>
          ) : null}
          {isPlant && card.companion?.length ? (
            <Section title="相性のよい野菜" className="companion">
              {`${card.companion.join("・")}（上下のとなりの区画で育てると、おたがい収穫+1）`}
            </Section>
          ) : null}
          {card.family && familyNotes[card.family] ? <Section title="科">{`${familyNotes[card.family]}。前作と同じ科を続けて植えると連作で−1。`}</Section> : null}
          {note ? (
            <Section
              title={
                <>
                  <Icon name="book" size={14} /> 学べるポイント
                </>
              }
              className="learn"
            >
              {note.learn}
            </Section>
          ) : null}
        </>
      ) : (
        <>
          <Section title={card.type === "material" ? "使うと" : "起きること"}>
            {card.effect}
            {card.type !== "material" ? "（上級だけ。引いたらすぐに起きて、手札には入らない）" : ""}
          </Section>
          {card.only?.length ? <Section title="使える野菜">{card.only.join("・")}</Section> : null}
          {thing?.hint ? <Section title="使い方のヒント">{thing.hint}</Section> : null}
          {thing ? (
            <Section
              title={
                <>
                  <Icon name="book" size={14} /> 学べるポイント
                </>
              }
              className="learn"
            >
              {thing.learn}
            </Section>
          ) : null}
        </>
      )}
    </article>
  );
}
