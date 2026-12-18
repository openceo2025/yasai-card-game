import { isPlantCard, materialHarvestBonus, LEVELS, type Card, type CardType, type Level } from "@engine/cards";
import {
  applyGameMove,
  getCardAvailability,
  getHarvestModifierBreakdown,
  currentTurn,
  harvestWindow,
  lastTurn,
  getLegalMoves,
  getMovesForCard,
  getPlotInfo,
  handOverflow,
  HAND_LIMIT,
  LAST_MONTH,
  ranksFor,
  type GameMove,
  type GameState,
  type PlotStage as EngineStage,
} from "@engine/engine";
import type { GrowthStage } from "../art/crops";

export const typeLabel: Record<CardType, string> = {
  seed: "種",
  seedling: "苗",
  harvest: "収穫",
  pest: "害虫",
  weather: "天気",
  material: "資材",
};

export type RankProgress = { tier: number; name: string; nextName?: string; nextAt?: number; toNext: number; progress: number };

export function rankProgress(score: number, level: Level): RankProgress {
  const ranks = ranksFor(level);
  let tier = 0;
  ranks.forEach((rank, index) => {
    if (score >= rank.min) tier = index;
  });
  const current = ranks[tier];
  const next = ranks[tier + 1];
  if (!next) return { tier, name: current.name, toNext: 0, progress: 1 };
  return {
    tier,
    name: current.name,
    nextName: next.name,
    nextAt: next.min,
    toNext: next.min - score,
    progress: (score - current.min) / (next.min - current.min),
  };
}

/** The picture to draw for a plot's vegetable (the engine decides the stage). */
export function growthArt(stage: EngineStage): GrowthStage {
  return stage === "sprout" ? "sprout" : stage === "growing" ? "young" : "ready";
}

/** "2年目 5月" for multi-year games, "5月" otherwise. */
export function whenLabel(month: number, year: number | undefined, years: number): string {
  return years > 1 && year ? `${year}年目 ${month}月` : `${month}月`;
}

const typeOrder: Record<CardType, number> = { seedling: 0, seed: 0, material: 1, harvest: 2, pest: 3, weather: 3 };

/** Playable cards first, then waiting cards. */
export function sortHand(state: GameState): { card: Card; playable: boolean; message: string }[] {
  return state.hand
    .map((card) => {
      const availability = getCardAvailability(state, card.instanceId);
      return { card, playable: availability.playable, message: availability.message };
    })
    .sort(
      (a, b) =>
        Number(b.playable) - Number(a.playable) || typeOrder[a.card.type] - typeOrder[b.card.type] || a.card.name.localeCompare(b.card.name, "ja"),
    );
}

export type PlotTarget = { move: GameMove; label: string; preview?: string };

/** What the selected card would do on each plot, so the field can light up valid targets. */
export function targetsForCard(state: GameState, cardId: string | undefined): Map<number, PlotTarget> {
  const targets = new Map<number, PlotTarget>();
  if (!cardId) return targets;
  const card = state.hand.find((item) => item.instanceId === cardId);
  for (const move of getMovesForCard(state, cardId)) {
    if (move.kind !== "plant" && move.kind !== "material") continue;
    const label =
      move.kind === "plant" ? "ここに植える" : card?.material === "compost" ? "土づくり" : card?.material === "ladybug" ? "害虫をとる" : "ここに使う";
    // Preview the same deterministic transition the real button commits. Never roll dice or mutate the game.
    let preview: string | undefined;
    if (move.kind === "plant") {
      const next = applyGameMove(state, move).state;
      const crop = getPlotInfo(next, move.plotIndex).crop!;
      const effects = getHarvestModifierBreakdown(next, move.plotIndex);
      preview = [
        `収穫は${crop.windowLabel}`,
        effects.companion.value ? `相性+1（${[...new Set(effects.companion.with)].join("・")}）` : "",
        effects.renzaku.value ? "連作−1" : "",
        effects.material.value ? `土づくり+${effects.material.value}` : "",
      ].filter(Boolean).join(" ／ ");
    } else if (card?.material === "cover") {
      preview = `収穫+${materialHarvestBonus(card, state.plots[move.plotIndex].crop?.picks)} ／ ${card.guard ? "虫よけあり" : "虫よけなし"}`;
    }
    targets.set(move.plotIndex, { move, label, preview });
  }
  return targets;
}

