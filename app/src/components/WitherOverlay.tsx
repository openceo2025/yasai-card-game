import { useEffect } from "react";
import { CropIcon } from "../art/crops";
import { Mascot } from "../art/scenery";
import { feedback } from "../lib/feedback";
import { focusOnMount } from "../lib/focus";
import type { WitherOverlay as WitherOverlayData } from "../lib/store";

/** Shown after "次の月へ" when a crop's harvest season ran out before it was harvested. */
export function WitherOverlay({ data, onDone }: { data: WitherOverlayData; onDone: () => void }) {
  useEffect(() => {
    feedback.fail();
  }, []);
  const names = data.withered.map((item) => item.crop).join("と");
  return (
    <div className="overlay wither-overlay" role="dialog" aria-modal="true" aria-label="収穫できずに枯れてしまった" onClick={onDone}>
      <div className="wither-panel paper" onClick={(event) => event.stopPropagation()}>
        <div className="wood-title wither-title">
          <strong>枯れてしまった…</strong>
          <span>収穫期間が終わってしまった</span>
        </div>
        <div className="wither-crops">
          {data.withered.map((item) => (
            <div key={item.plotIndex} className="wither-crop">
              <span className="wither-art">
                <CropIcon crop={item.crop} mood="sad" />
                <span className="wither-drops" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              </span>
              <strong>区画{item.plotIndex + 1}の{item.crop}</strong>
              <small>
                収穫期間 {item.window}
                {item.hadCard ? "・収穫に成功しなかった" : "・収穫カードがなかった"}
              </small>
            </div>
          ))}
        </div>
        <p className="wither-message">
          {names}は1回も収穫できないまま、収穫期間が終わってしまった。区画は片付けたので、また植えられるよ。
        </p>
        <div className="wither-tip">
          <Mascot mood="worried" className="wither-mascot" />
          <p>
            <b>学べるポイント</b>
            野菜には食べごろの時期があるよ。収穫カードは早めに置き場から取っておき、収穫期間に入ったらすぐにサイコロをふろう。
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-wide" onClick={onDone} ref={focusOnMount}>
          次はがんばる
        </button>
      </div>
    </div>
  );
}
