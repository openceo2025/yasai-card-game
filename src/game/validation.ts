import { cardDefs, cardDefsForLevel, COMPANIONS, CROPS, harvestDefsForLevel, MATERIALS, type CardDef } from "./cards";

const EXPECTED_DECK = { easy: 28, normal: 62, hard: 76 } as const;
const EXPECTED_TRAY = { easy: 18, normal: 46, hard: 46 } as const;
const EASY_CROPS = ["トマト", "エダマメ", "コマツナ", "リーフレタス", "カブ", "ホウレンソウ"];

/** Returns a list of problems with the card data; an empty list means the data is consistent. */
export function validateCardDefinitions(defs: readonly CardDef[] = cardDefs): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const card of defs) {
    if (ids.has(card.id)) problems.push(`IDが重複している: ${card.id}`);
    ids.add(card.id);
    if (!Number.isInteger(card.copies) || card.copies < 1) problems.push(`${card.id}: 枚数が正しくない`);
  }

  const names = new Set(CROPS.map((item) => item.name));
  const validMonth = (month: number) => Number.isInteger(month) && month >= 1 && month <= 12;
  for (const item of CROPS) {
    const plant = defs.filter((card) => (card.type === "seed" || card.type === "seedling") && card.crop === item.name);
    const harvest = defs.filter((card) => card.type === "harvest" && card.crop === item.name);
    if (plant.length !== 1 || harvest.length !== 1) problems.push(`${item.name}: 種・苗カードと収穫カードが1枚ずつない`);
    else if (plant[0].copies !== harvest[0].copies) problems.push(`${item.name}: 種・苗カードと収穫カードの枚数がちがう`);
    if (![...item.plantMonths, ...item.harvestMonths].every(validMonth)) problems.push(`${item.name}: 月が1〜12でない`);
    if (!Number.isInteger(item.growMonths) || item.growMonths < 1) problems.push(`${item.name}: 育つまでの月数が正しくない`);
    if (!Number.isInteger(item.difficulty) || item.difficulty < 1 || item.difficulty > 5) problems.push(`${item.name}: 難しさが1〜5でない`);
    const [good, better, best] = item.harvestPoints;
    if (!(good > 0 && good < better && better < best)) problems.push(`${item.name}: 点数が小さい順でない`);
    for (const month of item.plantMonths) {
      // The first harvest month on or after (planting month + growMonths) must come within one more month.
      const earliest = month + item.growMonths;
      const first = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((offset) => earliest + offset).find((turn) => item.harvestMonths.includes(((turn - 1) % 12) + 1));
      if (first === undefined || first - earliest > 1) problems.push(`${item.name}: ${month}月に植えると収穫までの空白が長すぎる`);
    }
  }

  for (const [a, b] of COMPANIONS) {
    if (!names.has(a) || !names.has(b)) problems.push(`相性に知らない野菜がある: ${a}×${b}`);
  }
  for (const material of MATERIALS) {
    for (const name of material.only ?? []) if (!names.has(name)) problems.push(`${material.name}: 知らない野菜 ${name}`);
  }

  for (const level of ["easy", "normal", "hard"] as const) {
    const deck = cardDefsForLevel(level, defs).reduce((sum, card) => sum + card.copies, 0);
    const tray = harvestDefsForLevel(level, defs).reduce((sum, card) => sum + card.copies, 0);
    if (deck !== EXPECTED_DECK[level]) problems.push(`${level}: 山札が${deck}枚（想定${EXPECTED_DECK[level]}枚）`);
    if (tray !== EXPECTED_TRAY[level]) problems.push(`${level}: 収穫カード置き場が${tray}枚（想定${EXPECTED_TRAY[level]}枚）`);
  }
  const easy = CROPS.filter((item) => item.levels.includes("easy")).map((item) => item.name);
  if (easy.join() !== EASY_CROPS.join()) problems.push(`初級の野菜がちがう: ${easy.join("・")}`);
  return problems;
}
