import type { Level } from "@engine/cards";
import { scoreGame } from "@engine/engine";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { ArtDefs } from "./art/defs";
import { Landscape } from "./art/scenery";
import { CardBookSheet } from "./components/CardBook";
import { GuideOverlay } from "./components/GuideOverlay";
import { HarvestOverlay } from "./components/HarvestOverlay";
import { MonthOverlay } from "./components/MonthOverlay";
import { HarvestSheet, LogSheet, MenuSheet, SettingsSheet } from "./components/Panels";
import { LevelSheet, RankingSheet } from "./components/Ranking";
import { ConfirmDialog } from "./components/Sheet";
import { DiscardSheet } from "./components/DiscardSheet";
import { TraySheet } from "./components/TraySheet";
import { WitherOverlay } from "./components/WitherOverlay";
import { configureFeedback, feedback } from "./lib/feedback";
import { music } from "./lib/music";
import { clearGame, loadGame, loadProfile, nameRecord, persistGame, recordFinishedGame, recordHarvest, resetRecords, saveProfile, type Profile } from "./lib/persistence";
import { connectRanking } from "./lib/ranking";
import { appReducer, initialAppState, type AppState } from "./lib/store";
import { GameScreen } from "./screens/GameScreen";
import { ResultScreen } from "./screens/ResultScreen";
import { TitleScreen } from "./screens/TitleScreen";

type Panel = "menu" | "log" | "harvests" | "tray" | "cardBook" | "settings" | "ranking" | "level" | undefined;
type Confirm = "toTitle" | "restart" | "reset" | undefined;

function randomSeed(): number {
  return globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
}

/** A game interrupted by a reload (the browser closing the tab, etc.) quietly carries on. */
function initialState(): AppState {
  const saved = loadGame();
  return saved ? appReducer(initialAppState, { type: "resume", game: saved.state, log: saved.log }) : initialAppState;
}

