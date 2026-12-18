import type { Level } from "@engine/cards";
import { scoreGame } from "@engine/engine";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { ArtDefs } from "./art/defs";
import { Landscape } from "./art/scenery";
import { CardBookSheet } from "./components/CardBook";
import { GuideOverlay } from "./components/GuideOverlay";
import { HarvestOverlay } from "./components/HarvestOverlay";
import { MonthOverlay } from "./components/MonthOverlay";
import { HarvestSheet, LogSheet, MenuSheet, SettingsSheet, type MenuDestination } from "./components/Panels";
import { LevelSheet, RankingSheet } from "./components/Ranking";
import { ConfirmDialog } from "./components/Sheet";
import { DiscardSheet } from "./components/DiscardSheet";
import { TraySheet } from "./components/TraySheet";
import { WitherOverlay } from "./components/WitherOverlay";
import { configureFeedback, feedback } from "./lib/feedback";
import { useMenuPress } from "./lib/menuPress";
import { music } from "./lib/music";
import { clearGame, isParkedGame, loadGame, loadProfile, nameRecord, persistGame, recordFinishedGame, recordHarvest, resetRecords, saveProfile, type Profile } from "./lib/persistence";
import { connectRanking } from "./lib/ranking";
import { appReducer, initialAppState, type AppState } from "./lib/store";
import { GameScreen } from "./screens/GameScreen";
import { ResultScreen } from "./screens/ResultScreen";
import { TitleScreen } from "./screens/TitleScreen";

type Panel = MenuDestination | "menu" | "welcome" | "tray" | "level";
type Navigation = { name: Panel; fromMenu?: MenuDestination; focusItem?: MenuDestination };
type Confirm = "restart" | "reset" | { newLevel: Level } | undefined;
const backToPause = "畑のメニューにもどる";

function randomSeed(): number {
  return globalThis.crypto.getRandomValues(new Uint32Array(1))[0];
}

/** A game interrupted by a reload (the browser closing the tab, etc.) quietly carries on. */
function initialState(): AppState {
  const saved = loadGame();
  if (!saved) return initialAppState;
  const resumed = appReducer(initialAppState, { type: "resume", game: saved.state, log: saved.log });
  return isParkedGame(saved.state.gameId) ? appReducer(resumed, { type: "toTitle" }) : resumed;
}

