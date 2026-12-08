import { LEVELS, type Quality } from "@engine/cards";
import type { HarvestRecord } from "@engine/engine";
import { CropIcon } from "../art/crops";
import { Icon, type IconName } from "../art/Icon";
import type { Profile } from "../lib/persistence";
import { whenLabel } from "../lib/view";
import { Sheet } from "./Sheet";

export function MenuSheet({
  onClose,
  items,
}: {
  onClose: () => void;
  items: { icon: IconName; label: string; sub?: string; onClick: () => void; tone?: "danger" }[];
}) {
  return (
    <Sheet title="メニュー" onClose={onClose} className="menu-sheet">
      <ul className="menu-list">
        {items.map((item) => (
          <li key={item.label}>
            <button type="button" className={`menu-item${item.tone === "danger" ? " danger" : ""}`} onClick={item.onClick}>
              <span className="menu-icon">
                <Icon name={item.icon} />
              </span>
              <span className="menu-text">
                <strong>{item.label}</strong>
                {item.sub ? <small>{item.sub}</small> : null}
              </span>
              <Icon name="next" size={16} className="menu-chevron" />
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

export function LogSheet({ log, onClose }: { log: string[]; onClose: () => void }) {
  return (
    <Sheet title="畑の日記" onClose={onClose}>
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

export function HarvestSheet({ harvests, years, onClose }: { harvests: HarvestRecord[]; years: number; onClose: () => void }) {
  const total = harvests.reduce((sum, item) => sum + item.points, 0);
  return (
    <Sheet title={`収穫箱　${total}点`} onClose={onClose}>
      <p className="sheet-lead">点数は野菜ごとにちがうよ（収穫カードの表を見てね）。くり返し収穫の野菜は、とれるたびに点が入る。</p>
      <HarvestCrates harvests={harvests} years={years} />
    </Sheet>
  );
}

export function SettingsSheet({ profile, onChange, onClose, onReset }: { profile: Profile; onChange: (settings: Profile["settings"]) => void; onClose: () => void; onReset: () => void }) {
  const toggle = (key: keyof Profile["settings"]) => onChange({ ...profile.settings, [key]: !profile.settings[key] });
  return (
    <Sheet title="せってい" onClose={onClose}>
      <div className="settings">
        <label className="switch-row">
          <span>
            <Icon name={profile.settings.sound ? "sound" : "mute"} /> 効果音
          </span>
          <input type="checkbox" role="switch" checked={profile.settings.sound} onChange={() => toggle("sound")} />
          <span className="switch" aria-hidden="true" />
        </label>
        <label className="switch-row">
          <span>
            <Icon name={profile.settings.music ? "sound" : "mute"} /> BGM
          </span>
          <input type="checkbox" role="switch" checked={profile.settings.music} onChange={() => toggle("music")} />
          <span className="switch" aria-hidden="true" />
        </label>
        <label className="switch-row">
          <span>
            <Icon name="vibrate" /> 振動（対応端末のみ）
          </span>
          <input type="checkbox" role="switch" checked={profile.settings.haptics} onChange={() => toggle("haptics")} />
          <span className="switch" aria-hidden="true" />
        </label>
        <div className="stats-row">
          <span>遊んだ回数</span>
          <b>{profile.plays}回</b>
        </div>
        {(["easy", "normal", "hard"] as const).map((level) => (
          <div className="stats-row" key={level}>
            <span>自己ベスト（{LEVELS[level].name}）</span>
            <b>{profile.best[level]}点</b>
          </div>
        ))}
        <button type="button" className="btn btn-ghost danger-text" onClick={onReset}>
          この端末の記録をリセット
        </button>
        <p className="fine-print">進行状況と記録は、この端末のブラウザにだけ保存されます。</p>
      </div>
    </Sheet>
  );
}
