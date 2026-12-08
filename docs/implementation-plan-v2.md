# ルール v2.0 実装計画

- 作成: 2026-12-08
- ルールの正本: [rules-v2.0.md](rules-v2.0.md)。迷ったらルール文書の「11. 細かい決まり」に従う。
- 数値の正本: 実装後の `src/game/cards.ts`。試算の参考モデルは `tools/rule-lab/`（アプリからは使わない）。
- 実装者: このセッションの Claude（Opus 5.5、エフォートを下げて実行）。ステージごとに区切ってあるので、別セッションに渡す場合も同じ手順でよい。

## 0. 守ること

- [AGENTS.md](../AGENTS.md) の設計規約に従う。特に:
  - ルールの判定は `src/game/` だけに書く。画面は `getCardAvailability`・`getPlotInfo`・`getHarvestOdds` などエンジンの関数を呼び、自分で再計算しない。
  - ゲーム状態は JSON にできる形だけ（関数・Date・React要素を入れない）。乱数はエンジンの `RandomState` だけを使い、`Math.random()` をルールで使わない。
  - カードの文面・画面表示・実際の効果を一致させる。
  - `dist/`・`app/dist/`・`app/dist-artifact/` は編集しない。
- ユーザーに確認が必要なこと: コミット、Artifact の再公開、ファイルやデータの削除。
- 作業ツリーには未コミットの大きな変更（`app/` 全体など）がある。最初にチェックポイントのコミットをしてよいか聞く。
- ランキングにアカウント名を出さない（3文字のアーケード名だけ）。ユーザーのメールアドレスを外部へ送らない。

## 1. ステージ一覧

| ステージ | 内容 | 主なファイル | 完了の確認 |
| --- | --- | --- | --- |
| 0 | 準備・試作版の凍結 | `src/prototype/game/*`, `src/VeggieCardGame.tsx` | `npm run build` が通る |
| 1 | カードデータ v2 | `src/game/cards.ts`, `src/game/validation.ts` | データ検証が空配列を返す |
| 2 | エンジン v2 | `src/game/engine.ts`, `src/game/storage.ts` | 型チェックが通る |
| 3 | テスト | `src/game/engine.test.ts` | `npm run test` が通る |
| 4 | シミュレーター v2・称号ライン | `src/game/simulator.ts`, `src/game/simulate-cli.ts` | 試算モデルとの差が許容内、称号ラインを確定 |
| 5 | アプリの状態とつなぎこみ | `app/src/lib/store.ts`, `view.ts` | `npm run build:app` が通る |
| 6 | アプリの画面 | `GameScreen`, `PlotBed`, `Cards`, 各オーバーレイ, 新しいシート2つ | ブラウザで1年遊べる |
| 7 | コンテンツ | `art/*`, `content/cardInfo.ts`, `CardBook`, `GuideOverlay`, `TitleScreen`, `ResultScreen` | 図鑑・ガイドが v2 の内容 |
| 8 | 保存とランキングの分離 | `persistence.ts`, `ranking.ts` | v1 の記録とまざらない |
| 9 | 文書 | `AGENTS.md`, `README.md`, `docs/*` | 文書と実装が一致 |
| 10 | 総合確認 | — | 13章の受け入れ条件 |
| 11 | Artifact 更新（ユーザー確認後） | `app/dist-artifact/` | 公開ページで遊べる |

各ステージの終わりに、できた範囲のチェック（型チェック・テスト・ビルド）を回してから次へ進む。

## 2. ステージ0: 準備と試作版の凍結

1. ユーザーに「今の未コミットの変更をチェックポイントとしてコミットしてよいか」を聞く。よければ `chore: snapshot before rules v2` でコミット（末尾にシステム指示どおりの `Co-Authored-By` 行）。
2. 試作版を v1.2 のまま凍結する:
   - `src/game/cards.ts`・`engine.ts`・`random.ts`・`storage.ts` を `src/prototype/game/` にコピーする（中身は変えない。相互の import は同じフォルダ内なのでそのまま動く）。
   - `src/VeggieCardGame.tsx` の import を `./game/...` から `./prototype/game/...` に変える。
   - `npm run build` が通ることを確認する。以後 `src/prototype/` は編集しない。
3. これで `src/game/` は v2 専用になる。`app/` は `@engine/*` で `src/game/*` を使う。

## 3. ステージ1: カードデータ v2（`src/game/cards.ts`）

### 型

