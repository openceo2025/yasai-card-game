import { cropsForLevel } from "@engine/cards";
import { getPlotInfo, type GameState } from "@engine/engine";
import { CropIcon } from "../art/crops";
import { takesLeft } from "../lib/view";
import { Sheet } from "./Sheet";

/** 収穫カード置き場: what is left in the tray, what is on the field, and quick buttons to take a card. */
export function TraySheet({ game, onTake, onClose }: { game: GameState; onTake: (plotIndex: number) => void; onClose: () => void }) {
  const left = takesLeft(game);
  const infos = game.plots.map((_, index) => getPlotInfo(game, index));
  const waiting = infos.filter((info) => info.crop && !info.crop.harvestCard);
  return (
    <Sheet title="収穫カード置き場" onClose={onClose} className="tray-sheet">
      <p className="sheet-lead">
        収穫カードは山札に入っていないよ。野菜を植えたら、ここから同じ野菜の収穫カードを取ってペアにしよう。取るのに区画の行動は使わない。
        <b>今月あと{left}枚</b>取れる。
      </p>
      {waiting.length ? (
        <ul className="tray-waiting">
          {waiting.map((info) => (
            <li key={info.plotIndex}>
              <span className="tray-crop">
                <CropIcon crop={info.crop!.name} />
              </span>
              <span className="tray-text">
                <strong>
                  区画{info.plotIndex + 1}の{info.crop!.name}
                </strong>
                <small>収穫期間 {info.crop!.windowLabel}</small>
              </span>
              <button type="button" className="btn btn-primary" disabled={!info.take.ok} onClick={() => onTake(info.plotIndex)}>
                {info.take.ok ? "取る" : "来月"}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="tray-empty">収穫カードを待っている野菜はないよ。</p>
      )}
      <ul className="tray-grid" aria-label="置き場の収穫カード">
        {cropsForLevel(game.level).map((crop) => {
          const inTray = game.tray.filter((card) => card.crop === crop.name).length;
          const onField = game.plots.filter((plot) => plot.crop?.harvestCard?.crop === crop.name).length;
          return (
            <li key={crop.name} className={inTray ? "" : "is-out"}>
              <span className="tray-crop">
                <CropIcon crop={crop.name} mood={inTray ? "happy" : "sleepy"} />
              </span>
              <strong>{crop.name}</strong>
              <small>
                置き場 {inTray}枚{onField ? `・畑 ${onField}枚` : ""}
              </small>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