export function playableCount(state: GameState): number {
  return state.hand.filter((card) => getCardAvailability(state, card.instanceId).playable).length;
}

/** Plots where the harvest roll can be made right now. */
export function harvestablePlots(state: GameState): number[] {
  return state.plots.flatMap((_, index) => (getPlotInfo(state, index).harvest.ok ? [index] : []));
}

/** Plots that can take their harvest card from the tray right now. */
export function takeablePlots(state: GameState): number[] {
  return state.plots.flatMap((_, index) => (getPlotInfo(state, index).take.ok ? [index] : []));
}

/** Moves other than discarding: when there are none, the month is done. */
export function remainingMoves(state: GameState): number {
  return getLegalMoves(state).filter((move) => move.kind !== "discard").length;
}

/** Last-chance harvests the player can still actually make (possibly after taking the card). */
export function finalHarvests(state: GameState): string[] {
  return state.plots.flatMap((_, index) => {
    const info = getPlotInfo(state, index);
    if (info.crop?.stage !== "lastChance" || info.acted) return [];
    if (info.harvest.ok) return [`区画${index + 1}の${info.crop.name}`];
    if (info.take.ok) return [`区画${index + 1}の${info.crop.name}（先に収穫カードを取る）`];
    return [];
  });
}

/** Harvest cards the player may still take this month. */
export function takesLeft(state: GameState): number {
  return Math.max(0, LEVELS[state.level].fetchPerMonth - state.fetched);
}

export type Coach = { text: string; mood: "happy" | "joy" | "worried" | "surprised" };

export function coachMessage(state: GameState, selected: Card | undefined, targets: Map<number, PlotTarget>): Coach {
  if (selected) {
    if (targets.size === 0) return { text: `${getCardAvailability(state, selected.instanceId).message}。いまは使えないよ。`, mood: "worried" };
    if (selected.material === "compost") return { text: "空いている区画に使うと土づくり。次に植える野菜が+1で、連作にもならないよ。", mood: "happy" };
    if (selected.material === "ladybug") return { text: "害虫がついた野菜の区画をタップしよう。", mood: "happy" };
    if (selected.type === "material") return { text: materialHarvestBonus(selected) === 2 ? "光っている区画を選ぼう。初収穫までは+2、2回目からは+1だよ。" : "使う区画をタップしよう。収穫が+1になるよ。", mood: "happy" };
    return { text: "光っている区画をタップして植えよう。", mood: "happy" };
  }
  const harvestable = harvestablePlots(state);
  if (harvestable.length) return { text: "収穫どき！区画の「収穫する」ボタンでサイコロをふろう。", mood: "joy" };
  if (takeablePlots(state).length) return { text: "置き場から収穫カードを取ろう。野菜とペアにすると収穫できるよ。", mood: "happy" };
  const count = playableCount(state);
  if (count > 0) return { text: `今使えるカードが${count}枚あるよ。光っているカードをタップ！`, mood: "happy" };
  if (handOverflow(state) > 0) return { text: `手札は${HAND_LIMIT}枚まで。月のおわりに${HAND_LIMIT}枚まで減らすよ。`, mood: "worried" };
  if (state.month === 1) return { text: "1月は計画の月。たい肥で土づくりもできるよ。", mood: "happy" };
  if (state.month === LAST_MONTH && state.year === state.years) return { text: "これで最後の月。「畑づくりをしめくくる」で結果を見よう。", mood: "joy" };
  if (state.month === LAST_MONTH) return { text: `今年の畑はここまで。「${state.year + 1}年目へ」で新しい年をはじめよう。`, mood: "happy" };
  return { text: "今月できることはおしまい。「次の月へ」で2枚引こう。", mood: "happy" };
}

/** Short note for the discard sheet: when this card can next be used. */
export function nextUseLabel(state: GameState, card: Card): string {
  if (!isPlantCard(card)) return getCardAvailability(state, card.instanceId).message;
  if (card.plantMonths?.includes(state.month)) return getCardAvailability(state, card.instanceId).message;
  const now = currentTurn(state), end = lastTurn(state);
  for (let offset = 1; offset <= 12 && now + offset <= end; offset += 1) {
    const month = ((state.month - 1 + offset) % 12) + 1;
    if (card.plantMonths?.includes(month) && harvestWindow(card, now + offset, end)) return `次の植えどきは${month}月（${offset}か月後）`;
  }
  return "今回はもう収穫に間に合わない";
}

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
