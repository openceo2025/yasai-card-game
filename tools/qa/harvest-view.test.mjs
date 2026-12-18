// Test the production UI's advice against the same engine that will commit the move.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { register } from "tsx/esm/api";
const unregister = register({tsconfig: fileURLToPath(new URL("../../app/tsconfig.json", import.meta.url))});
const { targetsForCard, finalHarvests, nextUseLabel } = await import("../../app/src/lib/view.ts");
const { cardDefs } = await import("../../src/game/cards.ts");
const { createGame, applyGameMove, getPlotInfo } = await import("../../src/game/engine.ts");
const supply = (id) => ({...cardDefs.find(c => c.id === id), instanceId: "test-" + id});
const patch = (id, from, to, taken = false) => ({
  plant: supply(id), plantedTurn: 2, windowFrom: from, windowTo: to, pests: [], renzaku: false, picks: 0,
  ...(taken ? {harvestCard: supply(id.replace(/-(seed|seedling)$/, "-harvest"))} : {}),
});
const g = createGame({seed: 7, gameId: "view-test", level:"normal"});
g.month = 3;
const turnip = supply("turnip-seed");
g.hand = [turnip]; g.plots[1].crop = patch("spinach-seed",4,5);
g.plots[2].previous = supply("komatsuna-seed");
g.plots[3].soil = supply("compost");
g.plots[3].previous = supply("komatsuna-seed");
const before = JSON.stringify(g);
const targets = targetsForCard(g, turnip.instanceId);
assert.equal(JSON.stringify(g), before, "preview spent RNG or changed a card");
assert.match(targets.get(0).preview, /相性\+1（ホウレンソウ）/);
assert.match(targets.get(2).preview, /連作−1/);
assert.match(targets.get(3).preview, /土づくり\+1/);
assert.doesNotMatch(targets.get(3).preview, /連作−1/);
assert.equal(targets.has(1), false);
for (const [i, {move,preview}] of targets) {
  const next = applyGameMove(g,move);
  assert.equal(next.error, undefined);
  assert.ok(preview.includes(getPlotInfo(next.state,i).crop.windowLabel));
}
const guide = createGame({seed:8,gameId:"last-chance",level:"normal"});
guide.month=5; guide.plots[1].crop=patch("spinach-seed",4,5);
assert.deepEqual(finalHarvests(guide), ["区画2のホウレンソウ（先に収穫カードを取る）"]);
guide.fetched=1; assert.deepEqual(finalHarvests(guide),[]);
guide.plots[1].crop.harvestCard=supply("spinach-harvest"); assert.deepEqual(finalHarvests(guide),["区画2のホウレンソウ"]);
guide.plotActed[1]=true; assert.deepEqual(finalHarvests(guide),[]);
guide.year=2; guide.month=8;
const onion=supply("onion-seedling"); guide.hand=[onion]; assert.match(nextUseLabel(guide,onion),/間に合わない/);
guide.year=1; assert.match(nextUseLabel(guide,onion),/10月（2か月後）/);
await unregister();
console.log("✓ 畑の事前表示・収穫の取り逃し・年越しの捨て札ヒント");
