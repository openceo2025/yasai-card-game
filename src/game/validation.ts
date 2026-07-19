import { cardDefs, companionPairs, type CardDef } from "./cards";

export function validateCardDefinitions(defs: readonly CardDef[] = cardDefs): string[] {
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const plants = defs.filter((card) => card.type === "seed" || card.type === "seedling");
  const harvests = defs.filter((card) => card.type === "harvest");
  const plantsByCrop = groupByCrop(plants);
  const harvestsByCrop = groupByCrop(harvests);
  const knownCompanionPairs = new Set(companionPairs);

  for (const card of defs) {
    if (seenIds.has(card.id)) errors.push(`カードIDが重複している: ${card.id}`);
    seenIds.add(card.id);
    if (!Number.isInteger(card.copies) || card.copies < 1) errors.push(`${card.id}: copiesは1以上の整数にする`);
    validateMonths(card, "plantMonths", errors);
    validateMonths(card, "harvestMonths", errors);
    if (card.difficulty !== undefined && (!Number.isInteger(card.difficulty) || card.difficulty < 1 || card.difficulty > 6)) {
      errors.push(`${card.id}: difficultyは1〜6の整数にする`);
    }
  }

  for (const [crop] of plantsByCrop) {
    if (!harvestsByCrop.has(crop)) errors.push(`${crop}: 対応する収穫カードがない`);
  }
  for (const [crop] of harvestsByCrop) {
    if (!plantsByCrop.has(crop)) errors.push(`${crop}: 対応する種・苗カードがない`);
  }

  for (const plant of plants) {
    if (!plant.crop) continue;
    for (const companion of plant.companion ?? []) {
      const pair = [plant.crop, companion].sort().join("+");
      if (!knownCompanionPairs.has(pair)) errors.push(`${plant.id}: ${companion}とのコンパニオン関係が対応表にない`);
      const reverseCards = plantsByCrop.get(companion);
      if (reverseCards && !reverseCards.some((card) => card.companion?.includes(plant.crop!))) {
        errors.push(`${plant.crop}+${companion}: 既存作物間のコンパニオン関係が対称でない`);
      }
    }
  }

  return [...new Set(errors)];
}

function groupByCrop(cards: readonly CardDef[]): Map<string, CardDef[]> {
  const result = new Map<string, CardDef[]>();
  for (const card of cards) {
    if (!card.crop) continue;
    result.set(card.crop, [...(result.get(card.crop) ?? []), card]);
  }
  return result;
}

function validateMonths(card: CardDef, key: "plantMonths" | "harvestMonths", errors: string[]): void {
  const months = card[key];
  if (!months) return;
  if (months.some((month) => !Number.isInteger(month) || month < 1 || month > 12)) {
    errors.push(`${card.id}: ${key}は1〜12の整数にする`);
  }
  if (new Set(months).size !== months.length) errors.push(`${card.id}: ${key}に重複月がある`);
}