export default function App() {
  const frame = useRef<HTMLDivElement>(null);
  useMenuPress(frame);
  const [state, dispatch] = useReducer(appReducer, undefined, initialState);
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const [nav, setNav] = useState<Navigation>();
  const panel = nav?.name;
  const [confirm, setConfirm] = useState<Confirm>();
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

  // The field can be parked at the title. Finishing is the only path that clears the save.
  useEffect(() => {
    const game = state.game;
    if (!game) return;
    if (game.gameOver) clearGame();
    else persistGame(game, state.log, state.screen === "title");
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

  const openPanel = (name: Panel, fromMenu?: MenuDestination) => {
    feedback.menu();
    setNav({ name, fromMenu });
  };
  const closePanel = () => {
    feedback.menu("back");
    setNav(nav?.fromMenu ? { name: "menu", focusItem: nav.fromMenu } : undefined);
  };
  const savedField = state.screen === "title" && state.game && !state.game.gameOver ? state.game : undefined;
  const resume = () => {
    if (!savedField) return;
    feedback.menu();
    dispatch({ type: "resume", game: savedField, log: state.log });
  };
  const park = () => {
    feedback.menu("back");
    setNav(undefined);
    dispatch({ type: "toTitle" });
  };
  const startGame = (level: Level) => {
    feedback.menu();
    setNewBest(false);
    recordedHarvests.current = 0;
    dispatch({ type: "newGame", seed: randomSeed(), level });
    setNav(profile.guideSeen ? undefined : { name: "welcome" });
    updateProfile((current) => ({ ...current, lastLevel: level }));
  };
  const pickLevel = (level: Level) => {
    if (!savedField) startGame(level);
    else {
      feedback.menu();
      setConfirm({ newLevel: level });
    }
  };
  const closeGuide = () => {
    closePanel();
    if (!profile.guideSeen) updateProfile((current) => ({ ...current, guideSeen: true }));
  };
  const navigateBack = nav?.fromMenu ? backToPause : undefined;
  const changeSettings = (settings: Profile["settings"]) => {
    configureFeedback(settings);
    if (settings.menuSound && !profile.settings.menuSound) feedback.menu();
    if (settings.music && !profile.settings.music) {
      music.setEnabled(true);
      music.start();
    }
    if (!settings.music && profile.settings.music) music.setEnabled(false);
    updateProfile((current) => ({ ...current, settings }));
  };
  const cancelConfirm = () => {
    feedback.menu("back");
    setConfirm(undefined);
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
      <div className="app-frame" ref={frame}>
        {state.screen === "title" || !state.game ? (
          <TitleScreen
            profile={profile}
            savedField={savedField ? { level: savedField.level, year: savedField.year, month: savedField.month, score: scoreGame(savedField) } : undefined}
            onPlay={() => openPanel("level")}
            onResume={resume}
            onCardBook={() => openPanel("cardBook")}
            onGuide={() => openPanel("guide")}
            onRanking={() => openPanel("ranking")}
            onSettings={() => openPanel("settings")}
          />
        ) : state.screen === "result" ? (
          <ResultScreen
            game={state.game}
            newBest={newBest}
            bestScore={profile.best[state.game.level]}
            onRetry={() => startGame(state.game!.level)}
            onRanking={() => openPanel("ranking")}
            onTitle={park}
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
            onOpenMenu={() => openPanel("menu")}
            onOpenHarvests={() => openPanel("harvests")}
            onOpenTray={() => openPanel("tray")}
          />
        )}

        {overlay?.kind === "harvest" ? <HarvestOverlay key={overlay.id} data={overlay} onDone={dismiss} /> : null}
        {overlay?.kind === "wither" ? <WitherOverlay key={overlay.id} data={overlay} onDone={dismiss} /> : null}
        {overlay?.kind === "month" ? <MonthOverlay key={overlay.id} data={overlay} onDone={dismiss} /> : null}
        {panel === "guide" || panel === "welcome" ? (
          <GuideOverlay firstTime={panel === "welcome"} onClose={closeGuide} backLabel={navigateBack} />
        ) : null}

        {panel === "menu" && state.game ? (
          <MenuSheet game={state.game} onClose={closePanel} focusItem={nav?.focusItem}
            onNavigate={(next) => openPanel(next, next)} onPark={park}
            onRestart={() => { feedback.menu(); setConfirm("restart"); }} />
        ) : null}
        {panel === "tray" && state.game && state.screen === "game" ? (
          <TraySheet game={state.game} onTake={(plotIndex) => dispatch({ type: "play", move: { kind: "take", plotIndex } })} onClose={closePanel} />
        ) : null}
        {state.discardPrompt && state.game && state.screen === "game" ? (
          <DiscardSheet
            game={state.game}
            need={state.discardPrompt.need}
            onConfirm={(cardIds) => dispatch({ type: "discardAndEnd", cardIds })}
            onClose={() => dispatch({ type: "closeDiscard" })}
          />
        ) : null}
        {panel === "log" ? <LogSheet log={state.log} onClose={closePanel} backLabel={navigateBack} /> : null}
        {panel === "harvests" && state.game ? <HarvestSheet harvests={state.game.harvests} years={state.game.years} onClose={closePanel} backLabel={navigateBack} /> : null}
        {panel === "cardBook" ? <CardBookSheet profile={profile} month={state.screen === "game" ? state.game?.month : undefined} onClose={closePanel} backLabel={navigateBack} /> : null}
        {panel === "ranking" ? <RankingSheet profile={profile} initialLevel={rankingLevel} onClose={closePanel} backLabel={navigateBack} /> : null}
        {panel === "level" ? <LevelSheet profile={profile} onPick={pickLevel} onClose={closePanel} /> : null}
        {panel === "settings" ? (
          <SettingsSheet profile={profile} onClose={closePanel} backLabel={navigateBack} onChange={changeSettings}
            onReset={() => { feedback.menu(); setConfirm("reset"); }} />
        ) : null}

        {confirm === "restart" && state.game ? (
          <ConfirmDialog
            title="最初からやり直す？"
            body={<p>いまの畑（{state.game.month}月）はおしまいにして、同じむずかしさで新しい畑をはじめます。</p>}
            confirmLabel="やり直す"
            tone="danger"
            onCancel={cancelConfirm}
            onConfirm={() => {
              setConfirm(undefined);
              startGame(state.game!.level);
            }}
          />
        ) : null}
        {typeof confirm === "object" && savedField ? (
          <ConfirmDialog
            title="新しい畑をはじめる？"
            body={<p>いまの畑（{savedField.year}年目 {savedField.month}月）は、新しい畑で上書きされます。</p>}
            confirmLabel="はじめる"
            cancelLabel="畑を残す"
            tone="danger"
            onCancel={cancelConfirm}
            onConfirm={() => {
              setConfirm(undefined);
              startGame(confirm.newLevel);
            }}
          />
        ) : null}
        {confirm === "reset" ? (
          <ConfirmDialog
            title="記録をリセットする？"
            body={<p>この端末の自己ベスト・記録・カード図鑑の収穫マークを消します。みんなのランキングは消えません。</p>}
            confirmLabel="リセット"
            tone="danger"
            onCancel={cancelConfirm}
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
