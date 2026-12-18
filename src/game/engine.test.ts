// Engine tests for rules v2.0 (docs/rules-v2.0.md). Run with `npm run test`.
import { cardDefs, cardDefsForLevel, expandDeck, formatMonthRanges, harvestDefsForLevel, LEVELS, type Card, type Level } from "./cards";
import {
  advanceMonth,
  applyGameMove,
  createGame,
  currentTurn,
  evaluateScore,
  GAME_SCHEMA_VERSION,
  getCardAvailability,
  getHarvestModifierBreakdown,
  getHarvestOdds,
  getLegalMoves,
  getMoveError,
  getPlotInfo,
  harvestWindow,
  qualityFromMargin,
  scoreGame,
  type GameMove,
  type GameState,
  type TransitionEvent,
} from "./engine";
import { nextRandom } from "./random";
import { AI_STYLES, playGame, runBatch } from "./simulator";
import { loadSavedGame, saveGame, type StorageLike } from "./storage";
import { validateCardDefinitions } from "./validation";

type Test = { name: string; run: () => void };
const LEVEL_IDS: Level[] = ["easy", "normal", "hard"];
let handSerial = 0;

const tests: Test[] = [
  {
    name: "カードデータが整合し、山札と置き場の枚数が想定どおり",
    run: () => {
      assertDeepEqual(validateCardDefinitions(), []);
      const expected = { easy: [28, 18], normal: [62, 46], hard: [76, 46] } as const;
      for (const level of LEVEL_IDS) {
        assertEqual(expandDeck(cardDefsForLevel(level)).length, expected[level][0]);
        assertEqual(expandDeck(harvestDefsForLevel(level)).length, expected[level][1]);
        const game = createGame({ seed: 7, level });
        assertEqual(game.deck.length + game.hand.length, expected[level][0]);
        assertEqual(game.tray.length, expected[level][1]);
        assert(game.tray.every((card) => card.type === "harvest"), "置き場に収穫カード以外がある");
        assert(![...game.deck, ...game.hand].some((card) => card.type === "harvest"), "山札に収穫カードがある");
      }
      assertEqual(formatMonthRanges([3, 4, 5, 9, 10]), "3〜5月・9〜10月");
    },
  },
  {
    name: "はじめの手札は5枚でホウレンソウを含み、できごとがない",
    run: () => {
      for (const level of LEVEL_IDS) {
        for (let seed = 1; seed <= 60; seed += 1) {
          const game = createGame({ seed, level });
          assertEqual(game.hand.length, 5);
          assert(game.hand.some((card) => card.id === "spinach-seed"), `${level} seed ${seed}: ホウレンソウがない`);
          assert(game.hand.every((card) => card.type !== "pest" && card.type !== "weather"), "できごとが手札にある");
          const ids = [...game.hand, ...game.deck].map((card) => card.instanceId);
          assertEqual(new Set(ids).size, ids.length);
        }
      }
      const first = createGame({ seed: 20261208, level: "hard" });
      assertDeepEqual(first, createGame({ seed: 20261208, level: "hard" }));
      assertDeepEqual(JSON.parse(JSON.stringify(first)), first);
      assertEqual(first.schemaVersion, GAME_SCHEMA_VERSION);
    },
  },
  {
    name: "1年目1月は引かず、月末に2枚引く",
    run: () => {
      const game = createGame({ seed: 3, level: "normal" });
      assertEqual(game.month, 1);
      const next = advanceMonth(game);
      assertEqual(next.state.month, 2);
      assertEqual(next.state.hand.length, 7);
      assertEqual(next.state.deck.length, game.deck.length - 2);
      assertEqual(next.events.filter((event) => event.type === "drawn").length, 2);
    },
  },
  {
    name: "収穫期間がルールの早見表どおり",
    run: () => {
      // [植えた月, 始まり, 終わり] (月。次の年は +12)
      const table: Record<string, [number, number, number][]> = {
        "tomato-seedling": [[4, 6, 8], [5, 7, 8]],
        "cucumber-seedling": [[4, 6, 9], [5, 6, 9], [6, 7, 9]],
        "eggplant-seedling": [[4, 7, 10], [5, 7, 10]],
        "pepper-seedling": [[4, 7, 10], [5, 7, 10]],
        "basil-seedling": [[4, 6, 9], [5, 6, 9], [6, 7, 9]],
        "watermelon-seedling": [[4, 7, 8], [5, 8, 8]],
        "corn-seed": [[4, 7, 9], [5, 8, 9], [6, 9, 9]],
        "edamame-seed": [[4, 7, 9], [5, 8, 9], [6, 9, 9]],
        "komatsuna-seed": [[3, 4, 6], [4, 5, 6], [5, 6, 6], [9, 10, 11], [10, 11, 11]],
        "lettuce-seedling": [[3, 4, 5], [4, 5, 5], [9, 10, 11], [10, 11, 11]],
        "turnip-seed": [[3, 5, 6], [4, 5, 6], [9, 10, 12], [10, 11, 12]],
        "radish-seed": [[3, 5, 6], [4, 6, 6], [9, 11, 12], [10, 12, 12]],
        "carrot-seed": [[3, 6, 7], [4, 7, 7], [7, 10, 12], [8, 11, 12]],
        "spinach-seed": [[2, 4, 5], [3, 4, 5], [9, 11, 12], [10, 11, 12], [11, 12, 12]],
        "onion-seedling": [[10, 17, 18], [11, 17, 18]],
        "broad-bean-seed": [[10, 17, 18], [11, 17, 18]],
        "strawberry-seedling": [[10, 17, 18], [11, 17, 18]],
        "pea-seed": [[10, 16, 18], [11, 16, 18]],
      };
      for (const [id, rows] of Object.entries(table)) {
        const def = cardDefs.find((card) => card.id === id)!;
        assert(def, `カードがない: ${id}`);
        for (const [planted, from, to] of rows) assertDeepEqual(harvestWindow(def, planted, 36), { from, to });
        // Every planting month of the card is in the table.
        assertDeepEqual(rows.map(([planted]) => planted), def.plantMonths);
      }
      const onion = cardDefs.find((card) => card.id === "onion-seedling")!;
      assertEqual(harvestWindow(onion, 22, 24), undefined);
      assertEqual(harvestWindow(onion, 10, 12), undefined);
      // The last turn cuts the window: カブ planted in September of the last year.
      assertDeepEqual(harvestWindow(cardDefs.find((card) => card.id === "turnip-seed")!, 33, 36), { from: 34, to: 36 });

      const game = setup("normal", 2, 10);
      giveHand(game, "onion-seedling");
      assertEqual(getMoveError(game, { kind: "plant", cardId: game.hand[0].instanceId, plotIndex: 0 }), "ゲームが終わるまでに収穫期間が来ない");
      assertEqual(getCardAvailability(game, game.hand[0].instanceId).message, "ゲームが終わるまでに収穫期間が来ない");
      const early = setup("normal", 1, 10);
      giveHand(early, "onion-seedling");
      assert(!getMoveError(early, { kind: "plant", cardId: early.hand[0].instanceId, plotIndex: 0 }), "1年目10月にタマネギを植えられない");
    },
  },
  {
    name: "植える: 時期・空き区画・行動済みを判定し、理由を返す",
    run: () => {
      let game = setup("normal", 1, 3);
      const [tomato] = giveHand(game, "tomato-seedling");
      assertEqual(getCardAvailability(game, tomato.instanceId).message, "植えどきは4〜5月");
      game = setup("normal", 1, 4);
      const [first, second] = giveHand(game, "tomato-seedling", "tomato-seedling");
      game = move(game, { kind: "plant", cardId: first.instanceId, plotIndex: 0 });
      assertEqual(getMoveError(game, { kind: "plant", cardId: second.instanceId, plotIndex: 0 }), "この区画には野菜が育っている");
      const crop = game.plots[0].crop!;
      assertEqual(crop.windowFrom, 6);
      assertEqual(crop.windowTo, 8);
      assertEqual(getPlotInfo(game, 0).crop?.stage, "sprout");
      assertEqual(getPlotInfo(game, 0).crop?.windowLabel, "6〜8月");
      for (const plotIndex of [1, 2, 3]) game.plotActed[plotIndex] = true;
      assertEqual(getCardAvailability(game, second.instanceId).message, "空いている区画は今月もう使った");
      game.plotActed = [true, false, false, false];
      for (const plotIndex of [1, 2, 3]) game.plots[plotIndex] = { crop: { ...crop, plant: card("eggplant-seedling", `e${plotIndex}`) } };
      assertEqual(getCardAvailability(game, second.instanceId).message, "空いている区画がない");
    },
  },
  {
    name: "連作は−1、たい肥の土づくりのあとは連作なしで+1",
    run: () => {
      let game = setup("normal", 1, 4);
      game.plots[0] = { previous: card("tomato-seedling", "old-tomato") };
      const [eggplant] = giveHand(game, "eggplant-seedling");
      game = move(game, { kind: "plant", cardId: eggplant.instanceId, plotIndex: 0 });
      assert(game.plots[0].crop!.renzaku, "連作にならない");
      assertEqual(getHarvestModifierBreakdown(game, 0).renzaku.value, -1);
      assertEqual(game.plots[0].previous, undefined);
      assert(game.discard.some((item) => item.instanceId === "old-tomato"), "前作が捨て札へ行っていない");

      game = setup("normal", 1, 4);
      game.plots[1] = { previous: card("tomato-seedling", "old-tomato") };
      const [compost, pepper] = giveHand(game, "compost", "pepper-seedling");
      assertEqual(getMoveError(game, { kind: "material", cardId: compost.instanceId, plotIndex: 0 }), undefined);
      game = move(game, { kind: "material", cardId: compost.instanceId, plotIndex: 1 });
      assert(game.plots[1].soil, "土づくりされていない");
      assertEqual(getMoveError(game, { kind: "plant", cardId: pepper.instanceId, plotIndex: 1 }), "この区画は今月もう使った");
      game = nextMonth(game);
      game = move(game, { kind: "plant", cardId: pepper.instanceId, plotIndex: 1 });
      const crop = game.plots[1].crop!;
      assert(!crop.renzaku, "土づくりしたのに連作になった");
      assertEqual(crop.material?.id, "compost");
      assertEqual(game.plots[1].soil, undefined);
      assertEqual(getHarvestModifierBreakdown(game, 1).material.value, 1);
      const [other] = giveHand(game, "compost");
      assertEqual(getMoveError(game, { kind: "material", cardId: other.instanceId, plotIndex: 1 }), "空いている区画にだけ使える（土づくり）");
    },
  },
  {
    name: "収穫カード: 育てている野菜にだけ、月1枚（初級2枚）、区画の行動を使わない",
    run: () => {
      let game = setup("normal", 1, 4);
      assertEqual(getMoveError(game, { kind: "take", plotIndex: 0 }), "育てている野菜がない");
      const [tomato, cucumber] = giveHand(game, "tomato-seedling", "cucumber-seedling");
      game = move(game, { kind: "plant", cardId: tomato.instanceId, plotIndex: 0 });
      game = move(game, { kind: "plant", cardId: cucumber.instanceId, plotIndex: 1 });
      const trayBefore = game.tray.length;
      game = move(game, { kind: "take", plotIndex: 0 });
      assertEqual(game.plots[0].crop!.harvestCard?.id, "tomato-harvest");
      assertEqual(game.tray.length, trayBefore - 1);
      assertEqual(game.fetched, 1);
      assertEqual(getMoveError(game, { kind: "take", plotIndex: 0 }), "収穫カードはもうある");
      assertEqual(getMoveError(game, { kind: "take", plotIndex: 1 }), "今月はもう取った（来月また取れる）");
      game = nextMonth(game);
      assertEqual(game.fetched, 0);
      assertEqual(getMoveError(game, { kind: "take", plotIndex: 1 }), undefined);

      let easy = setup("easy", 1, 4);
      const [a, b, c] = giveHand(easy, "tomato-seedling", "edamame-seed", "komatsuna-seed");
      easy = move(easy, { kind: "plant", cardId: a.instanceId, plotIndex: 0 });
      easy = move(easy, { kind: "plant", cardId: b.instanceId, plotIndex: 1 });
      easy = move(easy, { kind: "plant", cardId: c.instanceId, plotIndex: 2 });
      easy = move(easy, { kind: "take", plotIndex: 0 });
      easy = move(easy, { kind: "take", plotIndex: 1 });
      assertEqual(getMoveError(easy, { kind: "take", plotIndex: 2 }), "今月はもう2枚取った");

      // Taking the card does not use the plot: take and harvest in the same month.
      let ready = setup("normal", 1, 6);
      ready.plots[0] = { crop: crop("tomato-seedling", 4, 6, 8) };
      ready = move(ready, { kind: "take", plotIndex: 0 });
      assert(!ready.plotActed[0], "取っただけで行動済みになった");
      assertEqual(getMoveError(ready, { kind: "harvest", plotIndex: 0 }), undefined);
    },
  },
  {
    name: "収穫: 期間・カード・行動済みを判定し、差で品質と点数が決まる",
    run: () => {
      const game = setup("normal", 1, 5);
      game.plots[0] = { crop: crop("tomato-seedling", 4, 6, 8) };
      assertEqual(getMoveError(game, { kind: "harvest", plotIndex: 0 }), "収穫期間は6〜8月（あと1か月）");
      game.month = 6;
      assertEqual(getMoveError(game, { kind: "harvest", plotIndex: 0 }), "収穫カードがまだない（置き場から取ろう）");
      game.plots[0].crop!.harvestCard = card("tomato-harvest", "th");
      game.plotActed[0] = true;
      assertEqual(getMoveError(game, { kind: "harvest", plotIndex: 0 }), "この区画は今月もう使った");
      game.plotActed[0] = false;

      assertEqual(qualityFromMargin(0), undefined);
      assertEqual(qualityFromMargin(1), "良");
      assertEqual(qualityFromMargin(2), "優");
      assertEqual(qualityFromMargin(3), "秀");
      assertEqual(qualityFromMargin(5), "秀");
      // トマトは難しさ3、点数 [4, 6, 8]。
      const expected: Record<number, [string | undefined, number]> = { 3: [undefined, 0], 4: ["良", 4], 5: ["優", 6], 6: ["秀", 8] };
      for (const [die, [quality, points]] of Object.entries(expected)) {
        const roll = harvestWith(game, 0, Number(die));
        assertEqual(roll.state.lastRoll?.die, Number(die));
        assertEqual(roll.state.lastRoll?.quality, quality);
        assertEqual(scoreGame(roll.state), points);
      }
      const odds = getHarvestOdds(game, 0);
      assertEqual(odds.fail, 3 / 6);
      assertEqual(odds.秀, 1 / 6);

      const easy = setup("easy", 1, 6);
      easy.plots[0] = { crop: crop("tomato-seedling", 4, 6, 8, "th") };
      const sure = harvestWith(easy, 0, 1);
      assertEqual(sure.state.lastRoll?.quality, "良");
      assert(sure.state.lastRoll?.guaranteed, "初級なのに必ず成功になっていない");
      assertEqual(scoreGame(sure.state), 4);
      assertEqual(getHarvestOdds(easy, 0).success, 1);
    },
  },
  {
    name: "1回だけの野菜は成功で片付き、収穫カードは置き場へ戻る",
    run: () => {
      const game = setup("normal", 1, 7);
      game.plots[0] = { crop: crop("corn-seed", 4, 7, 9, "ch") };
      const trayBefore = game.tray.length;
      const failed = harvestWith(game, 0, 1);
      assert(failed.state.plots[0].crop, "失敗したのに片付いた");
      assert(failed.events.some((event) => event.type === "harvest" && !event.cleared), "失敗のイベントがない");
      const success = harvestWith(game, 0, 6);
      assertEqual(success.state.plots[0].crop, undefined);
      assertEqual(success.state.plots[0].previous?.id, "corn-seed");
      assertEqual(success.state.tray.length, trayBefore + 1);
      assertEqual(success.state.harvests[0].pick, 1);
    },
  },
  {
    name: "くり返し収穫: 成功しても残り、期間の終わりに片付く（枯れではない）",
    run: () => {
      let game = setup("normal", 1, 7);
      game.plots[0] = { crop: crop("tomato-seedling", 4, 6, 8, "th") };
      game = harvestWith(game, 0, 6).state;
      assertEqual(game.plots[0].crop?.picks, 1);
      assertEqual(getMoveError(game, { kind: "harvest", plotIndex: 0 }), "この区画は今月もう使った");
      game = nextMonth(game);
      const last = harvestWith(game, 0, 5);
      assert(last.messages[0].includes("今月で収穫期間はおしまい"), "最後の月の案内がない");
      game = last.state;
      assertEqual(game.harvests.map((record) => record.pick).join(), "1,2");
      const trayBefore = game.tray.length;
      const end = advanceMonth(game);
      assertEqual(end.state.plots[0].crop, undefined);
      assertEqual(end.state.withered.length, 0);
      assert(end.events.some((event) => event.type === "finished" && event.picks === 2), "片付けのイベントがない");
      assertEqual(end.state.tray.length, trayBefore + 1);
      assertEqual(end.state.plots[0].previous?.id, "tomato-seedling");
    },
  },
  {
    name: "枯れ: 期間の終わりまで成功がなければ記録される",
    run: () => {
      const game = setup("normal", 1, 9);
      game.plots[0] = { crop: crop("corn-seed", 4, 7, 9) };
      game.plots[1] = { crop: crop("edamame-seed", 5, 8, 9, "eh", 1) };
      const end = advanceMonth(game);
      assertDeepEqual(
        end.state.withered.map((record) => record.crop),
        ["トウモロコシ"],
      );
      assert(end.events.some((event) => event.type === "withered" && event.plotIndex === 0), "枯れのイベントがない");
      assert(end.events.some((event) => event.type === "finished" && event.plotIndex === 1), "片付けのイベントがない");
      assertEqual(end.state.plots[0].previous?.id, "corn-seed");
    },
  },
  {
    name: "資材: 専用は初収穫まで+2。失敗では変わらず、成功後のくり返しは+1",
    run: () => {
      let game = setup("normal", 1, 6);
      game.plots[0] = { crop: crop("edamame-seed", 4, 7, 9) };
      game.plots[1] = { crop: crop("tomato-seedling", 4, 6, 8, "th") };
      const [net, mulch] = giveHand(game, "support-net", "mulch");
      assertEqual(
        getMoveError(game, { kind: "material", cardId: net.instanceId, plotIndex: 0 }),
        "支柱ネットはトマト・キュウリ・ナス・ピーマン・エンドウ・ソラマメだけ",
      );
      game = move(game, { kind: "material", cardId: net.instanceId, plotIndex: 1 });
      assertEqual(getHarvestModifierBreakdown(game, 1).material.value, 2);
      assertEqual(getMoveError(game, { kind: "material", cardId: mulch.instanceId, plotIndex: 1 }), "資材はもうついている");
      game = nextMonth(game);
      assertEqual(getMoveError(game, { kind: "material", cardId: mulch.instanceId, plotIndex: 1 }), "資材はもうついている");
      game = harvestWith(game, 1, 1).state;
      assertEqual(game.lastRoll?.modifier, 2);
      assertEqual(game.lastRoll?.quality, undefined);
      game = nextMonth(game);
      game = harvestWith(game, 1, 2).state;
      assertEqual(game.lastRoll?.quality, "良");
      assertEqual(getHarvestModifierBreakdown(game, 1).material.value, 1);
      game.month = 8;
      game.deck = filler(4);
      game = advanceMonth(game).state;
      assert(game.discard.some((item) => item.instanceId === net.instanceId), "資材が捨て札へ行っていない");
    },
  },
  {
    name: "スイカ: 汎用資材と旧セーブは2面、専用資材は3面で成功。確率表示と6面の実判定が一致",
    run: () => {
      for (const [id, legacy, expected] of [["tunnel", false, 2], ["hand-pollination", false, 3], ["hand-pollination", true, 2]] as const) {
        const game = setup("normal", 1, 7);
        const item = card(id, "m");
        if (legacy) delete item.harvestBonus;
        game.plots[0] = { crop: { ...crop("watermelon-seedling", 4, 7, 8, "h"), material: item } };
        const saved = JSON.parse(JSON.stringify(game)) as GameState;
        assertEqual(getPlotInfo(saved, 0).harvest.odds?.success, expected / 6);
        let wins = 0;
        for (let die = 1; die <= 6; ++die) if (harvestWith(saved, 0, die).state.lastRoll?.success) ++wins;
        assertEqual(wins, expected);
      }
    },
  },
  {
    name: "相性は上下のとなりで+1（2つあっても+1）",
    run: () => {
      const game = setup("normal", 1, 7);
      game.plots[0] = { crop: crop("corn-seed", 4, 7, 9) };
      game.plots[1] = { crop: crop("edamame-seed", 4, 7, 9) };
      game.plots[2] = { crop: crop("cucumber-seedling", 4, 6, 9) };
      game.plots[3] = { crop: crop("corn-seed", 4, 7, 9) };
      assertDeepEqual(getHarvestModifierBreakdown(game, 1).companion, { value: 1, with: ["トウモロコシ"] });
      assertDeepEqual(getHarvestModifierBreakdown(game, 2).companion, { value: 1, with: ["トウモロコシ"] });
      game.plots[2] = { crop: crop("corn-seed", 4, 7, 9) };
      assertDeepEqual(getHarvestModifierBreakdown(game, 1).companion, { value: 1, with: ["トウモロコシ", "トウモロコシ"] });
      assertEqual(getPlotInfo(game, 1).crop?.companionWith.length, 2);
    },
  },
  {
    name: "害虫: ねらう野菜、虫よけ、てんとう虫、対象なし",
    run: () => {
      // アブラムシ: 難しさ最大（ナスとピーマンは4で同じ → 上の区画）
      let game = setup("hard", 1, 5);
      game.plots[0] = { crop: crop("komatsuna-seed", 4, 5, 6) };
      game.plots[1] = { crop: crop("tomato-seedling", 4, 6, 8) };
      game.plots[2] = { crop: crop("eggplant-seedling", 4, 7, 10) };
      game.plots[3] = { crop: crop("pepper-seedling", 4, 7, 10) };
      game.deck = [card("aphid", "a1"), card("cutworm", "c1"), ...filler(6)];
      game.plots[3].crop!.plantedTurn = 5;
      game.plots[1].crop!.plantedTurn = 5;
      let end = advanceMonth(game);
      assertEqual(end.state.plots[2].crop!.pests.length, 1);
      // ネキリムシ: 植えたのがいちばん新しい野菜（同じなら上）
      assertEqual(end.state.plots[1].crop!.pests.length, 1);
      assertEqual(getHarvestModifierBreakdown(end.state, 2).pests.value, -1);
      assertEqual(end.state.hand.length, 0);

      // 虫よけ資材が守る
      game = setup("hard", 1, 5);
      game.plots[0] = { crop: { ...crop("eggplant-seedling", 4, 7, 10), material: card("tunnel", "t1") } };
      game.deck = [card("aphid", "a1"), ...filler(6)];
      end = advanceMonth(game);
      const pest = end.events.find((event) => event.type === "pest");
      assert(pest?.type === "pest" && pest.blockedBy?.id === "tunnel", "虫よけが守っていない");
      assertEqual(end.state.plots[0].crop!.material, undefined);
      assertEqual(end.state.plots[0].crop!.pests.length, 0);
      assertDeepEqual(end.state.discard.map((item) => item.instanceId).sort(), ["a1", "t1"]);

      // 敷きわらは守らない
      game = setup("hard", 1, 5);
      game.plots[0] = { crop: { ...crop("eggplant-seedling", 4, 7, 10), material: card("mulch", "m1") } };
      game.deck = [card("aphid", "a1"), ...filler(6)];
      end = advanceMonth(game);
      assertEqual(end.state.plots[0].crop!.pests.length, 1);
      assertEqual(end.state.plots[0].crop!.material?.id, "mulch");

      // てんとう虫で全部取りのぞく
      let bug = end.state;
      bug.plots[0].crop!.pests.push(card("cutworm", "c9"));
      const [ladybug] = giveHand(bug, "ladybug");
      assertEqual(getMoveError(bug, { kind: "material", cardId: ladybug.instanceId, plotIndex: 1 }), "育てている野菜がない");
      bug = move(bug, { kind: "material", cardId: ladybug.instanceId, plotIndex: 0 });
      assertEqual(bug.plots[0].crop!.pests.length, 0);
      assert(["a1", "c9", ladybug.instanceId].every((id) => bug.discard.some((item) => item.instanceId === id)), "てんとう虫のあとの捨て札がちがう");
      assert(bug.plotActed[0], "てんとう虫で行動を使っていない");

      // 野菜がなければ何も起きない
      game = setup("hard", 1, 1);
      game.deck = [card("cutworm", "c1"), ...filler(6)];
      end = advanceMonth(game);
      assert(end.events.some((event) => event.type === "pestNoTarget"), "対象なしのイベントがない");
      assertEqual(end.state.discard[0].instanceId, "c1");
    },
  },
  {
    name: "天気: 2か月の天気は引いた月と次の月、台風は今月だけ−2、入れかわる",
    run: () => {
      let game = setup("hard", 1, 5);
      game.plots[0] = { crop: crop("tomato-seedling", 4, 6, 8) };
      game.deck = [card("el-nino", "w1"), ...filler(6)];
      game = advanceMonth(game).state;
      assertEqual(game.month, 6);
      assertEqual(getHarvestModifierBreakdown(game, 0).weather.value, -1);
      game = advanceMonth(game).state;
      assertEqual(getHarvestModifierBreakdown(game, 0).weather.value, -1);
      const ended = advanceMonth(game);
      assert(ended.events.some((event) => event.type === "weatherEnded"), "天気が終わらない");
      assertEqual(ended.state.weather, undefined);
      assert(ended.state.discard.some((item) => item.instanceId === "w1"), "天気カードが捨て札にない");

      game = setup("hard", 1, 6);
      game.plots[0] = { crop: crop("tomato-seedling", 4, 6, 8) };
      game.weather = { card: card("long-rain", "w2"), penalty: 1, untilTurn: 7 };
      game.deck = [card("typhoon", "w3"), ...filler(6)];
      const typhoon = advanceMonth(game);
      const event = typhoon.events.find((item) => item.type === "weather");
      assert(event?.type === "weather" && event.replaced?.instanceId === "w2", "天気が入れかわっていない");
      assertEqual(getHarvestModifierBreakdown(typhoon.state, 0).weather.value, -2);
      assertEqual(typhoon.state.weather?.untilTurn, 7);
      const after = advanceMonth(typhoon.state);
      assertEqual(after.state.weather, undefined);
    },
  },
  {
    name: "手札は7枚まで。8枚以上だと次の月へ進めない",
    run: () => {
      let game = setup("normal", 1, 4);
      const cards = giveHand(game, ...Array.from({ length: 8 }, () => "mulch"));
      const blocked = advanceMonth(game);
      assertEqual(blocked.error, "手札は7枚まで。あと1枚すてよう");
      assertEqual(blocked.state, game);
      game = move(game, { kind: "discard", cardId: cards[0].instanceId });
      assert(!game.plotActed.some(Boolean), "捨てるのに行動を使った");
      assertEqual(advanceMonth(game).error, undefined);
    },
  },
  {
    name: "山札切れ: 捨て札だけを混ぜ直す",
    run: () => {
      const game = setup("normal", 1, 4);
      game.plots[0] = { crop: { ...crop("tomato-seedling", 4, 6, 8, "th"), material: card("mulch", "on-field") }, previous: undefined };
      game.plots[1] = { previous: card("corn-seed", "prev") };
      game.discard = [card("komatsuna-seed", "d1"), card("tunnel", "d2"), card("compost", "d3")];
      const trayBefore = game.tray.length;
      const next = advanceMonth(game);
      assert(next.events.some((event) => event.type === "reshuffled" && event.count === 3), "混ぜ直していない");
      assertEqual(next.state.hand.length, 2);
      assertEqual(next.state.deck.length, 1);
      assertEqual(next.state.discard.length, 0);
      const known = [...next.state.hand, ...next.state.deck].map((item) => item.instanceId).sort();
      assertDeepEqual(known, ["d1", "d2", "d3"]);
      assertEqual(next.state.tray.length, trayBefore);
      assertEqual(next.state.plots[1].previous?.instanceId, "prev");

      const empty = setup("normal", 1, 4);
      const quiet = advanceMonth(empty);
      assertEqual(quiet.state.hand.length, 0);
    },
  },
  {
    name: "ゲーム終了: 最後の年の12月のあと。年をまたいで進む",
    run: () => {
      let game = setup("normal", 1, 12);
      const year = advanceMonth(game);
      assert(year.events.some((event) => event.type === "newYear" && event.year === 2), "2年目にならない");
      assertEqual(year.state.month, 1);
      assertEqual(currentTurn(year.state), 13);
      game = setup("normal", 2, 12);
      game.harvests = [
        { crop: "トマト", quality: "秀", points: 8, year: 1, month: 7, plotIndex: 0, pick: 1, die: 6, modifier: 0 },
        { crop: "スイカ", quality: "良", points: 15, year: 2, month: 8, plotIndex: 1, pick: 1, die: 6, modifier: 0 },
      ];
      game.plots[0] = { crop: crop("onion-seedling", 22, 29, 30) };
      const end = advanceMonth(game);
      assert(end.state.gameOver, "終わらない");
      assert(end.events.some((event) => event.type === "gameOver" && event.score === 23), "終了イベントの点数がちがう");
      assertEqual(end.state.withered.length, 0);
      assertEqual(getLegalMoves(end.state).length, 0);
      assertEqual(advanceMonth(end.state).error, "ゲームは終了している");
      const pro = LEVELS.normal.ranks[1].min;
      assertEqual(evaluateScore(pro - 1, "normal"), "見習い農家");
      assertEqual(evaluateScore(pro, "normal"), "一人前農家");
      assertEqual(evaluateScore(LEVELS.hard.ranks[3].min, "hard"), "伝説の農家");
      assertEqual(evaluateScore(0, "easy"), "見習い農家");
    },
  },
  {
    name: "合法手はどれも適用でき、同じseedと手順なら同じ結果",
    run: () => {
      for (const level of LEVEL_IDS) {
        const first = playGame(42, level, "random");
        const second = playGame(42, level, "random");
        assertEqual(JSON.stringify(first), JSON.stringify(second));
        assert(first.state.gameOver, "終わっていない");
      }
      let game = createGame({ seed: 99, level: "hard" });
      for (let step = 0; step < 200 && !game.gameOver; step += 1) {
        const moves = getLegalMoves(game).filter((item) => item.kind !== "discard");
        for (const item of moves) assertEqual(applyGameMove(game, item).error, undefined);
        game = moves.length ? applyGameMove(game, moves[0]).state : advanceMonth(trim(game)).state;
      }
    },
  },
  {
    name: "保存して読み込むと同じ状態。古い形は読まない",
    run: () => {
      const storage = createMemoryStorage();
      const game = playGame(5, "normal", "smart").state;
      saveGame(storage, game, ["log"], "test");
      assertDeepEqual(loadSavedGame(storage, "test")?.state, game);
      storage.setItem("old", JSON.stringify({ savedAt: "", state: { ...game, schemaVersion: 4 }, log: [] }));
      assertEqual(loadSavedGame(storage, "old"), undefined);
      const { tray: _tray, ...withoutTray } = game;
      storage.setItem("broken", JSON.stringify({ savedAt: "", state: withoutTray, log: [] }));
      assertEqual(loadSavedGame(storage, "broken"), undefined);
    },
  },
  {
    name: "シミュレーター: 3難易度×3方針で動き、同じseedで再現される",
    run: () => {
      for (const level of LEVEL_IDS) {
        for (const ai of AI_STYLES) {
          const summary = runBatch({ games: 20, seed: 11, level, ai });
          assert(Number.isFinite(summary.score.mean) && summary.score.mean > 0, `${level}/${ai}: 平均点がおかしい`);
          assert(Number.isFinite(summary.witherRate), `${level}/${ai}: 枯れ率がおかしい`);
        }
      }
      // 受け入れ条件: smart と naive は「収穫カードを取れないまま枯れた」が1%未満（20ゲームでは1回でも超えるので300ゲームで見る）。
      for (const level of ["normal", "hard"] as const) {
        for (const ai of ["smart", "naive"] as const) {
          const summary = runBatch({ games: 300, seed: 11, level, ai });
          assert(summary.noCardWitherRate < 0.01, `${level}/${ai}: 収穫カードなしの枯れが1%以上（${summary.noCardWitherRate}）`);
        }
      }
      assertDeepEqual(runBatch({ games: 10, seed: 3, ai: "smart" }), runBatch({ games: 10, seed: 3, ai: "smart" }));
    },
  },
];

