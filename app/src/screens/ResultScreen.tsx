import { scoreGame, type GameState } from "@engine/engine";
import { ranksFor } from "@engine/engine";
import { LEVELS } from "@engine/cards";
import { useEffect, useState } from "react";
import { NameEntry } from "../components/NameEntry";
import { useRankingService } from "../components/Ranking";
import { CropIcon } from "../art/crops";
import { Icon } from "../art/Icon";
import { Landscape, Mascot, seasonLabel, seasonOf, type Season } from "../art/scenery";
import { Sparkle } from "../art/parts";
import { HarvestCrates } from "../components/Panels";
import { feedback } from "../lib/feedback";
import { rankProgress } from "../lib/view";

const rankComment = [
  "畑に芽が出たところ。次はもっと収穫をめざそう！",
  "季節を読んで育てられるようになったね。",
  "野菜たちがよろこぶ、すばらしい畑でした！",
  "伝説の農家！畑じゅうが笑顔でいっぱい。",
];

export function ResultScreen({
  game,
  newBest,
  bestScore,
  onRetry,
  onRanking,
  onTitle,
  registration,
  previousName,
  onRegister,
  onSkipRegister,
}: {
  game: GameState;
  newBest: boolean;
  bestScore: number;
  onRetry: () => void;
  onRanking: () => void;
  onTitle: () => void;
  /** undefined: not yet decided; a string: the name registered; null: the player chose not to register. */
  registration: string | null | undefined;
  previousName: string;
  onRegister: (name: string) => void;
  onSkipRegister: () => void;
}) {
  const score = scoreGame(game);
  const rank = rankProgress(score, game.level);
  const kinds = new Set(game.harvests.map((harvest) => harvest.crop));
  const pointsByCrop = new Map<string, number>();
  game.harvests.forEach((harvest) => pointsByCrop.set(harvest.crop, (pointsByCrop.get(harvest.crop) ?? 0) + harvest.points));
  const favorite = [...pointsByCrop.entries()].sort((a, b) => b[1] - a[1])[0];
  const qualityCount = (quality: string) => game.harvests.filter((harvest) => harvest.quality === quality).length;
  const seasonCounts = new Map<Season, number>();
  game.harvests.forEach((harvest) => seasonCounts.set(seasonOf(harvest.month), (seasonCounts.get(seasonOf(harvest.month)) ?? 0) + 1));
  const bestSeason = [...seasonCounts.entries()].sort((a, b) => b[1] - a[1])[0];

  useEffect(() => {
    feedback.fanfare();
  }, []);

  // Where this player's best stands on the shared board for this level (Artifact only).
  const service = useRankingService();
  const [place, setPlace] = useState<{ rank: number; total: number }>();
  useEffect(() => {
    if (!service) return;
    return service.subscribe(
      game.level,
      (rows) => {
        const index = rows.findIndex((row) => row.isMe);
        setPlace(index >= 0 ? { rank: index + 1, total: rows.length } : undefined);
      },
      () => undefined,
    );
  }, [service, game.level, registration]);

  return (
    <div className="result-screen">
      <Landscape season="autumn" className="result-scene" />
      <div className="result-scroll">
        <div className="wood-title big">
          <strong>{game.years > 1 ? `${game.years}年目の12月終了` : "12月終了"}</strong>
          <span>{game.years}年間の畑づくり、おつかれさま！</span>
        </div>

        <section className={`score-card paper tier-${rank.tier}`}>
          <svg viewBox="0 0 100 60" className="score-sparkles" aria-hidden="true">
            <Sparkle x={10} y={14} s={0.9} />
            <Sparkle x={90} y={12} s={0.7} />
            <Sparkle x={84} y={48} s={0.8} />
            <Sparkle x={16} y={50} s={0.6} />
          </svg>
          <p className="score-label">{LEVELS[game.level].name}・最終スコア</p>
          <p className="score-value">
            <b>{score}</b>点
          </p>
          {newBest ? <p className="new-best">自己ベスト更新！</p> : <p className="best-line">自己ベスト {bestScore}点</p>}
          <div className="rank-badge">
            <Icon name="star" size={18} filled />
            <strong>{rank.name}</strong>
            <Icon name="star" size={18} filled />
          </div>
          <p className="rank-comment">{rankComment[rank.tier]}</p>
          <button type="button" className="ranking-link" onClick={onRanking}>
            <Icon name="trophy" size={18} />
            {place ? (
              <span>
                みんなのランキング <b>{place.rank}位</b> / {place.total}人
              </span>
            ) : (
              <span>ランキングを見る</span>
            )}
            <Icon name="next" size={16} />
          </button>
          <ol className="rank-ladder" aria-label="称号">
            {ranksFor(game.level).map((item, index) => (
              <li key={item.name} className={index <= rank.tier ? "reached" : ""}>
                <span>{item.min}</span>
                <small>{item.name}</small>
              </li>
            ))}
          </ol>
        </section>

        {registration === undefined ? (
          <NameEntry previous={previousName} onSubmit={onRegister} onSkip={onSkipRegister} />
        ) : registration ? (
          <p className="registered">
            <span className="arcade-name">{registration}</span> でランキングに登録しました
          </p>
        ) : null}

        <section className="paper result-section">
          <h2>収穫したやさいたち</h2>
          <HarvestCrates harvests={game.harvests} years={game.years} />
        </section>

        <section className="paper result-section summary">
          <h2>{game.years > 1 ? `${game.years}年間のまとめ` : "1年のまとめ"}</h2>
          <dl>
            <div>
              <dt>収穫した回数</dt>
              <dd>{game.harvests.length}回</dd>
            </div>
            <div>
              <dt>品質</dt>
              <dd>
                秀 {qualityCount("秀")}・優 {qualityCount("優")}・良 {qualityCount("良")}
              </dd>
            </div>
            <div>
              <dt>収穫した野菜の種類</dt>
              <dd>{kinds.size}種類</dd>
            </div>
            <div>
              <dt>いちばん点をくれた野菜</dt>
              <dd>
                {favorite ? (
                  <>
                    <CropIcon crop={favorite[0]} className="inline-crop" mood="joy" />
                    {favorite[0]}（{favorite[1]}点）
                  </>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt>枯れてしまった野菜</dt>
              <dd>{game.withered.length ? `${game.withered.length}回` : "なし"}</dd>
            </div>
            <div>
              <dt>収穫が多かった季節</dt>
              <dd>{bestSeason ? `${seasonLabel[bestSeason[0]]}（${bestSeason[1]}回）` : "—"}</dd>
            </div>
          </dl>
          <div className="result-mascot">
            <Mascot mood="joy" />
            <p>また来年も、この畑で会おうね！</p>
          </div>
        </section>
      </div>
      <div className="result-actions">
        <button type="button" className="big-button primary" onClick={onRetry}>
          <Icon name="restart" size={22} />
          <span>もう一度あそぶ</span>
        </button>
        <button type="button" className="big-button green" onClick={onTitle}>
          <Icon name="home" size={22} />
          <span>タイトルへ</span>
        </button>
      </div>
    </div>
  );
}