```ts
export type Level = "easy" | "normal" | "hard";
export type CardType = "seed" | "seedling" | "harvest" | "material" | "pest" | "weather";
export type Family = "ナス科" | "ウリ科" | "シソ科" | "イネ科" | "マメ科" | "アブラナ科" | "キク科" | "セリ科" | "ヒユ科" | "ヒガンバナ科" | "バラ科";
export type Quality = "良" | "優" | "秀";
export type MaterialKind = "cover" | "compost" | "ladybug";
export type EventKind = "aphid" | "cutworm" | "weather";

export type CropDef = {
  id: string;                 // "tomato"
  name: string;               // "トマト"
  kind: "seed" | "seedling";
  family: Family;
  plantMonths: number[];
  growMonths: number;         // 育つまで
  harvestMonths: number[];
  difficulty: number;         // 1〜5
  repeat: boolean;            // くり返し収穫
  harvestPoints: readonly [number, number, number]; // 良・優・秀
  copies: number;
  levels: readonly Level[];   // 入る難易度
  overwinter?: boolean;       // 冬越し野菜（表示用）
};
export type MaterialDef = { id: string; name: string; kind: MaterialKind; guard: boolean; only?: readonly string[]; copies: number; levels: readonly Level[]; effect: string };
export type EventDef = { id: string; name: string; type: "pest" | "weather"; event: EventKind; penalty: number; months: number; copies: number; effect: string };

/** 画面が使う平らなカード型（v1 と同じ考え方。項目は v2 用に入れかえる） */
export type CardDef = {
  id: string; name: string; type: CardType; copies: number; levels: readonly Level[];
  crop?: string; family?: Family;
  plantMonths?: number[]; growMonths?: number; harvestMonths?: number[]; difficulty?: number;
  repeat?: boolean; harvestPoints?: readonly [number, number, number]; companion?: string[]; overwinter?: boolean;
  material?: MaterialKind; guard?: boolean; only?: readonly string[];
  event?: EventKind; penalty?: number; months?: number;
  effect?: string;
};
export type Card = CardDef & { instanceId: string };
```

### データ