let failures = 0;
for (const test of tests) {
  try {
    test.run();
    console.log(`✓ ${test.name}`);
  } catch (error) {
    failures += 1;
    console.error(`✗ ${test.name}`);
    console.error(error);
  }
}

if (failures > 0) throw new Error(`${failures}件のテストが失敗した`);
console.log(`${tests.length}件のテストが成功した`);

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/** An empty board at the given month with an empty deck, hand and discard. */
function setup(level: Level, year: number, month: number): GameState {
  const game = createGame({ seed: 1, level, gameId: "t" });
  return { ...game, year, month, deck: [], hand: [], discard: [] };
}

function card(id: string, instanceId: string): Card {
  const definition = cardDefs.find((item) => item.id === id);
  if (!definition) throw new Error(`テスト用カードが見つからない: ${id}`);
  return { ...definition, instanceId };
}

/** Plain cards to keep the deck from running out (which would reshuffle the discard pile). */
function filler(count: number): Card[] {
  return Array.from({ length: count }, () => card("mulch", `f${(handSerial += 1)}`));
}

function giveHand(game: GameState, ...ids: string[]): Card[] {
  const cards = ids.map((id) => card(id, `h${(handSerial += 1)}`));
  game.hand.push(...cards);
  return cards;
}

/** A growing vegetable for turn-based tests (year 1 unless the turns say otherwise). */
function crop(id: string, plantedTurn: number, windowFrom: number, windowTo: number, harvestCard?: string, picks = 0) {
  const plant = card(id, `p-${id}-${plantedTurn}`);
  return {
    plant,
    plantedTurn,
    windowFrom,
    windowTo,
    pests: [] as Card[],
    renzaku: false,
    picks,
    ...(harvestCard ? { harvestCard: card(id.replace(/-(seed|seedling)$/, "-harvest"), harvestCard) } : {}),
  };
}

