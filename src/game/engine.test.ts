import { cardDefs, expandDeck, formatMonthRanges, type Card } from "./cards";
import {
  advanceMonth,
  applyGameMove,
  createGame,
  evaluateScore,
  getCardAvailability,
  getHarvestModifier,
  getLegalMoves,
  previewHarvest,
  type CropSlot,
  type GameState,
  type Plot,
} from "./engine";
import { nextRandom } from "./random";
import { runBatch } from "./simulator";
import { loadSavedGame, saveGame, type StorageLike } from "./storage";
import { validateCardDefinitions } from "./validation";

type Test = { name: string; run: () => void };
const tests: Test[] = [
  {
    name: "カード定義が整合し、デッキ枚数が維持される",
    run: () => {
      assertDeepEqual(validateCardDefinitions(), []);
      assertEqual(cardDefs.length, 41);
      assertEqual(expandDeck().length, 105);
    },
  },
  {
    name: "同じseedから同じJSON化可能な初期状態を作る",
    run: () => {
      const first = createGame({ seed: 20260719 });
      const second = createGame({ seed: 20260719 });
      assertDeepEqual(first, second);
      assertEqual(first.hand.length, 7);
      assert(first.hand.every((card) => card.type !== "pest" && card.type !== "weather"), "初期手札にイベントが含まれている");
      const starterPlant = first.hand.find(
        (card) => (card.type === "seed" || card.type === "seedling") && card.plantMonths?.some((month) => month === 2 || month === 3),
      );
      assert(starterPlant?.crop, "序盤に植えられるスターター作物がない");
      assert(starterPlant.plantMonths?.includes(2), "2月に植えられるスターター作物が優先されていない");
      assert(first.hand.some((card) => card.type === "harvest" && card.crop === starterPlant.crop), "スターター作物の収穫札がない");
      assertDeepEqual(JSON.parse(JSON.stringify(first)), first);
    },
  },
  {
    name: "春秋の分離した月範囲を正しく表示する",
    run: () => {
      assertEqual(formatMonthRanges([3, 4, 5, 9, 10]), "3〜5月・9〜10月");
      assertEqual(formatMonthRanges([12]), "12月");
    },
  },
  {
    name: "カードが今使えない理由を説明する",
    run: () => {
      const seedCard = makeCard("komatsuna-seed", "availability-komatsuna");
      const january: GameState = { ...createGame({ seed: 10 }), month: 1, hand: [seedCard] };
      const waiting = getCardAvailability(january, seedCard.instanceId);
      assertEqual(waiting.playable, false);
      assert(waiting.message.includes("植え付けは"), "植え付け時期が説明されていない");
      const march = getCardAvailability({ ...january, month: 3 }, seedCard.instanceId);
      assertEqual(march.playable, true);
      assertEqual(march.message, "今植えられる");
    },
  },
  {
    name: "合法な植え付けだけを適用し、区画の月1行動を守る",
    run: () => {
      const seedCard = makeCard("komatsuna-seed", "test-komatsuna-seed");
      const state: GameState = { ...createGame({ seed: 1 }), month: 3, hand: [seedCard] };
      const move = getLegalMoves(state).find((candidate) => candidate.kind === "plant" && candidate.plotIndex === 0);
      assert(move, "植え付けの合法手がない");
      const planted = applyGameMove(state, move).state;
      assertEqual(planted.plots[0].crop?.plant.id, "komatsuna-seed");
      assertEqual(planted.plotActions[0][2]?.kind, "plant");
      const secondCard = makeCard("komatsuna-seed", "test-komatsuna-seed-2");
      const second = applyGameMove({ ...planted, hand: [secondCard] }, { kind: "plant", cardId: secondCard.instanceId, plotIndex: 0 });
      assert(second.error?.includes("すでに行動済み"), "同じ区画で2回目の行動が通った");
    },
  },
  {
    name: "収穫品質、連作障害、コンパニオン補正を共通ルールで計算する",
    run: () => {
      const harvestCard = makeCard("komatsuna-harvest", "test-komatsuna-harvest");
      const komatsuna = makeCrop("komatsuna-seed", "test-komatsuna-plant", 3);
      const carrot = makeCrop("carrot-seed", "test-carrot-plant", 3);
      const base = createGame({ seed: 2 });
      const plots: Plot[] = [
        { crop: komatsuna, repeatPenaltyPending: false },
        { crop: carrot, repeatPenaltyPending: false },
        { repeatPenaltyPending: false },
        { repeatPenaltyPending: false },
      ];
      const state: GameState = { ...base, month: 4, hand: [harvestCard], plots };
      assertEqual(getHarvestModifier(state, 0), 1);
      const good = previewHarvest({ ...state, plots: [{ ...plots[0], repeatPenaltyPending: false }, ...plots.slice(1)] }, harvestCard, 0, 1);
      assertEqual(good.quality, "良");
      const repeatFailure = previewHarvest({ ...state, plots: [{ ...plots[0], repeatPenaltyPending: true }, ...plots.slice(1)] }, harvestCard, 0, 1);
      assertEqual(repeatFailure.quality, undefined);
      assertEqual(repeatFailure.success, false);
    },
  },
  {
    name: "収穫ダイスは状態内seedから再現される",
    run: () => {
      const harvestCard = makeCard("komatsuna-harvest", "test-harvest-roll");
      const state: GameState = {
        ...createGame({ seed: 3 }),
        month: 4,
        hand: [harvestCard],
        plots: [
          { crop: makeCrop("komatsuna-seed", "test-roll-plant", 3), repeatPenaltyPending: false },
          { repeatPenaltyPending: false },
          { repeatPenaltyPending: false },
          { repeatPenaltyPending: false },
        ],
      };
      const expected = nextRandom(state.randomState);
      const result = applyGameMove(state, { kind: "harvest", cardId: harvestCard.instanceId, plotIndex: 0 }).state;
      assertEqual(result.lastRoll?.die, Math.floor(expected.value * 6) + 1);
      assertEqual(result.randomState, expected.state);
    },
  },
  {
    name: "イベントは発動期間中だけ手札をロックして期限後に廃棄する",
    run: () => {
      const event = makeCard("el-nino", "test-el-nino");
      const initial: GameState = { ...createGame({ seed: 4 }), deck: [event], hand: [] };
      const month2 = advanceMonth(initial).state;
      assertEqual(month2.weather?.turns, 2);
      assertEqual(month2.lockedEvents[event.instanceId], 2);
      const month3 = advanceMonth(month2).state;
      assertEqual(month3.weather?.turns, 1);
      assertEqual(month3.lockedEvents[event.instanceId], 1);
      const month4 = advanceMonth(month3).state;
      assertEqual(month4.weather, undefined);
      assertEqual(month4.lockedEvents[event.instanceId], undefined);
      assert(month4.discard.some((card) => card.instanceId === event.instanceId), "期限切れイベントが廃棄されていない");
    },
  },
  {
    name: "12月末でゲームを終了する",
    run: () => {
      const state: GameState = { ...createGame({ seed: 5 }), month: 12, deck: [] };
      const ended = advanceMonth(state).state;
      assertEqual(ended.gameOver, true);
      assertEqual(ended.month, 12);
      assertEqual(getLegalMoves(ended).length, 0);
    },
  },
  {
    name: "バージョン付きセーブを保存・再開する",
    run: () => {
      const memory = createMemoryStorage();
      const state = createGame({ seed: 11 });
      const savedAt = saveGame(memory, state, ["テストログ"]);
      assert(savedAt, "保存時刻が返らない");
      const loaded = loadSavedGame(memory);
      assertDeepEqual(loaded?.state, state);
      assertDeepEqual(loaded?.log, ["テストログ"]);
    },
  },
  {
    name: "実測に合わせた評価ラインを使う",
    run: () => {
      assertEqual(evaluateScore(4), "芽が出たばかり");
      assertEqual(evaluateScore(5), "見習い農家");
      assertEqual(evaluateScore(10), "一人前農家");
      assertEqual(evaluateScore(15), "名人農家");
      assertEqual(evaluateScore(25), "伝説の農家");
    },
  },
  {
    name: "シミュレーションも同じseedで再現される",
    run: () => {
      const options = { games: 50, seed: 20260719, ai: "steady" as const };
      assertDeepEqual(runBatch(options), runBatch(options));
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

function makeCard(id: string, instanceId: string): Card {
  const definition = cardDefs.find((card) => card.id === id);
  if (!definition) throw new Error(`テスト用カードが見つからない: ${id}`);
  return { ...definition, instanceId };
}

function makeCrop(id: string, instanceId: string, plantedMonth: number): CropSlot {
  return {
    plant: makeCard(id, instanceId),
    plantedMonth,
    harvested: false,
    pestPenalty: 0,
    protectedTurns: 0,
  };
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
