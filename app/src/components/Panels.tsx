import { LEVELS, type Quality } from "@engine/cards";
import { scoreGame, type GameState, type HarvestRecord } from "@engine/engine";
import { CropIcon } from "../art/crops";
import { Icon, type IconName } from "../art/Icon";
import { seasonLabel, seasonOf } from "../art/scenery";
import type { Profile } from "../lib/persistence";
import { whenLabel } from "../lib/view";
import { Sheet } from "./Sheet";

export type MenuDestination = "guide" | "harvests" | "cardBook" | "ranking" | "log" | "settings";
type PauseCommand = MenuDestination | "restart" | "title";

const pauseGroups: { name: string; items: { id: PauseCommand; icon: IconName; label: string; sub?: string; danger?: boolean }[] }[] = [
  { name: "この畑", items: [
    { id: "harvests", icon: "basket", label: "収穫箱" },
    { id: "log", icon: "log", label: "畑の日記" },
  ] },
  { name: "道具箱", items: [
    { id: "cardBook", icon: "cards", label: "カード図鑑" },
    { id: "guide", icon: "help", label: "遊び方" },
    { id: "ranking", icon: "trophy", label: "きろく" },
    { id: "settings", icon: "gear", label: "せってい" },
  ] },
  { name: "畑を離れる", items: [
    { id: "title", icon: "home", label: "畑を残してタイトルへ", sub: "つづきから遊べます" },
    { id: "restart", icon: "restart", label: "最初からやり直す", sub: "いまの畑を手放す", danger: true },
  ] },
];