function move(game: GameState, gameMove: GameMove): GameState {
  const transition = applyGameMove(game, gameMove);
  if (transition.error) throw new Error(`${JSON.stringify(gameMove)}: ${transition.error}`);
  return transition.state;
}

function nextMonth(game: GameState): GameState {
  const transition = advanceMonth(game);
  if (transition.error) throw new Error(transition.error);
  return transition.state;
}

function trim(game: GameState): GameState {
  return { ...game, hand: game.hand.slice(0, 7), discard: [...game.discard, ...game.hand.slice(7)] };
}

/** Harvests with a fixed die by choosing a random state that rolls it. */
function harvestWith(game: GameState, plotIndex: number, die: number): { state: GameState; events: TransitionEvent[]; messages: string[] } {
  let randomState = 1;
  while (Math.floor(nextRandom(randomState).value * 6) + 1 !== die) randomState += 1;
  const transition = applyGameMove({ ...game, randomState }, { kind: "harvest", plotIndex });
  if (transition.error) throw new Error(transition.error);
  return transition;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function assertEqual<T>(actual: T, expected: T): void {
  if (!Object.is(actual, expected)) throw new Error(`expected ${String(expected)}, received ${String(actual)}`);
}

function assertDeepEqual(actual: unknown, expected: unknown): void {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);
  if (actualJson !== expectedJson) throw new Error(`expected ${expectedJson}, received ${actualJson}`);
}

function createMemoryStorage(): StorageLike {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  };
}
