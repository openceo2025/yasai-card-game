import { useId, useRef, useState, type ReactNode } from "react";
import { feedback } from "../lib/feedback";
import { useModal } from "../lib/modal";
import { CropIcon } from "../art/crops";
import { Icon } from "../art/Icon";
import { CardArt } from "../art/scenery";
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
        <CropIcon crop="イチゴ" />
      </div>
    ),
    body: (
      <>
        <p>1ターンは1か月。4つの区画で野菜を育てて収穫し、点数を集めます。初級は1年、中級は2年、上級は3年。</p>
        <p>最後の12月が終わったときの合計点で称号が決まるよ。</p>
      </>
    ),
  },
  {
    title: "野菜は「ペア」で収穫する",
    art: (
      <div className="guide-art row">
        <span className="guide-card">
          <CardArt card={sample("spinach-seed")} />
          <small>種・苗カード</small>
        </span>
        <span className="guide-formula">＋</span>
        <span className="guide-card glow">
          <CardArt card={sample("spinach-harvest")} />
          <small>収穫カード</small>
        </span>
      </div>
    ),
    body: (
      <>
        <p>手札から種・苗カードを植えたら、「収穫カード置き場」から同じ野菜の収穫カードを取って、野菜の上に置こう（ペア）。</p>
        <p>
          収穫カードは山札には入っていないよ。取れるのは<b>1か月に1枚</b>（初級は2枚）。取るのに区画の行動は使いません。
        </p>
      </>
    ),
  },
  {
    title: "1か月の流れ",
    art: (
      <div className="guide-art row">
        <span className="guide-card glow">
          <CardArt card={sample("tomato-seedling")} />
          <small>今植えられる</small>
        </span>
        <Icon name="next" size={28} className="guide-arrow" />
        <span className="guide-bed">区画1</span>
      </div>
    ),
    body: (
      <>
        <p>①植える・資材を使う・収穫する（どれも1つの区画で1か月に1回まで）②収穫カードを取る ③「次の月へ」で山札から2枚引く。</p>
        <p>光っているカードは今月使えるカード。タップして、光った区画をタップしよう（区画へドラッグしてもOK）。手札は月のおわりに7枚まで。</p>
      </>
    ),
  },
  {
    title: "植えどき・育つまで・とりどき",
    art: (
      <div className="guide-art row">
        <CropIcon crop="カブ" />
        <span className="guide-formula">
          植えて2か月
          <em>→ 収穫期間</em>
        </span>
      </div>
    ),
    body: (
      <>
        <p>カードには「植えどき」「育つまで（○か月）」「とりどき」が書いてあるよ。植えた月から「育つまで」たつと、とりどきの月が収穫期間になります。</p>
        <p>収穫期間が終わるまでに1回もとれないと、野菜は枯れてしまう。区画には収穫期間がいつか表示されるよ。</p>
      </>
    ),
  },
  {
    title: "収穫はサイコロで判定",
    art: (
      <div className="guide-art row">
        <span className="guide-card">
          <CardArt card={sample("tomato-harvest")} />
          <small>難しさ3</small>
        </span>
        <span className="guide-formula">
          出目 + 補正 &gt; 難しさ
          <em>で成功！</em>
        </span>
      </div>
    ),
    body: (
      <>
        <p>
          区画の「収穫する」でサイコロ。難しさより1大きいと<b className="txt-good">良</b>、2大きいと<b className="txt-great">優</b>、3以上で<b className="txt-best">秀</b>。
        </p>
        <p>点数は野菜ごとにちがい、収穫カードに書いてあるよ（トマトなら良4点・優6点・秀8点）。失敗しても、収穫期間のうちなら来月また挑戦できる。初級は失敗なし。</p>
      </>
    ),
  },
  {
    title: "くり返し収穫と冬越し野菜",
    art: (
      <div className="guide-art row">
        <CropIcon crop="トマト" mood="joy" />
        <CropIcon crop="タマネギ" />
        <CropIcon crop="エンドウ" />
      </div>
    ),
    body: (
      <>
        <p>トマト・キュウリ・ナスなどの「くり返し収穫」の野菜は、収穫期間のあいだ毎月とれる。ほかの野菜は1回とれたら畑を片付けます。</p>
        <p>タマネギ・ソラマメ・エンドウ・イチゴは「冬越し野菜」。秋に植えて、次の年の春にとれるよ（中級・上級）。</p>
      </>
    ),
  },
  {
    title: "資材・連作・相性",
    art: (
      <div className="guide-art row">
        <CardArt card={sample("tunnel")} className="guide-mini" />
        <CardArt card={sample("compost")} className="guide-mini" />
        <CropIcon crop="バジル" />
      </div>
    ),
    body: (
      <>
        <p>資材は野菜1つに1枚。通常は収穫+1。支柱ネットと人工授粉は、使える野菜が限られるかわりに、新しいゲームでは初収穫まで+2（2回目から+1）。前作と同じ科を同じ区画に植えると「連作」で−1。</p>
        <p>たい肥は空いた区画に使う「土づくり」。次に植えた野菜は連作にならず+1。相性のよい野菜を上下のとなりで育てると、おたがい+1。</p>
      </>
    ),
  },
  {
    title: "上級のできごと",
    art: (
      <div className="guide-art row">
        <CardArt card={sample("aphid")} className="guide-mini" />
        <CardArt card={sample("long-rain")} className="guide-mini" />
        <CardArt card={sample("ladybug")} className="guide-mini" />
      </div>
    ),
    body: (
      <>
        <p>上級では、害虫や天気のカードが引いた瞬間に起こります（手札には入らない）。害虫は−1、長雨などの天気はすべての収穫が−1（台風は−2）。</p>
        <p>トンネル・防虫ネット・べたがけは「虫よけ」。害虫が来たら代わりに守ってくれる。ついた害虫は、てんとう虫で取りのぞけるよ。</p>
      </>
    ),
  },
];