export function MenuSheet({
  game, onClose, onNavigate, onPark, onRestart, focusItem,
}: {
  game: GameState;
  onClose: () => void;
  onNavigate: (item: MenuDestination) => void;
  onPark: () => void;
  onRestart: () => void;
  focusItem?: MenuDestination;
}) {
  const season = seasonOf(game.month);
  return (
    <Sheet
      title="畑のメニュー"
      onClose={onClose}
      className="menu-sheet"
      menuSurface
      focusFirst={focusItem ? `[data-pause-item="${focusItem}"]` : ".pause-resume"}
      restoreFocus=".menu-button, [data-title-action=play]"
      footer={<button type="button" className="btn btn-primary btn-wide menu-control pause-resume" onClick={onClose}>
        <Icon name="play" size={19} filled /> 畑にもどる
      </button>}
    >
      <div className={`pause-ticket season-${season}`}>
        <span className="pause-date"><small>{seasonLabel[season]}</small><b>{game.month}<em>月</em></b></span>
        <div className="pause-ticket-caption">
          <strong>{LEVELS[game.level].name}の畑</strong>
          <span>{game.year}年目 ／ {game.harvests.length}回収穫</span>
        </div>
        <strong className="pause-score">{scoreGame(game)}<small>点</small></strong>
      </div>
      {pauseGroups.map(({ name, items }) => (
        <section className="pause-section" key={name} aria-label={name}>
          <h3>{name}</h3>
          <ul className={`menu-list${items.some((item) => item.sub) ? " menu-wide-list" : ""}`}>
            {items.map(({ id, icon, label, sub, danger }) => (
              <li key={id}>
                <button type="button" className={`menu-item menu-control${danger ? " danger" : ""}`} data-pause-item={id}
                  onClick={() => id === "title" ? onPark() : id === "restart" ? onRestart() : onNavigate(id)}>
                  <span className="menu-icon"><Icon name={icon} size={19} /></span>
                  <span className="menu-text"><strong>{label}</strong>{sub ? <small>{sub}</small> : null}</span>
                  {sub ? <Icon name="next" size={16} className="menu-chevron" /> : null}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}

export function LogSheet({ log, onClose, backLabel }: { log: string[]; onClose: () => void; backLabel?: string }) {
  return (
    <Sheet title="畑の日記" onClose={onClose} menuSurface backLabel={backLabel}>
      <ol className="log-list">
        {log.map((entry, index) => (
          <li key={`${index}-${entry}`}>{entry}</li>
        ))}
      </ol>
    </Sheet>
  );
}

const qualities: Quality[] = ["秀", "優", "良"];
const qualityClass: Record<Quality, string> = { 秀: "best", 優: "great", 良: "good" };

export function HarvestCrates({ harvests, compact = false, years = 1 }: { harvests: HarvestRecord[]; compact?: boolean; years?: number }) {
  return (
    <div className={`crates${compact ? " compact" : ""}`}>
      {qualities.map((quality) => {
        const items = harvests.filter((harvest) => harvest.quality === quality);
        const points = items.reduce((sum, item) => sum + item.points, 0);
        return (
          <section key={quality} className={`crate q-${qualityClass[quality]}`}>
            <header>
              <span className="crate-flag">{quality}</span>
              <span className="crate-points">{points}点</span>
            </header>
            <div className="crate-box">
              {items.length ? (
                items.map((item, index) => (
                  <span
                    key={`${item.crop}-${index}`}
                    className="crate-item"
                    title={`${whenLabel(item.month, item.year, years)} ${item.crop}${item.pick > 1 ? `（${item.pick}回目）` : ""} ${item.points}点`}
                  >
                    <CropIcon crop={item.crop} mood="joy" />
                    <small>
                      {years > 1 && item.year ? `${item.year}年` : ""}
                      {item.month}月・{item.points}点
                    </small>
                  </span>
                ))
              ) : (
                <span className="crate-empty">まだ空っぽ</span>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function HarvestSheet({ harvests, years, onClose, backLabel }: { harvests: HarvestRecord[]; years: number; onClose: () => void; backLabel?: string }) {
  const total = harvests.reduce((sum, item) => sum + item.points, 0);
  return (
    <Sheet title={`収穫箱　${total}点`} onClose={onClose} menuSurface backLabel={backLabel}>
      <p className="sheet-lead">点数は野菜ごとにちがうよ（収穫カードの表を見てね）。くり返し収穫の野菜は、とれるたびに点が入る。</p>
      <HarvestCrates harvests={harvests} years={years} />
    </Sheet>
  );
}

const settingsOptions = [
  { key: "menuSound", title: "メニュー音", note: "ボタンを押したときの小さな音", icon: "sound" },
  { key: "sound", title: "畑の効果音", note: "カード・サイコロ・収穫の音", icon: "deck" },
  { key: "music", title: "BGM", note: "畑のテーマ曲", icon: "sound" },
  { key: "haptics", title: "振動", note: "対応端末の収穫などで振動", icon: "vibrate" },
] as const satisfies readonly { key: keyof Profile["settings"]; title: string; note: string; icon: IconName }[];

export function SettingsSheet({ profile, onChange, onClose, onReset, backLabel }: {
  profile: Profile; onChange: (settings: Profile["settings"]) => void; onClose: () => void; onReset: () => void; backLabel?: string;
}) {
  return (
    <Sheet title="せってい" onClose={onClose} className="settings-sheet" menuSurface backLabel={backLabel}>
      <section className="settings" aria-label="音と振動">
        {settingsOptions.map(({ key, title, note, icon }) => (
          <label className="switch-row" key={key}>
            <span className="switch-caption">
              <Icon name={key === "menuSound" && !profile.settings[key] ? "mute" : icon} size={20} />
              <span><strong>{title}</strong><small>{note}</small></span>
            </span>
            <input type="checkbox" aria-label={title} role="switch" checked={profile.settings[key]}
              onChange={() => onChange({ ...profile.settings, [key]: !profile.settings[key] })} />
            <span className="switch" aria-hidden="true" />
            <span className="switch-state" aria-hidden="true">{profile.settings[key] ? "オン" : "オフ"}</span>
          </label>
        ))}
      </section>
      <details className="settings-records">
        <summary className="menu-control"><Icon name="trophy" size={18} /> この端末の記録 <Icon name="next" size={16} /></summary>
        <div className="settings-record-body">
          <div className="stats-row"><span>遊んだ回数</span><b>{profile.plays}回</b></div>
          {(["easy", "normal", "hard"] as const).map((level) => (
            <div className="stats-row" key={level}><span>自己ベスト（{LEVELS[level].name}）</span><b>{profile.best[level]}点</b></div>
          ))}
          <button type="button" className="btn btn-ghost menu-control danger-text" onClick={onReset}>この端末の記録をリセット</button>
          <p className="fine-print">リセットしても、いま遊んでいる畑は残ります。</p>
        </div>
      </details>
    </Sheet>
  );
}