- `CROPS`（18種）・`MATERIALS`（8種）・`EVENTS`（5種）・`COMPANIONS`（10組）を、[rules-v2.0.md の10章](rules-v2.0.md#10-カードデータ) の表どおりに書く。値は `tools/rule-lab/config.ts` と同じ。
- ID は v1 と同じものを使い回す（絵や文章の対応づけが楽になる）:
  - 野菜: `tomato` `cucumber` `eggplant` `pepper` `basil` `watermelon` `corn` `edamame` `komatsuna` `lettuce` `turnip` `radish` `carrot` `spinach`、新規 `onion` `broad-bean` `pea` `strawberry`。
  - 種・苗カード: `${id}-seed` または `${id}-seedling`（v1 と同じ。例 `tomato-seedling`、`onion-seedling`、`broad-bean-seed`、`pea-seed`、`strawberry-seedling`）。収穫カード: `${id}-harvest`。
  - 資材: `tunnel` `insect-net`（v1 の autumn-cover の後継）`row-cover`（spring-cover の後継）`mulch` `support-net` `hand-pollination` `compost` `ladybug`。
  - できごと: `aphid` `cutworm` `el-nino` `long-rain` `typhoon`。
- 名前: 種・苗カードは「トマトの苗」「トウモロコシの種」、収穫カードは「トマトの収穫」。
- v1 の `points`（ボーナス点）・`durationMonths`・`harvestPenalty`・`pestPenalty`・`companionPairs` の「ニラ」組は削除する。

### 関数

```ts
export const cardDefs: CardDef[];                       // CROPS から種・苗と収穫の2枚ずつ、MATERIALS, EVENTS から作る
export function cardDefsForLevel(level: Level): CardDef[]; // 山札に入るもの（種・苗、資材、上級ならできごと）。収穫カードは入れない
export function harvestDefsForLevel(level: Level): CardDef[]; // 収穫カード置き場
export function cropDef(name: string): CropDef | undefined;
export function isCompanionCrop(a: string, b: string): boolean;
export function expandDeck(defs: readonly CardDef[]): Card[]; // v1 と同じ
export function formatMonthRanges(months?: readonly number[]): string; // v1 と同じ（3〜5月・9〜10月 の形）

export type LevelDef = { id: Level; name: string; years: number; events: boolean; guaranteedHarvest: boolean; fetchPerMonth: number; ranks: { min: number; name: string }[] };
export const LEVELS: Record<Level, LevelDef>;
// easy:   初級 1年 events:false guaranteed:true  fetch:2 ranks 0/40/55/75
// normal: 中級 2年 events:false guaranteed:false fetch:1 ranks 0/75/105/135
// hard:   上級 3年 events:true  guaranteed:false fetch:1 ranks 0/100/130/165
// 称号名: 見習い農家 / 一人前農家 / 名人農家 / 伝説の農家（ステージ4の実測で確定）
```

### データ検証（`src/game/validation.ts`）

`validateCardDefinitions()` が問題の一覧（文字列配列）を返す。チェック項目:

- ID の重複がない。すべての野菜に種・苗カードと収穫カードが1枚ずつ定義され、枚数が同じ。
- 月は 1〜12、`growMonths >= 1`、`difficulty` は 1〜5、`harvestPoints` は小さい順。
- すべての植えどき `p` について、収穫期間の始まりが `p + growMonths` から1か月以内に来る（2か月以上の空白がない）。
- `COMPANIONS` と `only` に出てくる名前が、どれも `CROPS` にある。
- 各難易度の山札枚数: 初級28・中級62・上級76。置き場: 初級18・中級46・上級46。
- 初級の野菜は トマト・エダマメ・コマツナ・リーフレタス・カブ・ホウレンソウ の6種。

## 4. ステージ2: エンジン v2（`src/game/engine.ts`）

v1 の `engine.ts` は全面的に書き直す（v1 はステージ0で試作版側にコピー済み）。

### 定数

```ts
export const GAME_SCHEMA_VERSION = 5;
export const PLOT_COUNT = 4;
export const LAST_MONTH = 12;
export const STARTING_HAND_SIZE = 5;
export const MONTHLY_DRAW_COUNT = 2;
export const HAND_LIMIT = 7;
```

### 状態

```ts
export type CropSlot = {
  plant: Card;            // 種・苗カード
  plantedTurn: number;
  windowFrom: number;     // 収穫期間の始まり（ターン番号）
  windowTo: number;       // 収穫期間の終わり（ターン番号、この月を含む）
  harvestCard?: Card;     // 置き場から取った収穫カード（ペア）
  material?: Card;        // 資材（1枚まで。たい肥の土づくりもここに入る）
  pests: Card[];          // ついている害虫カード
  renzaku: boolean;       // 連作 −1
  picks: number;          // 成功した収穫の回数
};
export type Plot = { crop?: CropSlot; previous?: Card; soil?: Card };
export type ActiveWeather = { card: Card; penalty: number; untilTurn: number };
export type HarvestRecord = { crop: string; quality: Quality; points: number; year: number; month: number; plotIndex: number; pick: number; die: number; modifier: number };
export type WitherRecord = { crop: string; year: number; month: number; plotIndex: number };
export type LastRoll = { plotIndex: number; crop: string; die: number; modifier: number; total: number; difficulty: number; quality?: Quality; success: boolean; points: number; guaranteed: boolean };

export type GameState = {
  schemaVersion: typeof GAME_SCHEMA_VERSION;
  gameId: string;
  level: Level;
  year: number; years: number; month: number;
  deck: Card[]; hand: Card[]; discard: Card[];
  tray: Card[];               // 収穫カード置き場（使っていない収穫カード）
  plots: Plot[];
  plotActed: boolean[];       // 今月その区画の行動を使ったか
  fetched: number;            // 今月取った収穫カードの枚数
  weather?: ActiveWeather;
  harvests: HarvestRecord[];
  withered: WitherRecord[];
  lastRoll?: LastRoll;
  gameOver: boolean;
  randomState: RandomState;
};
```

v1 の `lockedEvents`・`plotActions`（12か月分の表）・`repeatPenaltyPending`・`soilPrepared`・`effects`・`protectedTurns` はなくなる。画面に出す説明は `getPlotInfo` と遷移イベントから作る。

### 手と遷移

```ts
export type GameMove =
  | { kind: "plant"; cardId: string; plotIndex: number }
  | { kind: "material"; cardId: string; plotIndex: number } // 資材・たい肥・てんとう虫
  | { kind: "take"; plotIndex: number }                     // 収穫カードを置き場から取る
  | { kind: "harvest"; plotIndex: number }                  // 手札のカードは使わない
  | { kind: "discard"; cardId: string };

export type TransitionEvent =
  | { type: "planted"; plotIndex: number; card: Card; windowFrom: number; windowTo: number; renzaku: boolean; soil: boolean }
  | { type: "material"; plotIndex: number; card: Card }
  | { type: "soil"; plotIndex: number; card: Card }
  | { type: "ladybug"; plotIndex: number; card: Card; removed: Card[] }
  | { type: "took"; plotIndex: number; card: Card }
  | { type: "harvest"; plotIndex: number; roll: LastRoll; breakdown: HarvestModifierBreakdown; record?: HarvestRecord; cleared: boolean; repeat: boolean; windowTo: number }
  | { type: "discarded"; card: Card }
  | { type: "drawn"; card: Card }
  | { type: "pest"; card: Card; plotIndex: number; blockedBy?: Card }
  | { type: "pestNoTarget"; card: Card }
  | { type: "weather"; card: Card; replaced?: Card }
  | { type: "weatherEnded"; card: Card }
  | { type: "finished"; plotIndex: number; crop: string; picks: number }  // 期間終了で片付け（1回以上成功）
  | { type: "withered"; plotIndex: number; crop: string }               // 期間終了で片付け（成功0回）
  | { type: "reshuffled"; count: number }
  | { type: "newYear"; year: number }
  | { type: "gameOver"; score: number };

export type GameTransition = { state: GameState; messages: string[]; events: TransitionEvent[]; error?: string };
```

画面は `messages` の文字列を解析しない（v1 の `startsWith` 判定はやめる）。ログ表示用に `messages` は残す。

### 公開する関数

| 関数 | 役割 |
| --- | --- |
| `createGame({ seed, gameId?, level? })` | 山札を混ぜ、はじめの手札（ルール11章の10）と置き場を作る。1年目1月から |
| `currentTurn(state)` / `lastTurn(state)` / `monthOfTurn(turn)` / `yearOfTurn(turn)` | ターン番号の変換 |
| `harvestWindow(def, plantedTurn, lastTurn)` | ルール11章の2。`{ from, to } \| undefined` |
| `getLegalMoves(state)` | 今できるすべての手（`discard` は手札の全カード） |
| `getMovesForCard(state, cardId)` | そのカードの手（植える・資材） |
| `getMoveError(state, move)` | できない理由（日本語、下の「理由の文言」） |
| `getCardAvailability(state, cardId)` | `{ playable, message }`。手札の表示用 |
| `getPlotInfo(state, plotIndex)` | 区画の表示用まとめ（下記） |
| `applyGameMove(state, move)` | 手を適用して `GameTransition` を返す |
| `advanceMonth(state)` | 月のおわり〜次の月のはじめ（ルール11章の12）。手札が8枚以上ならエラー |
| `handOverflow(state)` | `max(0, hand.length - HAND_LIMIT)` |
| `getHarvestModifierBreakdown(state, plotIndex)` | 補正の内訳 |
| `getHarvestOdds(state, plotIndex)` | `{ success, 秀, 優, 良, fail }`（6通りを数えて割る。初級は success=1） |
| `qualityFromMargin(margin)` | 3以上=秀、2=優、1=良、0以下=undefined |
| `scoreGame(state)` | 収穫記録の点数の合計 |
| `ranksFor(level)` / `evaluateScore(total, level)` | `LEVELS[level].ranks` から |
| `plotActionUsed(state, plotIndex)` | `plotActed[plotIndex]` |

```ts
export type HarvestModifierBreakdown = {
  companion: { value: number; with: string[] };   // 0 か +1
  material: { value: number; name?: string };     // 0 か +1
  pests: { value: number; names: string[] };      // −枚数
  renzaku: { value: number };                     // 0 か −1
  weather: { value: number; name?: string };      // 0, −1, −2
  total: number;
};

export type PlotInfo = {
  plotIndex: number;
  acted: boolean;
  previous?: { crop: string; family: Family };    // 前作
  soil: boolean;                                  // たい肥で土づくり済み
  crop?: {
    name: string; family: Family; kind: "seed" | "seedling"; repeat: boolean; difficulty: number;
    plantedTurn: number; windowFrom: number; windowTo: number;
    stage: "sprout" | "growing" | "ready" | "lastChance"; // 植えた月 / 期間前 / 期間中 / 期間の最後の月
    monthsToWindow: number;                       // 期間中なら0
    windowLabel: string;                          // "7〜9月"、年をまたぐ・複数年なら "2年目 5〜6月"
    harvestCard?: Card; material?: Card; pests: Card[]; renzaku: boolean; picks: number;
  };
  take: { ok: boolean; reason?: string };         // 収穫カードを取れるか
  harvest: { ok: boolean; reason?: string; odds?: HarvestOdds; breakdown?: HarvestModifierBreakdown };
};
```

### 理由の文言（画面にそのまま出す）

| 場面 | 文言 |
| --- | --- |
| 植えどきでない | `植えどきは4〜5月`（`formatMonthRanges`） |
| 空き区画がない | `空いている区画がない` |
| 区画の行動を使った | `この区画は今月もう使った` |
| 収穫期間が来ない | `ゲームが終わるまでに収穫期間が来ない` |
| 資材の対象なし | `育てている野菜がない` |
| 資材がもうある | `資材はもうついている` |
| 使える野菜が限られる | `支柱ネットはトマト・キュウリ・ナス・ピーマン・エンドウ・ソラマメだけ` |
| たい肥 | `空いている区画にだけ使える（土づくり）` / `もう土づくりしてある` |
| てんとう虫 | `害虫がついた野菜がない` |
| 収穫カードの上限 | `今月はもう取った（来月また取れる）`（初級は `今月はもう2枚取った`） |
| 収穫カードがある | `収穫カードはもうある` |
| 収穫カードがない | `収穫カードがまだない（置き場から取ろう）` |
| 収穫期間の前 | `収穫期間は7〜9月（あと2か月）` |
| 手札が多い | `手札は7枚まで。あと1枚すてよう` |

### 実装の要点

- `createGame`: `cardDefsForLevel(level)` を `expandDeck` して `instanceId` に `gameId` を前置き → `shuffleWithState` → はじめの手札（最初のホウレンソウ＋できごと以外の上から4枚、飛ばしたできごとは元の位置）。置き場は `harvestDefsForLevel(level)` を展開したもの。1月は引かない。
- 植える: 窓を計算 → `renzaku = !soil && previous?.family === family` → 土があれば `material = soil` → 前作カードを捨て札へ → `plotActed = true`。
- 収穫カードを取る: 置き場から同じ野菜の収穫カードを1枚移す。`fetched += 1`。区画の行動は使わない。
- 資材: `cover` は野菜の上へ、`compost` は空き区画の `soil` へ、`ladybug` は害虫を全部捨て札へ（てんとう虫も捨て札）。どれも `plotActed = true`。
- 収穫: `nextRandom` で 1〜6 → 補正を足す → 品質 → 点数 → 記録。ふつうの野菜は成功で片付け（植物カードは `previous` へ、資材・害虫は捨て札、収穫カードは置き場へ）。くり返し収穫は残す。`plotActed = true`、`lastRoll` を更新。
- 月のおわり: ルール11章の12の順番。片付けた野菜は `previous` に入れ、成功0回なら `withered` に記録。
- 引く: 1枚ずつ。できごとは `resolveEvent`（ルール11章の7・8）。山札が空なら捨て札を混ぜる（11章の9）。
- 片付けの処理（収穫完了・期間終了・枯れ）は1つの関数 `clearCrop(state, plotIndex)` にまとめる。

### 保存（`src/game/storage.ts`）

- キーは `GAME_SCHEMA_VERSION` 入りのまま（v5 になるので v4 の保存は自然に読まれなくなる）。
- 読み込み時の形チェックを v2 の状態に合わせる（`tray`・`plotActed`・`fetched`・`withered`・区画の形・`years` と `level` の整合）。合わなければ `undefined`。

## 5. ステージ3: テスト（`src/game/engine.test.ts`）

既存のテストの書き方（`tsx` で実行する自前の検査）に合わせて全面的に書き直す。最低限のケース:

1. データ検証が空配列。山札と置き場の枚数（初級28/18、中級62/46、上級76/46）。
2. はじめの手札: 5枚、ホウレンソウを含む、できごとなし。同じ seed なら同じ手札。
3. 1年目1月は引かない。`advanceMonth` で2枚引く。
4. 収穫期間: ルール10章の早見表を全部テストする（`harvestWindow` を直接）。中級2年目10月に冬越し野菜が植えられない。
5. 連作: トマトのあとにナス → −1。たい肥の土づくりのあと → 連作なし・資材+1。たい肥はその月その区画で植えられない。
6. 収穫カード: 育てている野菜にだけ取れる。月1枚（初級2枚）。区画の行動を使わない（取ってすぐ収穫できる）。野菜が片付くと置き場に戻る。
7. 収穫: 期間外・カードなし・行動済みでは不可。差1/2/3以上で良/優/秀、点数はカードの表。初級は失敗でも良。
8. くり返し収穫: 成功後も残り、次の月にまた収穫できる。期間の終わりに片付け、`withered` にならない。
9. 枯れ: 期間の終わりまで成功0回なら `withered` に記録し、遷移イベント `withered` が出る。
10. 資材: +1、1枚まで、`only` の制限、くり返し収穫で毎回効く、片付けで捨て札へ。
11. 害虫（上級）: アブラムシは難しさ最大（同点は上の区画）、ネキリムシは最新の植え付け。虫よけで防ぐと資材と害虫が捨て札へ。てんとう虫で除去。対象なしは何も起きない。
12. 天気: 2か月の天気は引いた月と次の月に −1、台風は今月 −2、新しい天気で入れかわる、期限で捨て札へ。
13. 手札上限: 8枚以上で `advanceMonth` がエラー、捨てれば進める。
14. 山札切れ: 捨て札を混ぜ直す。畑・前作・置き場・有効な天気のカードは混ぜない。
15. ゲーム終了: 最後の年の12月のあと `gameOver`。合計点＝記録の合計。称号の境目。
16. 再現性: 同じ seed と同じ手の列なら `JSON.stringify` が一致。
17. 保存: 保存→読み込みで同じ状態。schema 4 の形は読まれない。
18. シミュレーター: 3難易度×3方針を各20ゲーム回してエラーなし、値が有限。

固定の手順を作りたいときは、テスト内で状態を直接組み立ててよい（`createGame` のあとに `hand`・`plots`・`month` を書きかえる）。

## 6. ステージ4: シミュレーター v2 と称号ライン

- `src/game/simulator.ts` を書き直し、`tools/rule-lab/veglab.ts` の3方針をエンジンの上に移す:
  - `smart`: 収穫カードを取る順番（待つと損が大きい野菜から）、植える価値（期待点 − 区画を使う月のコスト、収穫カードが間に合うか、相性のとなり）、収穫するか待つか、資材の価値、空き区画へのたい肥、上限時に何を捨てるか。
  - `naive`: 取れる収穫カードから取る → 区画ごとに「収穫できれば収穫、資材が使えれば使う、植えられれば植える、空いていればたい肥」→ あふれた分は最後のカードから捨てる。
  - `random`: `discard` 以外の合法手からでたらめに選ぶ（あふれたときだけでたらめに捨てる）。
  - 方針の乱数はゲームとは別の `RandomState` を使う。
- `AiStyle = "smart" | "naive" | "random"`。集計: 平均・標準偏差・p05/p10/p25/中央値/p75/p90/p95、1年あたりの植え付け・収穫・判定・資材・捨て札、枯れ（カードなし／全部失敗）の割合、何もしない月の割合、区画の使用率、野菜ごとの引いた数・植えた数・使用率・点数。
- `src/game/simulate-cli.ts`: `npm run simulate -- --games=2000 --seed=1 --level=normal --ai=smart`（`--json` で JSON 出力）。
- 試算モデルとの比較（各2,000ゲーム）。平均点が下の表から ±10% を超えてずれたら、数値をいじる前にルールの解釈のちがいを探す:

| 難易度 | smart | naive | random |
| --- | --- | --- | --- |
| 初級 | 55.9 | 53.9 | 49.3 |
| 中級 | 105.8 | 98.3 | 90.8 |
| 上級 | 130.4 | 122.9 | 114.8 |

- 称号ラインの確定: 一人前＝naive の p10、名人＝smart の中央値、伝説＝smart の p95 を5点きざみに丸めて `LEVELS[*].ranks` に入れ、`docs/rules-v2.0.md` の8章と14章を実測値に更新する。

## 7. ステージ5: アプリの状態（`app/src/lib/store.ts`・`view.ts`）

### store.ts

- `play(move)`: 手札のカードを必要としない手（`take`・`harvest`）も扱う（v1 の「手札にカードがなければ何もしない」をやめる）。
- 収穫のオーバーレイは、遷移イベント `harvest` から作る（出目・内訳・品質・点数・`cleared`・`repeat`・`windowTo`）。出目はエンジンが決めたもので、サイコロを止める演出はそれを見せるだけ。
- `endMonth`: `handOverflow > 0` なら進めずに `discardPrompt: { need }` を出す。捨て終わったら `advanceMonth`。
- 月替わりのオーバーレイは遷移イベント（`drawn`・`pest`・`pestNoTarget`・`weather`・`weatherEnded`・`finished`・`reshuffled`・`newYear`）から作る。枯れのオーバーレイは `withered` から作る。
- 新しいゲームのログ: 「1月。ホウレンソウの種は2月に植えられるよ。」

### view.ts

- `sortHand`: 使えるカード → 待つカード。できごと・収穫カードは手札に来ないので、その分岐は消す。
- `targetsForCard`: 植える／資材（ラベル: 「ここに植える」「ここに使う」「土づくり」「害虫をとる」）。
- `plotStage`: `getPlotInfo().crop.stage` をそのまま使う（独自の月判定はしない）。
- `coachMessage` の優先順: ①選択中のカードの案内 ②収穫できる区画がある「収穫どき！」 ③収穫カードがない野菜があり取れる「置き場から収穫カードを取ろう」 ④使えるカードがある ⑤手札が8枚以上「月のおわりに7枚まで減らすよ」 ⑥1月「1月は計画の月。たい肥で土づくりもできるよ」 ⑦それ以外「次の月へ」。
- `rankProgress(score, level)`（年数ではなく難易度で）。
- 「次の月へ」を光らせる条件: `getLegalMoves` から `discard` を除いた手が0。

## 8. ステージ6: アプリの画面

### 区画（`PlotBed.tsx`）

- 空き区画: 「前作: トマト（ナス科）」、土づくり済みなら「たい肥 +1・連作なし」。
- 育てている区画:
  - 野菜の絵（`stage` で芽・育ち中・収穫どき）、名前、「収穫期間 7〜9月」または「あと2か月」。`lastChance` なら「今月が最後」。
  - ペアの表示: 小さな種・苗カードと、収穫カードの枠。カードがなければ点線の枠に「収穫カードをとる」ボタン（取れないときは理由）。
  - バッジ: 資材 +1（名前）、害虫 −1（名前）、連作 −1、相性 +1（相手の名前）。色だけに頼らず文字で書く。
  - 「収穫する（成功 67%）」ボタン。押すと内訳つきの確認 → サイコロ（ユーザーが止める）→ 結果。
- タップでもキーボードでも操作できる（ボタンにする）。ドラッグは手札から区画へ（植える・資材）のまま。

### 新しい部品

- `TraySheet.tsx`（収穫カード置き場）: 野菜ごとに「置き場の枚数／畑で使用中」、今月あと何枚取れるか。区画のボタンからも取れるので、ここは一覧と説明が主。
- `DiscardSheet.tsx`（手札の上限）: 「手札は7枚まで。あと N 枚すてよう」。カードごとに次に植えられる月を表示。選んで確定。

### 既存の部品

- `GameScreen.tsx`: 上部に天気のお知らせ（「長雨 −1・あと1か月」）、置き場のボタン（「収穫カード あと1枚」）、手札から事件カードの扱いを削除、「次の月へ」の光り方を上の条件に。
- `Cards.tsx`: カード面を4種類に。種・苗（植えどき・育つまで・とりどき・難しさ・くり返し・相性・科）、収穫（とりどき・「4で良 4点／5で優 6点／6以上で秀 8点」の表・くり返し）、資材（効果・虫よけ・使える野菜）、できごと（効果）。小さいカード（区画・置き場用）も。
- `HarvestOverlay.tsx`: ペアのカード、内訳、結果。くり返し収穫なら「また来月もとれるよ（〜9月まで）」、ふつうの野菜なら「収穫完了！畑を片付けたよ」。
- `MonthOverlay.tsx`: 引いたカード、できごと（「アブラムシがナス（区画2）についた −1」「トンネルが守ってくれた」「長雨: 今月と来月 −1」）。
- `WitherOverlay.tsx`: 文面だけ v2 に（「収穫期間が終わってしまった」）。
- `Panels.tsx`: 収穫箱の一覧（野菜・品質・点数・何回目・年月）。

## 9. ステージ7: コンテンツ

- 絵（`app/src/art/`）: タマネギ・ソラマメ・エンドウ・イチゴの SVG を既存のタッチで追加（`CropKey`、形、支柱のある野菜の集合にエンドウ・ソラマメ）。資材の絵は防虫ネット・べたがけ（春秋の覆いの後継）を確認・改名。共有グラデーションは `defs.tsx` に。
- 文章（`app/src/content/cardInfo.ts`）: 18種すべてに、**種・苗カード用**（植え方・時期・育つまでの目安日数・育て方のヒント）と **収穫カード用**（とり方のコツ・食べ方や保存・学べるポイント）を分けて書く。科の補足（「ヒガンバナ科（ネギのなかま）」など）。時期は「一般地の目安」と明記。ルールの数値は書かない（数値はカードデータから表示する）。
- 図鑑（`CardBook.tsx`）: 野菜はペア（種・苗＋収穫）で見せる。新しい4種、資材8種、できごと5種。左右の矢印とフリックは今のまま。
- 遊び方（`GuideOverlay.tsx`）: ①目的 ②ペアと収穫カード置き場 ③1か月の流れ ④植える（植えどき・育つまで・とりどき）⑤収穫（サイコロと補正、点数）⑥くり返し収穫と冬越し野菜 ⑦資材・連作・相性 ⑧上級のできごと。
- タイトル（`TitleScreen.tsx`）: 難易度の説明（初級: 6種類・必ず収穫・収穫カード月2枚／中級: 18種類・2年／上級: できごとあり・3年）。
- リザルト（`ResultScreen.tsx`）: `ranksFor(level)` の称号、収穫回数、秀・優・良の数、枯れた数、いちばん点をくれた野菜。

## 10. ステージ8: 保存とランキングの分離

- `app/src/lib/persistence.ts`: 保存キーは schema 5 で自動的に別になる。端末内の記録 `PROFILE_KEY` を `yasai-app.profile.v2` にする（v1 の記録とまぜない）。古いキーは消さずに放置してよい。
- `app/src/lib/ranking.ts`: 共有の `scores2/<userId>` と非公開の `data/users/<userId>/records2` を使う（項目は v1 と同じ: 難易度ごとのベスト点・日時・3文字の名前）。
- ランキング画面に「ルールが新しくなったので、ランキングは v2 から」と小さく書く。
- Artifact の公開時に宣言する capabilities: `db.rules` に `{path: "scores2", read: "view", write: "admin"}` と `{path: "scores2/{self}", write: "interact"}` を加える（v1 の `scores` の規則は残してよい）。`user` は id だけ（`{}`。`profile` スコープは使わない）。

## 11. ステージ9: 文書

- `AGENTS.md`: 本番版の節（ルール v2、`GAME_SCHEMA_VERSION` 5、`LEVELS` の `fetchPerMonth`・`ranks`、ランキングの `scores2`/`records2`、`tools/rule-lab/`、試作版の凍結場所 `src/prototype/game/`）。「企画ルールと現行PoCの差」の表の栽培期間・できごと・季節表示の行を v2 に合わせる。
- `README.md`: 遊び方の要約を v2 に。
- `docs/rules-v1.0-production.md`: 冒頭に「v2.0 で置き換え」と書く。
- `docs/rules-v2.0.md`: ステージ4の実測値と確定した称号ラインを反映。

## 12. ステージ10: 総合確認

1. `npm run check`（テスト＋試作版ビルド＋本番版ビルド）。
2. `npm run simulate` で3難易度×3方針（各2,000ゲーム、seed 1）。結果を `docs/rules-v2.0.md` の14章に記録。
3. ブラウザ（`.claude/launch.json` の `app`、ポート5180）で、スマホ幅 390×844 と PC 幅:
   - 初級を1年最後まで（収穫カードを月2枚取る、必ず成功、くり返し収穫のトマト）。
   - 中級を2年目の秋まで（冬越し野菜を植えて翌年収穫、2年目の秋は冬越し野菜が植えられない理由が出る）。
   - 上級でできごと（害虫・虫よけで防ぐ・てんとう虫・天気）。
   - 手札の上限ダイアログ、たい肥の土づくり、連作の表示、枯れの演出、リザルトの称号、図鑑、遊び方。
   - コンソールにエラーがない。
4. `npm run build:artifact` が通る。

## 13. 受け入れ条件

- ルール文書・カードの文面・画面の表示・エンジンの効果が一致している。
- 画面とシミュレーターが同じエンジンを使い、同じ seed と同じ手なら同じ結果になる。
- 13章までのテストが通り、`npm run check` が通る。
- シミュレーターの平均点が試算モデルの ±10% 以内。smart と naive の「カードがなくて枯れた」割合が1%未満。
- 称号ラインが実測で確定し、文書に記録されている。
- スマホ幅で、横スクロールなしに現在の月・天気・畑4区画・手札・主要ボタンが使える。
- v1 の保存・ランキング・端末内の記録とまざらない。
- 試作版（ルートの `npm run build`）がそのまま動く。

## 14. ステージ11: Artifact の更新

- ユーザーに「v2 を公開中の Artifact に出してよいか（ランキングは v2 で新しく始まる）」を確認してから。
- `npm run build:artifact` → 既存の Artifact を `list_artifacts` で探し、`app/dist-artifact/yasai-card-game.html` を新しい版として公開（その前に Artifact の `guide` を読む）。capabilities は10章のとおり。

## 15. 落とし穴

- 収穫期間・天気の期限・植えた時期は、必ずターン番号（年をまたぐ）で扱う。月だけで比べない。
- 収穫カードの実体（`instanceId`）は置き場と畑を行き来しても同じものを使う。
- 1年目の1月は引かない。2年目以降の1月は引く。
- 初級の成功率は常に100%として表示する。
- 補正の内訳には天気も入れる。相性は2つあっても+1まで。
- `getLegalMoves` には `discard` が常に入るので、AI や「次の月へ」の判定では除いて数える。
- 害虫は野菜の上に残るので、畑の野菜が片付くときに捨て札へ送り忘れない。
- 前作カードは次の植え付けまで区画に残る（捨て札にも山札にも入らない）。
- `tools/rule-lab/` はルートの `tsconfig.json`（`include: ["src"]`）の外なので、ビルドに入らない。アプリから import しない。
