import { useEffect } from "react";
import { focusOnMount } from "../lib/focus";
import { Landscape, seasonLabel, seasonOf } from "../art/scenery";
import { feedback } from "../lib/feedback";
import type { MonthOverlay as MonthOverlayData } from "../lib/store";
import { typeLabel } from "../lib/view";
import { CardArt } from "../art/scenery";
import { MiniCardBack } from "./Cards";

const seasonWords: Record<string, string> = {
  spring: "植え付けの季節がはじまるよ",
  summer: "夏やさいがぐんぐん育つよ",
  autumn: "秋まきと収穫の季節",
  winter: "寒さに強い野菜の出番",
};

export function MonthOverlay({ data, onDone }: { data: MonthOverlayData; onDone: () => void }) {
  const season = seasonOf(data.month);
  useEffect(() => {
    feedback.month();
    const drawTimer = window.setTimeout(() => feedback.draw(), 450);
    const eventTimer = data.drawn.some((item) => item.event) ? window.setTimeout(() => feedback.event(), 1100) : undefined;
    return () => {
      window.clearTimeout(drawTimer);
      if (eventTimer) window.clearTimeout(eventTimer);
    };
  }, [data]);

  return (
    <div className={`overlay month-overlay season-${season}`} role="dialog" aria-modal="true" aria-label={`${data.month}月になった`} onClick={onDone}>
      <Landscape season={season} className="month-scene" detailed={false} />
      <div className="month-content" onClick={(event) => event.stopPropagation()}>
        {data.years > 1 && data.month === 1 ? <p className="new-year">{data.year}年目のはじまり！</p> : null}
        <div className="month-badge">
          {data.years > 1 ? <span className="month-year">{data.year}年目</span> : null}
          <span className="month-season">{seasonLabel[season]}</span>
          <strong>{data.month}月</strong>
        </div>
        <p className="month-word">{seasonWords[season]}</p>
        <p className="month-draw-title">{data.drawn.length ? `カードを${data.drawn.length}枚引いた` : "山札も捨て札もなくなった"}</p>
        <div className="drawn-row">
          {data.drawn.map(({ card, event }, index) => (
            <div key={card.instanceId} className={`drawn-card${event ? " is-event" : ""}`} style={{ animationDelay: `${0.35 + index * 0.22}s` }}>
              <div className="drawn-inner" style={{ animationDelay: `${0.35 + index * 0.22}s` }}>
                <div className="drawn-back">
                  <MiniCardBack />
                </div>
                <div className={`drawn-front type-${card.type}`}>
                  <span className="hc-type">{typeLabel[card.type]}</span>
                  <span className="drawn-art">
                    <CardArt card={card} />
                  </span>
                  <span className="drawn-name">{card.name}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
        {data.drawn.flatMap(({ card, event }) =>
          event ? (
            <p key={card.instanceId} className={`month-event tone-${event.tone}`}>
              <b>{event.title}</b>
              {event.text}
            </p>
          ) : [],
        )}
        {data.notes.map((note) => (
          <p key={note} className="month-note">
            {note}
          </p>
        ))}
        <button type="button" className="btn btn-primary btn-wide" onClick={onDone} ref={focusOnMount}>
          畑へ
        </button>
      </div>
    </div>
  );
}
