import { formatMonthRanges } from "@engine/cards";
import { getHarvestModifierBreakdown, plotActionUsed, type GameState, type PlotEffect } from "@engine/engine";
import { PlotPlant } from "../art/crops";
import { ThingIcon } from "../art/things";
import { plotStage, percent, type PlotTarget } from "../lib/view";

const stampLabel = { plant: "植", harvest: "収", material: "資" } as const;

type EffectLine = { key: string; tone: "good" | "guard" | "bad" | "warn" | "soil"; icon?: string; label: string; text: string };

/** Everything currently affecting a plot, written out so the player can read why a roll will go up or down. */
function effectLines(game: GameState, index: number): EffectLine[] {
  const plot = game.plots[index];
  const crop = plot.crop;
  const lines: EffectLine[] = [];
  const effects: PlotEffect[] = plot.effects ?? [];
  for (const [position, effect] of effects.entries()) {
    const tone = effect.kind === "pest" ? "bad" : effect.kind === "blocked" ? "guard" : effect.kind === "soil" ? "soil" : "guard";
    const remaining = effect.kind === "protect" && crop && crop.protectedTurns > 0 ? `（残り${crop.protectedTurns}か月）` : "";
    lines.push({ key: `e${position}`, tone, icon: effect.cardId, label: effect.source, text: `${effect.text}${remaining}` });
  }
  if (!crop) return lines;
  const breakdown = getHarvestModifierBreakdown(game, index);
  if (breakdown.companion) lines.push({ key: "companion", tone: "good", label: "相性", text: `${breakdown.companionWith}ととなり：収穫値+1` });
  if (plot.repeatPenaltyPending) lines.push({ key: "repeat", tone: "warn", label: "連作", text: "同じ科が続いた：品質が1段階下がる（たい肥で解消）" });
  if (game.weather) lines.push({ key: "weather", tone: "bad", label: game.weather.name, text: `収穫判定−${game.weather.harvestPenalty}（残り${game.weather.turns}か月）` });
  return lines;
}

export function PlotBed({
  game,
  index,
  target,
  dimmed,
  flashKey,
  hovered,
  onActivate,
}: {
  game: GameState;
  index: number;
  target?: PlotTarget;
  dimmed: boolean;
  flashKey?: number;
  hovered: boolean;
  onActivate: () => void;
}) {
  const plot = game.plots[index];
  const crop = plot.crop && !plot.crop.harvested ? plot.crop : undefined;
  const stage = plotStage(crop, game);
  const used = plotActionUsed(game, index);
  const harvestMonths = crop?.plant.harvestMonths ?? [];
  const name = crop ? crop.plant.crop ?? crop.plant.name : "空き区画";
  const sub = crop
    ? `${crop.plantedMonth}月植え・${crop.plant.family}／収穫 ${formatMonthRanges(harvestMonths)}`
    : plot.soilPrepared
      ? "土づくり済み・種や苗を植えられる"
      : "種・苗を植えられる";
  const lines = effectLines(game, index);
  const label = `区画${index + 1}：${name}。${sub}。${lines.map((line) => `${line.label} ${line.text}`).join("。")}${used ? "。今月は行動済み" : "。今月まだ行動できる"}${target ? `。${target.label}` : ""}`;

  return (
    <div
      className={`bed stage-${stage}${target ? " is-target" : ""}${dimmed ? " is-dim" : ""}${hovered ? " is-hover" : ""}`}
      data-plot-index={index}
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-disabled={dimmed}
      onClick={onActivate}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onActivate();
        }
      }}
    >
      <div className="bed-soil">
        <span className="bed-sign">区画{index + 1}</span>
        <div className="bed-plant" key={flashKey ?? "static"}>
          {crop ? (
            <PlotPlant crop={crop.plant.crop ?? ""} stage={stage === "ready" ? "ready" : stage === "sprout" ? "sprout" : "young"} mood={crop.pestPenalty ? "worried" : "happy"} />
          ) : (
            <span className={`bed-empty${plot.soilPrepared ? " prepared" : ""}`} aria-hidden="true" />
          )}
        </div>
        {crop && crop.pestPenalty > 0 ? (
          <span className="bed-bug" aria-hidden="true">
            <ThingIcon id="aphid" />
          </span>
        ) : null}
        {stage === "ready" ? <span className="bed-ready">収穫どき</span> : null}
      </div>
      <div className="bed-info">
        <div className="bed-head">
          <strong>{name}</strong>
          {target ? (
            <span className="bed-target">
              {hovered ? "ここに置く" : target.label}
              {target.chance !== undefined ? <b>{percent(target.chance)}</b> : null}
            </span>
          ) : (
            <span className={`bed-turn${used ? " used" : ""}`}>{used ? "今月済" : "今月OK"}</span>
          )}
        </div>
        <p className="bed-sub">{sub}</p>
        {lines.length ? (
          <ul className="bed-effects">
            {lines.map((line) => (
              <li key={line.key} className={`fx fx-${line.tone}`}>
                {line.icon ? (
                  <span className="fx-icon" aria-hidden="true">
                    <ThingIcon id={line.icon} />
                  </span>
                ) : null}
                <b>{line.label}</b>
                <span>{line.text}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <div className="bed-months" aria-hidden="true">
          {game.plotActions[index].map((record, monthIndex) => {
            const month = monthIndex + 1;
            const window = crop && harvestMonths.includes(month);
            return (
              <span
                key={month}
                className={`${month === game.month ? "now" : ""}${month < game.month ? " past" : ""}${window ? " window" : ""}${record ? ` stamp-${record.kind}` : ""}`}
              >
                {record ? stampLabel[record.kind] : month}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
