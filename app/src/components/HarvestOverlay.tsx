import { useEffect, useState } from "react";
import { focusOnMount } from "../lib/focus";
import { CropIcon } from "../art/crops";
import { Mascot } from "../art/scenery";
import { Sparkle } from "../art/parts";
import { feedback } from "../lib/feedback";
import type { HarvestOverlay as HarvestOverlayData } from "../lib/store";

const pipLayout: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const faceRotation: Record<number, string> = {
  1: "rotateX(0deg) rotateY(0deg)",
  2: "rotateX(-90deg) rotateY(0deg)",
  3: "rotateX(0deg) rotateY(-90deg)",
  4: "rotateX(0deg) rotateY(90deg)",
  5: "rotateX(90deg) rotateY(0deg)",
  6: "rotateX(0deg) rotateY(180deg)",
};

export function Dice({ value, rolling }: { value: number; rolling: boolean }) {
  return (
    <div className="dice-stage" aria-hidden="true">
      <div className={`dice${rolling ? " rolling" : ""}`} style={rolling ? undefined : { transform: `rotateX(-16deg) rotateY(20deg) ${faceRotation[value]}` }}>
        {[1, 2, 3, 4, 5, 6].map((face) => (
          <div key={face} className={`dice-face face-${face}`}>
            {Array.from({ length: 9 }, (_, cell) => (
              <span key={cell} className={pipLayout[face].includes(cell) ? `pip${face === 1 ? " red" : ""}` : ""} />
            ))}
          </div>
        ))}
      </div>
      <div className="dice-shadow" />
    </div>
  );
}

function signed(value: number): string {
  return value >= 0 ? `+${value}` : `−${Math.abs(value)}`;
}

export function HarvestOverlay({ data, onDone }: { data: HarvestOverlayData; onDone: () => void }) {
  const [phase, setPhase] = useState<"rolling" | "settling" | "result">("rolling");

  // The dice keeps rolling until the player stops it; the face it lands on was already decided by the engine.
  useEffect(() => {
    if (phase !== "rolling") return;
    feedback.dice();
    const timer = window.setInterval(() => feedback.dice(), 700);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "settling") return;
    const timer = window.setTimeout(() => {
      setPhase("result");
      if (data.quality) feedback.success(data.quality === "秀" ? 3 : data.quality === "優" ? 2 : 1);
      else feedback.fail();
    }, 650);
    return () => window.clearTimeout(timer);
  }, [phase, data]);

  const stop = () => {
    if (phase !== "rolling") return;
    feedback.select();
    setPhase("settling");
  };

  const { breakdown } = data;
  const parts = [
    { label: breakdown.companion.with.length ? `相性（${[...new Set(breakdown.companion.with)].join("・")}）` : "相性", value: breakdown.companion.value },
    { label: breakdown.material.name ?? "資材", value: breakdown.material.value },
    { label: breakdown.pests.names.join("・") || "害虫", value: breakdown.pests.value },
    { label: "連作", value: breakdown.renzaku.value },
    { label: breakdown.weather.name ?? "天気", value: breakdown.weather.value },
  ].filter((part) => part.value !== 0);
  const success = Boolean(data.quality);
  const headline = data.quality ? `${data.quality}！` : "失敗…";
  const cheer = success
    ? data.repeat
      ? data.lastChance
        ? "収穫期間はこれでおしまい。たくさんとれたね！"
        : `また来月もとれるよ（${data.windowLabel}まで）。`
      : "収穫完了！畑を片付けたよ。"
    : data.lastChance
      ? "今月が最後のチャンスだった…。次はきっと！"
      : "収穫期間のうちなら、来月また挑戦できるよ。";
  const note = data.guaranteed && data.total - data.difficulty <= 0 ? "初級なので、ぶじに「良」で収穫できたよ。" : undefined;

  return (
    <div className="overlay harvest-overlay" role="dialog" aria-modal="true" aria-label="収穫判定" onClick={() => (phase === "result" ? onDone() : stop())}>
      <div className={`harvest-panel paper phase-${phase}${success ? " is-success" : " is-fail"}`} onClick={(event) => event.stopPropagation()}>
        <div className="wood-title">
          <strong>収穫判定</strong>
          <span>区画{data.plotIndex + 1}の{data.crop}</span>
        </div>
        <div className="harvest-stage">
          <div className="harvest-crop">
            <CropIcon crop={data.crop} mood={phase !== "result" ? "surprised" : success ? "joy" : "sad"} />
          </div>
          <button type="button" className="dice-button" onClick={stop} disabled={phase !== "rolling"} aria-label="サイコロを止める">
            <Dice value={data.die} rolling={phase === "rolling"} />
          </button>
        </div>
        <div className="harvest-math" aria-live="polite">
          {phase === "rolling" ? (
            <button type="button" className="stop-button" onClick={stop} ref={focusOnMount}>
              ストップ！
            </button>
          ) : phase === "settling" ? (
            <p className="rolling-text">ころころ…</p>
          ) : (
            <>
              <p className="equation">
                <span>
                  出目 <b>{data.die}</b>
                </span>
                <span className={data.breakdown.total >= 0 ? "plus" : "minus"}>{signed(data.breakdown.total)}</span>
                <span>=</span>
                <b className="total">{data.total}</b>
                <span className="vs">難しさ {data.difficulty}</span>
              </p>
              {parts.length ? (
                <p className="breakdown">
                  {parts.map((part) => (
                    <span key={part.label} className={part.value > 0 ? "plus" : "minus"}>
                      {part.label} {signed(part.value)}
                    </span>
                  ))}
                </p>
              ) : null}
              {note ? <p className="breakdown">{note}</p> : null}
            </>
          )}
        </div>
        {phase === "result" ? (
          <div className="harvest-result">
            <div className={`quality-stamp q-${data.quality ?? "fail"}`}>
              {success ? (
                <svg viewBox="0 0 100 100" className="stamp-sparkles" aria-hidden="true">
                  <Sparkle x={12} y={20} s={1.2} />
                  <Sparkle x={88} y={16} s={0.9} />
                  <Sparkle x={90} y={82} s={1.1} />
                </svg>
              ) : null}
              <span>{headline}</span>
            </div>
            {success ? (
              <p className="points-pop">
                +{data.points}点{data.repeat && data.pick ? <small>（{data.pick}回目）</small> : null}
              </p>
            ) : null}
            <div className="harvest-cheer">
              <Mascot mood={success ? "joy" : "worried"} className="cheer-mascot" />
              <p>{cheer}</p>
            </div>
            <button type="button" className="btn btn-primary btn-wide" onClick={onDone} ref={focusOnMount}>
              {success ? "やったね！" : "つぎへ"}
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
