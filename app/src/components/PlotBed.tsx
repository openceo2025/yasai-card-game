import { getPlotInfo, type GameState, type PlotInfo } from "@engine/engine";
import { materialHarvestBonus } from "@engine/cards";
import type { MouseEvent } from "react";
import { PlotPlant } from "../art/crops";
import { CardArt } from "../art/scenery";
import { ThingIcon } from "../art/things";
import { growthArt, percent, type PlotTarget } from "../lib/view";

type Badge = { key: string; tone: "good" | "guard" | "bad" | "warn" | "soil"; icon?: string; text: string };

/** Everything that changes this vegetable's roll, written out in words (not colour alone). */
function badges(game: GameState, info: PlotInfo): Badge[] {
  const crop = info.crop;
  if (!crop) return [];
  const list: Badge[] = [];
  if (crop.material) list.push({ key: "material", tone: crop.material.guard ? "guard" : "good", icon: crop.material.id, text: `${crop.material.name} +${materialHarvestBonus(crop.material, crop.picks)}${crop.material.guard ? "・虫よけ" : ""}` });
  crop.pests.forEach((pest, index) => list.push({ key: `pest${index}`, tone: "bad", icon: pest.id, text: `${pest.name} −1` }));
  if (crop.renzaku) list.push({ key: "renzaku", tone: "warn", text: "連作 −1" });
  if (crop.companionWith.length) list.push({ key: "companion", tone: "good", text: `相性 +1（${[...new Set(crop.companionWith)].join("・")}）` });
  if (game.weather) list.push({ key: "weather", tone: "bad", icon: game.weather.card.id, text: `${game.weather.card.name} −${game.weather.penalty}` });
  if (crop.repeat) list.push({ key: "repeat", tone: "soil", text: crop.picks ? `くり返し収穫・${crop.picks}回とれた` : "くり返し収穫" });
  return list;
}

export function PlotBed({
  game,
  index,
  target,
  dimmed,
  flashKey,
  hovered,
  onActivate,
  onTake,
  onHarvest,
}: {
  game: GameState;
  index: number;
  target?: PlotTarget;
  dimmed: boolean;
  flashKey?: number;
  hovered: boolean;
  onActivate: () => void;
  onTake: () => void;
  onHarvest: () => void;
}) {
  const info = getPlotInfo(game, index);
  const crop = info.crop;
  const stage = crop ? crop.stage : "empty";
  const name = crop ? crop.name : "空き区画";
  const sub = crop
    ? `${crop.family}・収穫期間 ${crop.windowLabel}${crop.monthsToWindow > 0 ? `（あと${crop.monthsToWindow}か月）` : stage === "lastChance" ? "（今月が最後）" : ""}`
    : info.soil
      ? "土づくり済み：次の野菜は+1・連作なし"
      : info.previous
        ? `前作：${info.previous.crop}（${info.previous.family}）`
        : "種・苗を植えられる";
  const list = badges(game, info);
  const odds = info.harvest.odds;
  const stop = (event: MouseEvent, action: () => void) => {
    event.stopPropagation();
    action();
  };
  const yearStart = (game.year - 1) * 12;
  const label = [
    `区画${index + 1}：${name}`,
    sub,
    ...list.map((badge) => badge.text),
    crop ? (crop.harvestCard ? "収穫カードあり" : "収穫カードなし") : "",
    info.acted ? "今月は使用済み" : "今月まだ使える",
  ]
    .filter(Boolean)
    .join("。");

  return (
    <section
      className={`bed stage-${stage}${target ? " is-target" : ""}${dimmed ? " is-dim" : ""}${hovered ? " is-hover" : ""}`}
      data-plot-index={index}
      aria-label={label}
      onClick={onActivate}
    >
      <div className="bed-soil">
        <span className="bed-sign">区画{index + 1}</span>
        <div className="bed-plant" key={flashKey ?? "static"}>
          {crop ? (
            <PlotPlant crop={crop.name} stage={growthArt(crop.stage)} mood={crop.pests.length ? "worried" : "happy"} />
          ) : (
            <span className={`bed-empty${info.soil ? " prepared" : ""}`} aria-hidden="true" />
          )}
        </div>
        {crop?.pests.length ? (
          <span className="bed-bug" aria-hidden="true">
            <ThingIcon id={crop.pests[0].id} />
          </span>
        ) : null}
        {stage === "ready" ? <span className="bed-ready">収穫どき</span> : stage === "lastChance" ? <span className="bed-ready last">今月が最後</span> : null}
      </div>
      <div className="bed-info">
        <div className="bed-head">
          <strong>{name}</strong>
          {target ? (
            <button type="button" className="bed-target" aria-label={`区画${index + 1}：${target.label}${target.preview ? "。" + target.preview : ""}`} onClick={(event) => stop(event, onActivate)}>
              {hovered ? "ここに置く" : target.label}
            </button>
          ) : (
            <span className={`bed-turn${info.acted ? " used" : ""}`}>{info.acted ? "今月済" : "今月OK"}</span>
          )}
        </div>
        <p className={`bed-sub${target?.preview ? " bed-preview" : ""}`}>{target?.preview ?? sub}</p>
        {list.length ? (
          <ul className="bed-effects bed-badges">
            {list.map((badge) => (
              <li key={badge.key} className={`fx fx-${badge.tone}`}>
                {badge.icon ? (
                  <span className="fx-icon" aria-hidden="true">
                    <ThingIcon id={badge.icon} />
                  </span>
                ) : null}
                <span>{badge.text}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {crop ? (
          <div className="bed-actions">
            <span className={`pair-slot${crop.harvestCard ? " has-card" : ""}`}>
              <span className="pair-mini" aria-hidden="true">
                <CardArt card={crop.plant} />
              </span>
              <span className="pair-plus" aria-hidden="true">
                ＋
              </span>
              {crop.harvestCard ? (
                <span className="pair-mini harvest" aria-hidden="true">
                  <CardArt card={crop.harvestCard} mood="joy" />
                </span>
              ) : info.take.ok ? (
                <button type="button" className="take-button" disabled={Boolean(target) || dimmed} onClick={(event) => stop(event, onTake)}>
                  収穫カードをとる
                </button>
              ) : (
                <span className="pair-empty">{info.take.reason}</span>
              )}
            </span>
            {info.harvest.ok ? (
              <button type="button" className="harvest-button" disabled={Boolean(target) || dimmed} onClick={(event) => stop(event, onHarvest)}>
                収穫する{odds ? <b>{percent(odds.success)}</b> : null}
              </button>
            ) : null}
          </div>
        ) : null}
        {crop ? (
          <div className="bed-months" aria-hidden="true">
            {Array.from({ length: 12 }, (_, monthIndex) => {
              const month = monthIndex + 1;
              const turn = yearStart + month;
              const inWindow = turn >= crop.windowFrom && turn <= crop.windowTo;
              const planted = turn === crop.plantedTurn;
              return (
                <span
                  key={month}
                  className={`${month === game.month ? "now" : ""}${month < game.month ? " past" : ""}${inWindow ? " window" : ""}${planted ? " stamp-plant" : ""}`}
                >
                  {planted ? "植" : month}
                </span>
              );
            })}
          </div>
        ) : null}
      </div>
    </section>
  );
}
