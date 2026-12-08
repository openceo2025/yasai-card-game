import { CropIcon } from "../art/crops";
import { Icon } from "../art/Icon";
import { Bird, CardBack, Landscape, Mascot } from "../art/scenery";
import type { Profile } from "../lib/persistence";

export function TitleScreen({
  profile,
  onPlay,
  onCardBook,
  onGuide,
  onRanking,
  onSettings,
}: {
  profile: Profile;
  onPlay: () => void;
  onCardBook: () => void;
  onGuide: () => void;
  onRanking: () => void;
  onSettings: () => void;
}) {
  const best = Math.max(profile.best.easy, profile.best.normal, profile.best.hard);
  return (
    <div className="title-screen">
      <Landscape season="spring" className="title-scene" />
      <div className="title-veggies" aria-hidden="true">
        <CropIcon crop="カブ" className="tv tv-1" />
        <CropIcon crop="トマト" className="tv tv-2" mood="joy" />
        <CropIcon crop="ニンジン" className="tv tv-3" />
        <CropIcon crop="ナス" className="tv tv-4" />
        <Bird className="tv tv-bird" />
      </div>
      <div className="title-content">
        <div className="logo-board">
          <h1>
            <span className="logo-main">
              <span className="logo-accent">やさい</span>
              <span>カードゲーム</span>
            </span>
            <span className="logo-sub">季節をめぐる やさしい農園カードゲーム</span>
          </h1>
          <svg viewBox="0 0 60 40" className="logo-sprout" aria-hidden="true">
            <path d="M30 38 Q29 26 30 18" stroke="#5c9c46" strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d="M30 22 C20 22 12 16 10 6 C20 5 28 10 30 22 Z" fill="url(#g-leaf)" />
            <path d="M30 22 C40 22 48 16 50 6 C40 5 32 10 30 22 Z" fill="url(#g-leaf)" />
          </svg>
        </div>

        <div className="title-buttons">
          <button type="button" className="big-button primary" onClick={onPlay}>
            <Icon name="play" size={24} filled />
            <span>
              あそぶ
              <small>初級・中級・上級</small>
            </span>
          </button>
          <button type="button" className="big-button green" onClick={onCardBook}>
            <Icon name="cards" size={24} />
            <span>カード図鑑</span>
          </button>
          <button type="button" className="big-button cream" onClick={onGuide}>
            <Icon name="help" size={24} />
            <span>遊び方</span>
          </button>
        </div>

        <div className="title-footer">
          <button type="button" className="pill-button" onClick={onRanking}>
            <Icon name="trophy" size={17} /> ランキング
          </button>
          <span className="best-score">
            <Icon name="star" size={14} filled /> ベスト {best}点
          </span>
          <button type="button" className="pill-button" onClick={onSettings} aria-label="せってい">
            <Icon name="gear" size={16} />
          </button>
        </div>
      </div>
      <div className="title-deck" aria-hidden="true">
        <CardBack className="deck-card d1" />
        <CardBack className="deck-card d2" />
        <CardBack className="deck-card d3" />
      </div>
      <Mascot className="title-mascot" mood="joy" />
    </div>
  );
}
