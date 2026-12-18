import { LEVELS, type Level } from "@engine/cards";
import { evaluateScore } from "@engine/engine";
import { useEffect, useState } from "react";
import { Icon } from "../art/Icon";
import type { LevelRecord, Profile, ScoreEntry } from "../lib/persistence";
import { connectRanking, type BoardRow, type RankingService } from "../lib/ranking";
import { Sheet } from "./Sheet";

const levelOrder: Level[] = ["easy", "normal", "hard"];

function shortDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : `${date.getMonth() + 1}/${date.getDate()}`;
}

function Medal({ rank }: { rank: number }) {
  return <span className={`medal m-${rank <= 3 ? rank : "n"}`}>{rank}</span>;
}

export function useRankingService(): RankingService | null | undefined {
  const [service, setService] = useState<RankingService | null>();
  useEffect(() => {
    let alive = true;
    void connectRanking().then((result) => alive && setService(result));
    return () => {
      alive = false;
    };
  }, []);
  return service;
}

export function RankingSheet({ profile, initialLevel, onClose, backLabel }: { profile: Profile; initialLevel: Level; onClose: () => void; backLabel?: string }) {
  const service = useRankingService();
  const [level, setLevel] = useState<Level>(initialLevel);
  const [mode, setMode] = useState<"all" | "mine">(service === null ? "mine" : "all");
  const [rows, setRows] = useState<BoardRow[]>();
  const [boardError, setBoardError] = useState(false);
  const [remoteRecords, setRemoteRecords] = useState<LevelRecord<ScoreEntry[]>>();

  useEffect(() => {
    if (service === null) setMode("mine");
  }, [service]);

  useEffect(() => {
    if (!service || mode !== "all") return;
    setRows(undefined);
    setBoardError(false);
    return service.subscribe(level, setRows, () => setBoardError(true));
  }, [service, level, mode]);

  useEffect(() => {
    if (!service) return;
    let alive = true;
    service
      .loadRecords()
      .then((records) => alive && setRemoteRecords(records))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [service]);

  const mine = remoteRecords?.[level]?.length ? remoteRecords[level] : profile.history[level];

  return (
    <Sheet title={service === null ? "じぶんの記録" : "ランキング"} onClose={onClose} className="ranking-sheet" menuSurface backLabel={backLabel}>
      <p className="fine-print board-note">ルールが新しくなった（v2）ので、ランキングと記録は v2 からはじまります。</p>
      <div className="tabs" role="tablist" aria-label="難易度">
        {levelOrder.map((item) => (
          <button key={item} type="button" role="tab" aria-selected={level === item} className={level === item ? `on lv-tab-${item}` : ""} onClick={() => setLevel(item)}>
            {LEVELS[item].name}
          </button>
        ))}
      </div>
      <div className="segmented" role="tablist" aria-label="表示">
        <button type="button" role="tab" aria-selected={mode === "all"} className={mode === "all" ? "on" : ""} onClick={() => setMode("all")}>
          <Icon name="star" size={15} /> みんなのハイスコア
        </button>
        <button type="button" role="tab" aria-selected={mode === "mine"} className={mode === "mine" ? "on" : ""} onClick={() => setMode("mine")}>
          <Icon name="seed" size={15} /> じぶんの記録
        </button>
      </div>

      {mode === "all" ? (
        service === undefined ? (
          <p className="board-empty">ランキングにつないでいます…</p>
        ) : service === null ? (
          <div className="board-empty">
            <p>みんなのランキングは、Claudeで公開したゲームページ（アーティファクト）で遊ぶと見られます。</p>
            <p>この端末の記録は「じぶんの記録」で見られるよ。</p>
          </div>
        ) : boardError ? (
          <p className="board-empty">ランキングを読みこめませんでした。しばらくしてから開き直してね。</p>
        ) : !rows ? (
          <p className="board-empty">読みこみ中…</p>
        ) : rows.length === 0 ? (
          <p className="board-empty">まだだれも記録していないよ。一番乗りをめざそう！</p>
        ) : (
          <ol className="board">
            {rows.map((row, index) => (
              <li key={row.id} className={row.isMe ? "me" : ""}>
                <Medal rank={index + 1} />
                <span className="board-name">
                  <strong className="arcade-name">{row.name}</strong>
                  {row.isMe ? <em>あなた</em> : null}
                  <small>{evaluateScore(row.score, level)}</small>
                </span>
                <span className="board-score">
                  <b>{row.score}</b>点<small>{shortDate(row.at)}</small>
                </span>
              </li>
            ))}
          </ol>
        )
      ) : mine.length === 0 ? (
        <p className="board-empty">{LEVELS[level].name}の記録はまだないよ。遊ぶとここにベスト10が残ります。</p>
      ) : (
        <ol className="board">
          {mine.map((entry, index) => (
            <li key={`${entry.at}-${index}`}>
              <Medal rank={index + 1} />
              <span className="board-name">
                <strong className="arcade-name">{entry.name ?? "---"}</strong>
                <small>
                  {evaluateScore(entry.score, level)}・{shortDate(entry.at)}
                </small>
              </span>
              <span className="board-score">
                <b>{entry.score}</b>点
              </span>
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  );
}

export function LevelSheet({ profile, onPick, onClose }: { profile: Profile; onPick: (level: Level) => void; onClose: () => void }) {
  const info: Record<Level, { lead: string; points: string[] }> = {
    easy: { lead: "はじめての人に・1年", points: ["野菜は6種類", "収穫はかならず成功（最低でも良）", "収穫カードを1か月に2枚取れる"] },
    normal: { lead: "慣れてきたら・2年", points: ["全18種類。冬越し野菜も登場", "サイコロ次第で収穫失敗も", "収穫カードは1か月に1枚"] },
    hard: { lead: "本気の農家に・3年", points: ["全18種類の野菜", "アブラムシ・長雨・台風などのできごと", "虫よけ資材とてんとう虫で畑を守ろう"] },
  };
  return (
    <Sheet title="畑のむずかしさ" onClose={onClose} className="level-sheet" menuSurface focusFirst={`.level-card.lv-${profile.lastLevel}`}>
      <p className="sheet-lead level-intro">えらんだ難易度で、新しい畑をはじめます。</p>
      <div className="level-list">
        {levelOrder.map((level) => (
          <button key={level} type="button" className={`level-card menu-control lv-${level}`} onClick={() => onPick(level)}>
            <span className="level-badge">{LEVELS[level].name}</span>
            <span className="level-text">
              <strong>{info[level].lead}</strong>
              <ul>
                {info[level].points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </span>
            <span className="level-best">
              <small>ベスト</small>
              <b>{profile.best[level]}</b>
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
