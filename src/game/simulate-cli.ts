import type { Level } from "./cards";
import { runBatch, type AiStyle } from "./simulator";

declare const process: { argv: string[] };

const args = new Map(
  process.argv.slice(2).map((arg) => {
    const [key, value = "true"] = arg.replace(/^--/, "").split("=");
    return [key, value] as const;
  }),
);

const games = Number(args.get("games") ?? 5000);
const seed = Number(args.get("seed") ?? 1);
const ai = (args.get("ai") ?? "mixed") as AiStyle;
const noise = Number(args.get("noise") ?? 0.15);
const level = (args.get("level") ?? "hard") as Level;

console.log(JSON.stringify(runBatch({ games, seed, ai, noise, level }), null, 2));
