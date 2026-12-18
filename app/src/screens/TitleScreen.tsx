import { LEVELS, type Level } from "@engine/cards";
import { CropIcon } from "../art/crops";
import { Icon } from "../art/Icon";
import { Bird, Landscape, Mascot, seasonLabel, seasonOf } from "../art/scenery";
import type { Profile } from "../lib/persistence";

type SavedField = { level: Level; year: number; month: number; score: number };

export function TitleScreen({
  profile,
  savedField,
  onPlay,
  onResume,
  onCardBook,
  onGuide,
  onRanking,
  onSettings,
}: {
  profile: Profile;
  savedField?: SavedField;
  onPlay: () => void;
  onResume: () => void;
  onCardBook: () => void;
  onGuide: () => void;
  onRanking: () => void;
  onSettings: () => void;
}) {
  const best = Math.max(profile.best.easy, profile.best.normal, profile.best.hard);
  const tools = [
    { icon: "help", label: "遊び方", action: onGuide },
    { icon: "cards", label: "カード図鑑", action: onCardBook },
    { icon: "trophy", label: "きろく", action: onRanking },
    { icon: "gear", label: "せってい", action: onSettings },
  ] as const;
  return (
    <main className="title-screen">
      <Landscape season="spring" className="title-scene" />
      <div className="title-veggies" aria-hidden="true">
        <CropIcon crop="カブ" className="tv tv-1" />
        <CropIcon crop="トマト" className="tv tv-2" mood="joy" />
        <CropIcon crop="ニンジン" className="tv tv-3" />
        <CropIcon crop="ナス" className="tv tv-4" />
        <Bird className="tv tv-bird" />
        <Mascot className="title-mascot" mood="joy" />
      </div>
      <div className="title-content">
        <div className="logo-board">
          <h1>
            <span className="logo-main">
              <span className="logo-accent">やさい</span>
              <span>カードゲーム</span>
            </span>
          </h1>
          <p className="logo-sub">季節をめぐる、ひとり用の農園カードゲーム</p>
          <svg viewBox="0 0 60 40" className="logo-sprout" aria-hidden="true">
            <path d="M30 38 Q29 26 30 18" stroke="#5c9c46" strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d="M30 22 C20 22 12 16 10 6 C20 5 32 10 30 22 Z" fill="url(#g-leaf)" />
            <path d="M30 22 C40 22 48 16 50 6 C40 5 32 10 30 22 Z" fill="url(#g-leaf)" />
          </svg>
        </div>
        <section className="title-counter" aria-label="タイトルメニュー">
          <div className="title-counter-label">
            <span><Icon name="seed" size={17} /> {savedField ? "育てている畑" : "畑の入り口"}</span>
            {best > 0 ? <small><Icon name="star" size={14} filled /> ベスト {best}点</small> : null}
          </div>
          <button type="button" className="big-button primary menu-control title-play" data-title-action="play" onClick={savedField ? onResume : onPlay}>
            <Icon name={savedField ? "seed" : "play"} size={24} filled={!savedField} />
            <span>
              <b>{savedField ? "つづきから" : "畑をはじめる"}</b>
              <small>{savedField
                ? `${LEVELS[savedField.level].name}・${savedField.year}年目 ${savedField.month}月（${seasonLabel[seasonOf(savedField.month)]}）・${savedField.score}点`
                : "初級・中級・上級からえらぶ"}</small>
            </span>
            <Icon name="next" size={20} />
          </button>
          {savedField ? <button type="button" className="btn btn-ghost menu-control title-new" onClick={onPlay}>新しい畑をはじめる <Icon name="next" size={15} /></button> : null}
          <nav className="title-tools" aria-label="畑の道具箱">
            {tools.map(({ icon, label, action }) => (
              <button key={label} type="button" className="menu-control title-tool" onClick={action}>
                <Icon name={icon} size={21} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </section>
      </div>
    </main>
  );
}
