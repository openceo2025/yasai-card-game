// npm run simulate -- --games=2000 --seed=1000 --level=all --ai=all [--json]
import { LEVELS, type Level } from "./cards";
import { AI_STYLES, runBatch, type AiStyle, type SimulationSummary } from "./simulator";

declare const process: { argv: string[] };

const args = new Map(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value] as const;
  }),
);

const games = Number(args.get("games") ?? 2000);
const seed = Number(args.get("seed") ?? 1000);
const levelArg = args.get("level") ?? "all";
const aiArg = args.get("ai") ?? "all";
const levels = (levelArg === "all" ? Object.keys(LEVELS) : levelArg.split(",")) as Level[];
const styles = (aiArg === "all" ? AI_STYLES : aiArg.split(",")) as AiStyle[];

/** Mean scores of the rule lab (tools/rule-lab, 2,000 games). The engine should stay within ±10%. */
const LAB_MEAN: Record<Level, Record<AiStyle, number>> = {
  easy: { smart: 55.9, naive: 53.9, random: 49.3 },
  normal: { smart: 105.8, naive: 98.3, random: 90.8 },
  hard: { smart: 130.4, naive: 122.9, random: 114.8 },
};

const results: SimulationSummary[] = [];
for (const level of levels) for (const ai of styles) results.push(runBatch({ games, seed, ai, level }));

if (args.has("json")) {
  console.log(JSON.stringify(results, null, 2));
} else {
  console.log(`games=${games} seed=${seed}`);
  console.log("level   ai      mean  (lab  diff)  p10 median p95  zero  wither nocard picks/yr  ranks");
  for (const row of results) {
    const lab = LAB_MEAN[row.level][row.ai];
    const diff = ((row.score.mean - lab) / lab) * 100;
    const ranks = row.ranks
      .slice(1)
      .map((rank) => `${rank.name}${Math.round(rank.rate * 100)}%`)
      .join(" ");
    console.log(
      [
        row.level.padEnd(7),
        row.ai.padEnd(7),
        row.score.mean.toFixed(1).padStart(5),
        `(${lab.toFixed(1).padStart(5)} ${(diff >= 0 ? "+" : "") + diff.toFixed(1)}%)`.padEnd(15),
        String(row.score.p10).padStart(4),
        String(row.score.median).padStart(6),
        String(row.score.p95).padStart(4),
        `${(row.zeroRate * 100).toFixed(1)}%`.padStart(6),
        `${(row.witherRate * 100).toFixed(1)}%`.padStart(6),
        `${(row.noCardWitherRate * 100).toFixed(1)}%`.padStart(6),
        row.picksPerYear.toFixed(1).padStart(8),
        ` ${ranks}`,
      ].join(" "),
    );
  }
  // Title lines from the measured spread: 一人前 = naive p10, 名人 = smart median, 伝説 = smart p95 (multiples of 5).
  for (const level of levels) {
    const smart = results.find((row) => row.level === level && row.ai === "smart");
    const naive = results.find((row) => row.level === level && row.ai === "naive");
    if (!smart || !naive) continue;
    const five = (value: number) => Math.round(value / 5) * 5;
    console.log(`${level}: 目安ライン 一人前 ${five(naive.score.p10)} / 名人 ${five(smart.score.median)} / 伝説 ${five(smart.score.p95)}`);
  }
}
