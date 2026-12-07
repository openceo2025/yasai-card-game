# rule-lab（ルール v2.0 の試算モデル）

ルール v2.0 の数値（点数・枚数・取れる収穫カードの枚数・称号ライン）を決めるために作った、小さな試算モデル。本物のエンジン（`src/game/`）とは別物で、アプリからは使わない。ルートの `tsconfig.json` は `src` だけが対象なので、ビルドにも入らない。

## ファイル

- `config.ts`: 野菜・相性・資材・できごと・難易度のデータ。[docs/rules-v2.0.md](../../docs/rules-v2.0.md) の10章と同じ値。
- `veglab.ts`: ルールのモデルと3つの方針（smart＝先を考えて植える、naive＝使えるものから置く、random＝でたらめ）、集計。
- `report.py`: 結果の表示。
- `results/v2.0-2026-12-08.json`: 確定版の結果（3難易度×3方針×2,000ゲーム）。

## 使い方（リポジトリのルートで）

```powershell
npx tsx tools/rule-lab/veglab.ts 2000 > out.json
```

```powershell
python tools/rule-lab/report.py out.json brief
```

3つ目以降の引数で値を一時的に上書きできる:

- `easy,normal` のように難易度をしぼる（2つ目の引数）
- `points.トマト=5,7,9`（良・優・秀の点数）
- `fetch.easy=1`（1か月に取れる収穫カードの枚数）
- `only=smart,naive`（方針をしぼる）
- `rent=0.8`、`support=0.5` など `SETTINGS` の数値

例:

```powershell
npx tsx tools/rule-lab/veglab.ts 1000 normal only=smart points.スイカ=12,14,16
```

## エンジンとのちがい（結果にはほぼ影響しない）

- アブラムシの同点時: モデルは「早く植えた野菜」、ルールとエンジンは「上の区画」。
- 片付けた野菜の種・苗カード: モデルはすぐ捨て札へ、ルールとエンジンは次に植えるまで「前作」として区画に残す。
- 天気カード: モデルは引いたときに捨て札へ、ルールとエンジンは期限が来たら捨て札へ。
- どれも山札の混ぜ直し（試算では一度も起きない）にしか関係しない。

エンジンの実装後は、数値の確認は `npm run simulate` で行う。モデルとエンジンの平均点が10%以上ずれたら、ルールの解釈のずれを探す手がかりにする。