export default function App() {
  const [state, dispatch] = useReducer(appReducer, undefined, initialState);
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const [panel, setPanel] = useState<Panel>();
  const [confirm, setConfirm] = useState<Confirm>();
  const [guide, setGuide] = useState<{ firstTime: boolean }>();
  const [newBest, setNewBest] = useState(false);
  const recordedHarvests = useRef(state.game?.harvests.length ?? 0);
  const [skippedGames, setSkippedGames] = useState<string[]>([]);

  const updateProfile = useCallback((update: (current: Profile) => Profile) => {
    setProfile((current) => {
      const next = update(current);
      saveProfile(next);
      return next;
    });
  }, []);

  useEffect(() => configureFeedback(profile.settings), [profile.settings]);

  // Music may only begin after a tap; every tap (re)starts it if it is switched on and not playing.
  useEffect(() => {
    music.setEnabled(profile.settings.music);
    if (!profile.settings.music) return;
    const begin = () => music.start();
    window.addEventListener("pointerdown", begin);
    window.addEventListener("keydown", begin);
    return () => {
      window.removeEventListener("pointerdown", begin);
      window.removeEventListener("keydown", begin);
    };
  }, [profile.settings.music]);

  // Autosave the running game; a finished game is cleared.
  useEffect(() => {
    const game = state.game;
    if (!game) return;
    if (game.gameOver || state.screen === "title") clearGame();
    else persistGame(game, state.log);
  }, [state.game, state.log, state.screen]);

  // Fill the card book's harvest marks as harvests happen.
  useEffect(() => {
    const harvests = state.game?.harvests ?? [];
    if (harvests.length < recordedHarvests.current) recordedHarvests.current = 0;
    const fresh = harvests.slice(recordedHarvests.current);
    recordedHarvests.current = harvests.length;
    if (fresh.length) updateProfile((current) => fresh.reduce((acc, harvest) => recordHarvest(acc, harvest.crop, harvest.quality), current));
  }, [state.game?.harvests, updateProfile]);

  // Record the finished game locally and on the shared leaderboard (once per game).
  useEffect(() => {
    const game = state.game;
    if (!game?.gameOver) return;
    const score = scoreGame(game);
    updateProfile((current) => {
      const result = recordFinishedGame(current, game.gameId, game.level, score);
      if (result.newBest) setNewBest(true);
      return result.profile;
    });
  }, [state.game, updateProfile]);

  const finished = state.game?.gameOver ? state.game : undefined;
  const finishedEntry = finished ? profile.history[finished.level].find((entry) => entry.id === finished.gameId) : undefined;
  const registration = !finished ? undefined : finishedEntry?.name ?? (skippedGames.includes(finished.gameId) ? null : undefined);

  const register = (name: string) => {
    if (!finished) return;
    const score = scoreGame(finished);
    updateProfile((current) => nameRecord(current, finished.level, finished.gameId, name));
    void connectRanking().then((service) => service?.submit(finished.level, score, name).catch(() => undefined));
  };

  const startGame = (level: Level) => {
    feedback.select();
    setNewBest(false);
    recordedHarvests.current = 0;
    clearGame();
    dispatch({ type: "newGame", seed: randomSeed(), level });
    setPanel(undefined);
    updateProfile((current) => ({ ...current, lastLevel: level }));
    if (!profile.guideSeen) setGuide({ firstTime: true });
  };

  const closeGuide = () => {
    setGuide(undefined);
    if (!profile.guideSeen) updateProfile((current) => ({ ...current, guideSeen: true }));
  };

  const overlay = state.overlays[0];
  const dismiss = () => dispatch({ type: "dismissOverlay" });
  const rankingLevel = state.game?.level ?? profile.lastLevel;

  return (
    <div className="app-shell">
      <ArtDefs />
      <div className="shell-scene" aria-hidden="true">
        <Landscape season="spring" detailed={false} />
      </div>
      <div className="app-frame">
        {state.screen === "title" || !state.game ? (
          <TitleScreen
            profile={profile}
            onPlay={() => {
              feedback.tap();
              setPanel("level");
            }}
            onCardBook={() => setPanel("cardBook")}
            onGuide={() => setGuide({ firstTime: false })}
            onRanking={() => setPanel("ranking")}
            onSettings={() => setPanel("settings")}
          />
        ) : state.screen === "result" ? (
          <ResultScreen
            game={state.game}
            newBest={newBest}
            bestScore={profile.best[state.game.level]}
            onRetry={() => startGame(state.game!.level)}
            onRanking={() => setPanel("ranking")}
            onTitle={() => dispatch({ type: "toTitle" })}
            registration={registration}
            previousName={profile.lastName}
            onRegister={register}
            onSkipRegister={() => finished && setSkippedGames((current) => [...current, finished.gameId])}
          />
        ) : (
          <GameScreen
            game={state.game}
            selectedCardId={state.selectedCardId}
            flash={state.flash}
            notice={state.notice}
            onSelect={(cardId) => dispatch({ type: "select", cardId })}
            onPlay={(move) => dispatch({ type: "play", move })}
            onEndMonth={() => dispatch({ type: "endMonth" })}
            onOpenMenu={() => {
              feedback.tap();
              setPanel("menu");
            }}
            onOpenHarvests={() => setPanel("harvests")}
            onOpenTray={() => setPanel("tray")}
          />
        )}

        {overlay?.kind === "harvest" ? <HarvestOverlay key={overlay.id} data={overlay} onDone={dismiss} /> : null}
        {overlay?.kind === "wither" ? <WitherOverlay key={overlay.id} data={overlay} onDone={dismiss} /> : null}
        {overlay?.kind === "month" ? <MonthOverlay key={overlay.id} data={overlay} onDone={dismiss} /> : null}
        {guide ? <GuideOverlay firstTime={guide.firstTime} onClose={closeGuide} /> : null}

        {panel === "menu" && state.game ? (
          <MenuSheet
            onClose={() => setPanel(undefined)}
            items={[
              { icon: "help", label: "遊び方", sub: "ルールをおさらい", onClick: () => (setPanel(undefined), setGuide({ firstTime: false })) },
              { icon: "basket", label: "収穫箱", sub: `${state.game.harvests.length}回収穫・${scoreGame(state.game)}点`, onClick: () => setPanel("harvests") },
              { icon: "cards", label: "カード図鑑", sub: "すべてのカードの育て方と効果", onClick: () => setPanel("cardBook") },
              { icon: "trophy", label: "ランキング", sub: "みんなのハイスコアとじぶんの記録", onClick: () => setPanel("ranking") },
              { icon: "log", label: "畑の日記", sub: "これまでのできごと", onClick: () => setPanel("log") },
              { icon: "gear", label: "せってい", sub: "BGM・効果音・振動", onClick: () => setPanel("settings") },
              { icon: "restart", label: "最初からやり直す", sub: "同じむずかしさで新しい畑", onClick: () => setConfirm("restart") },
              { icon: "home", label: "タイトルへ", sub: "この畑はおしまいになります", tone: "danger", onClick: () => setConfirm("toTitle") },
            ]}
          />
        ) : null}
        {panel === "tray" && state.game && state.screen === "game" ? (
          <TraySheet game={state.game} onTake={(plotIndex) => dispatch({ type: "play", move: { kind: "take", plotIndex } })} onClose={() => setPanel(undefined)} />
        ) : null}
        {state.discardPrompt && state.game && state.screen === "game" ? (
          <DiscardSheet
            game={state.game}
            need={state.discardPrompt.need}
            onConfirm={(cardIds) => dispatch({ type: "discardAndEnd", cardIds })}
            onClose={() => dispatch({ type: "closeDiscard" })}
          />
        ) : null}
        {panel === "log" ? <LogSheet log={state.log} onClose={() => setPanel(undefined)} /> : null}
        {panel === "harvests" && state.game ? <HarvestSheet harvests={state.game.harvests} years={state.game.years} onClose={() => setPanel(undefined)} /> : null}
        {panel === "cardBook" ? <CardBookSheet profile={profile} month={state.screen === "game" ? state.game?.month : undefined} onClose={() => setPanel(undefined)} /> : null}
        {panel === "ranking" ? <RankingSheet profile={profile} initialLevel={rankingLevel} onClose={() => setPanel(undefined)} /> : null}
        {panel === "level" ? <LevelSheet profile={profile} onPick={startGame} onClose={() => setPanel(undefined)} /> : null}
        {panel === "settings" ? (
          <SettingsSheet
            profile={profile}
            onClose={() => setPanel(undefined)}
            onChange={(settings) => {
              if (settings.music && !profile.settings.music) {
                music.setEnabled(true);
                music.start();
              }
              updateProfile((current) => ({ ...current, settings }));
            }}
            onReset={() => setConfirm("reset")}
          />
        ) : null}

        {confirm === "restart" && state.game ? (
          <ConfirmDialog
            title="最初からやり直す？"
            body={<p>いまの畑（{state.game.month}月）はおしまいにして、同じむずかしさで新しい畑をはじめます。</p>}
            confirmLabel="やり直す"
            tone="danger"
            onCancel={() => setConfirm(undefined)}
            onConfirm={() => {
              setConfirm(undefined);
              startGame(state.game!.level);
            }}
          />
        ) : null}
        {confirm === "toTitle" && state.game ? (
          <ConfirmDialog
            title="タイトルへもどる？"
            body={<p>いまの畑（{state.game.month}月）はおしまいになり、続きからは遊べません。</p>}
            confirmLabel="もどる"
            tone="danger"
            onCancel={() => setConfirm(undefined)}
            onConfirm={() => {
              setConfirm(undefined);
              setPanel(undefined);
              clearGame();
              dispatch({ type: "toTitle" });
            }}
          />
        ) : null}
        {confirm === "reset" ? (
          <ConfirmDialog
            title="記録をリセットする？"
            body={<p>この端末の自己ベスト・記録・カード図鑑の収穫マークを消します。みんなのランキングは消えません。</p>}
            confirmLabel="リセット"
            tone="danger"
            onCancel={() => setConfirm(undefined)}
            onConfirm={() => {
              setConfirm(undefined);
              updateProfile(resetRecords);
            }}
          />
        ) : null}
      </div>
    </div>
  );
}
