import type { Card, CardType } from "@engine/cards";
import {
  getCardAvailability,
  getHarvestOdds,
  getMovesForCard,
  plotActionUsed,
  currentTurn,
  ranksFor,
  type CropSlot,
  type GameMove,
  type GameState,
} from "@engine/engine";
import type { GrowthStage } from "../art/crops";

export const typeLabel: Record<CardType, string> = {
  seed: "種",
  seedling: "苗",
  harvest: "収穫",
  pest: "病害虫",
  weather: "天候",
  material: "資材",
};

export type RankProgress = { tier: number; name: string; nextName?: string; nextAt?: number; toNext: number; progress: number };

export function rankProgress(score: number, years = 1): RankProgress {
  const ranks = ranksFor(years);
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

export type PlotStage = GrowthStage | "harvested" | "empty";

export function plotStage(crop: CropSlot | undefined, game: Pick<GameState, "year" | "month">): PlotStage {
  if (!crop || crop.harvested) return "empty";
  if (crop.plant.harvestMonths?.includes(game.month)) return "ready";
  return currentTurn(game) - (crop.plantedTurn ?? crop.plantedMonth) <= 0 ? "sprout" : "young";
}

/** "2年目 5月" for multi-year games, "5月" otherwise. */
export function whenLabel(month: number, year: number | undefined, years: number): string {
  return years > 1 && year ? `${year}年目 ${month}月` : `${month}月`;
}

export function isEvent(card: Pick<Card, "type">): boolean {
  return card.type === "pest" || card.type === "weather";
}

const typeOrder: Record<CardType, number> = { harvest: 0, seedling: 1, seed: 1, material: 2, pest: 4, weather: 4 };

/** Playable cards first, then waiting cards, then active events at the end. */
export function sortHand(state: GameState): { card: Card; playable: boolean; message: string; locked: number }[] {
  return state.hand
    .map((card) => {
      const availability = getCardAvailability(state, card.instanceId);
      return { card, playable: availability.playable, message: availability.message, locked: state.lockedEvents[card.instanceId] ?? 0 };
    })
    .sort((a, b) => {
      const groupA = a.playable ? 0 : isEvent(a.card) ? 2 : 1;
      const groupB = b.playable ? 0 : isEvent(b.card) ? 2 : 1;
      return groupA - groupB || typeOrder[a.card.type] - typeOrder[b.card.type] || a.card.name.localeCompare(b.card.name, "ja");
    });
}

export type PlotTarget = { move: GameMove; label: string; chance?: number };

/** What the selected card would do on each plot, so the field can light up valid targets. */
export function targetsForCard(state: GameState, cardId: string | undefined): Map<number, PlotTarget> {
  const targets = new Map<number, PlotTarget>();
  if (!cardId) return targets;
  for (const move of getMovesForCard(state, cardId)) {
    if (move.kind === "discard") continue;
    if (move.kind === "harvest") {
      const odds = getHarvestOdds(state, cardId, move.plotIndex);
      targets.set(move.plotIndex, { move, label: "収穫する", chance: odds.success });
    } else if (move.kind === "plant") {
      targets.set(move.plotIndex, { move, label: "ここに植える" });
    } else {
      targets.set(move.plotIndex, { move, label: "ここに使う" });
    }
  }
  return targets;
}

export function playableCount(state: GameState): number {
  return state.hand.filter((card) => getCardAvailability(state, card.instanceId).playable).length;
}

export function readyToHarvest(state: GameState): number[] {
  return state.plots.flatMap((plot, index) =>
    plot.crop && !plot.crop.harvested && plot.crop.plant.harvestMonths?.includes(state.month) && !plotActionUsed(state, index) ? [index] : [],
  );
}

export type Coach = { text: string; mood: "happy" | "joy" | "worried" | "surprised" };

export function coachMessage(state: GameState, selected: Card | undefined, targets: Map<number, PlotTarget>): Coach {
  if (selected) {
    if (isEvent(selected)) return { text: `${selected.name}は発動中のできごと。期間が終わると自然に消えるよ。`, mood: "worried" };
    if (targets.size === 0) return { text: `${getCardAvailability(state, selected.instanceId).message}。いまは使えないよ。`, mood: "worried" };
    if (selected.type === "harvest") return { text: "光っている区画をタップして収穫しよう！成功率も見てね。", mood: "joy" };
    if (selected.type === "material") return { text: "資材を使う区画をタップしよう。", mood: "happy" };
    return { text: "光っている区画をタップして植えよう。", mood: "happy" };
  }
  const count = playableCount(state);
  const ready = readyToHarvest(state);
  const canHarvest = state.hand.some((card) => card.type === "harvest" && getCardAvailability(state, card.instanceId).playable);
  if (ready.length && canHarvest) return { text: "収穫できる野菜があるよ！光っている収穫カードを使おう。", mood: "joy" };
  if (state.month === 1 && count === 0) return { text: "1月は計画の月。植え付け時期を確かめたら「次の月へ」。", mood: "happy" };
  if (count > 0) return { text: `今使えるカードが${count}枚あるよ。光っているカードをタップ！`, mood: "happy" };
  if (ready.length) return { text: "収穫どきの野菜がある。収穫カードが来るのを待とう。", mood: "worried" };
  return { text: "今月できることはおしまい。「次の月へ」で2枚引こう。", mood: "happy" };
}

export function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}
