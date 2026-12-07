import { useState, type ReactNode } from "react";
import { focusOnMount } from "../lib/focus";
import { CropIcon } from "../art/crops";
import { Icon } from "../art/Icon";
import { CardArt, Mascot } from "../art/scenery";
import { cardDefs } from "@engine/cards";

const sample = (id: string) => cardDefs.find((card) => card.id === id)!;

type Page = { title: string; art: ReactNode; body: ReactNode };

const pages: Page[] = [
  {
    title: "季節にあわせて、野菜を育てよう",
    art: (
      <div className="guide-art row">
        <CropIcon crop="ホウレンソウ" />
        <CropIcon crop="トマト" mood="joy" />
        <CropIcon crop="カブ" />
      </div>
    ),
    body: (
      <>
        <p>1ターンは1か月。4つの区画で野菜を育てて収穫します。初級は1年、中級は2年、上級は3年のあいだ畑を育てます。</p>
        <p>
          最後の12月が終わったときの点数で称号が決まるよ。<b>初級の最初の目標は5点「見習い農家」</b>。
        </p>
        <p>初級は野菜5種類で収穫は必ず成功、中級は全14種類、上級は病害虫や悪い天気も起こります。</p>
      </>
    ),
  },
  {
    title: "光るカード → 区画をタップ",
    art: (
      <div className="guide-art row">
        <span className="guide-card glow">
          <CardArt card={sample("spinach-seed")} />
          <small>今植えられる</small>
        </span>
        <Icon name="next" size={28} className="guide-arrow" />
        <span className="guide-bed">区画1</span>
      </div>
    ),
    body: (
      <>
        <p>光っているカードは今月使えるカード。タップして、光った区画をタップすれば植えられます（区画へドラッグしてもOK）。</p>
        <p>1つの区画でできる行動は、1か月に1回まで。</p>
      </>
    ),
  },
  {
    title: "収穫はサイコロで判定",
    art: (
      <div className="guide-art row">
        <span className="guide-card">
          <CardArt card={sample("spinach-harvest")} />
          <small>今収穫できる</small>
        </span>
        <span className="guide-formula">
          出目 + 補正 &gt; 難易度
          <em>で成功！</em>
        </span>
      </div>
    ),
    body: (
      <>
        <p>
          収穫時期になったら「収穫カード」を使おう。こえた差で品質が決まります：<b className="txt-good">良 1点</b>・<b className="txt-great">優 3点</b>・
          <b className="txt-best">秀 5点</b>。
        </p>
        <p>相性のよい野菜を上下のとなりに植えたり、資材で守ったりすると+1。害虫や悪い天気は−1。</p>
      </>
    ),
  },
  {
    title: "「次の月へ」で2枚引く",
    art: (
      <div className="guide-art row">
        <CardArt card={sample("long-rain")} className="guide-mini" />
        <CardArt card={sample("compost")} className="guide-mini" />
        <CardArt card={sample("ladybug")} className="guide-mini" />
      </div>
    ),
    body: (
      <>
        <p>月の終わりに山札から2枚。<b>上級</b>では、病害虫と天候のカードが引いた瞬間に起こります。</p>
        <p>同じ科の野菜を同じ区画で続けて育てると「連作」で品質が下がるよ。たい肥で防げます。収穫時期を過ぎた野菜は枯れてしまうので注意。</p>
      </>
    ),
  },
];

export function GuideOverlay({ onClose, firstTime }: { onClose: () => void; firstTime: boolean }) {
  const [page, setPage] = useState(0);
  const last = page === pages.length - 1;
  const current = pages[page];
  return (
    <div className="overlay guide-overlay" role="dialog" aria-modal="true" aria-label="遊び方">
      <div className="guide-panel paper">
        <div className="wood-title">
          <strong>{firstTime ? "はじめての畑へようこそ" : "遊び方"}</strong>
          <span>
            {page + 1} / {pages.length}
          </span>
        </div>
        <div className="guide-page" key={page}>
          {current.art}
          <h3>{current.title}</h3>
          <div className="guide-body">{current.body}</div>
        </div>
        <div className="guide-dots" aria-hidden="true">
          {pages.map((_, index) => (
            <span key={index} className={index === page ? "on" : ""} />
          ))}
        </div>
        <div className="guide-actions">
          {page > 0 ? (
            <button type="button" className="btn btn-ghost" onClick={() => setPage(page - 1)}>
              もどる
            </button>
          ) : (
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              とばす
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={() => (last ? onClose() : setPage(page + 1))} ref={focusOnMount}>
            {last ? (firstTime ? "畑へ行く" : "とじる") : "つぎへ"}
          </button>
        </div>
        <Mascot className="guide-mascot" mood={last ? "joy" : "happy"} />
      </div>
    </div>
  );
}