export function GuideOverlay({ onClose, firstTime, backLabel }: { onClose: () => void; firstTime: boolean; backLabel?: string }) {
  const [page, setPage] = useState(firstTime ? -1 : 0);
  const panel = useRef<HTMLDivElement>(null);
  const heading = useId();
  useModal(panel, onClose, { initial: ".guide-primary", restore: firstTime ? ".menu-button" : undefined });
  const welcome = page < 0;
  const last = page === pages.length - 1;
  const current = pages[page];
  const advance = (delta: number) => {
    const next = page + delta;
    if (next >= pages.length || next < (firstTime ? -1 : 0)) return;
    feedback.menu(delta < 0 ? "back" : "forward");
    setPage(next);
  };
  return (
    <div className="overlay guide-overlay">
      <div className="guide-panel paper" role="dialog" aria-modal="true" aria-labelledby={heading} tabIndex={-1} ref={panel}
        onKeyDown={(event) => {
          if (welcome || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
          event.preventDefault();
          advance(event.key === "ArrowRight" ? 1 : -1);
        }}>
        <header className="guide-menu-head">
          <div>
            <span>{welcome ? "はじめての畑" : "畑の手引き"}</span>
            <h2 id={heading}>{welcome ? "種まきの準備をしよう" : "遊び方"}</h2>
          </div>
          <button type="button" className="icon-button menu-control" aria-label={backLabel ?? (firstTime ? "畑へ行く" : "閉じる")} onClick={onClose}>
            <Icon name={backLabel ? "back" : "close"} />
          </button>
        </header>
        <div className="guide-reader">
          {welcome ? (
            <div className="guide-welcome">
              <div className="guide-sprout"><CropIcon crop="ホウレンソウ" /></div>
              <p><strong>最初の種はホウレンソウ。</strong><br />1月は準備。2月に手札の種をえらび、空いている区画に植えよう。</p>
              <ol className="guide-path" aria-label="遊びの流れ">
                <li><Icon name="seed" size={18} />植える</li>
                <li><Icon name="cards" size={18} />カードをそろえる</li>
                <li><Icon name="basket" size={18} />収穫する</li>
              </ol>
            </div>
          ) : (
            <div className="guide-page" key={page} aria-live="polite" aria-atomic="true">
              <span className="guide-chapter">手引き {page + 1} / {pages.length}</span>
              <h3>{current.title}</h3>
              {current.art}
              <div className="guide-body">{current.body}</div>
            </div>
          )}
        </div>
        <footer className="guide-actions">
          {welcome ? (
            <button type="button" className="btn btn-ghost menu-control" onClick={() => advance(1)}>遊び方を読む</button>
          ) : (
            <button type="button" className="btn btn-ghost menu-control" onClick={() => page > 0 || firstTime ? advance(-1) : onClose()}>
              {page > 0 || firstTime ? "前へ" : backLabel ? "メニューへ" : "とじる"}
            </button>
          )}
          <button type="button" className="btn btn-primary guide-primary menu-control" onClick={() => welcome || last ? onClose() : advance(1)}>
            {welcome || last ? (firstTime ? "畑へ行く" : "とじる") : "次へ"} <Icon name="next" size={16} />
          </button>
        </footer>
      </div>
    </div>
  );
}
