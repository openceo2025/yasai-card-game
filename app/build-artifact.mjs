// Packs the production build (app/dist) into one self-contained page for a claude.ai Artifact:
// CSS and JS are inlined into a complete HTML document (the publish tools take a whole document, not a fragment).
// The small reset in <head> is the skeleton the earlier Artifact versions were served with, kept so the page looks the same.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const offlinePreview = process.argv.includes("--offline-preview");
const appDir = dirname(fileURLToPath(import.meta.url));
const distDir = join(appDir, "dist");
const outDir = join(appDir, "dist-artifact");
const html = readFileSync(join(distDir, "index.html"), "utf8");

const cssFiles = [...html.matchAll(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/g)].map((match) => match[1]);
const jsFiles = [...html.matchAll(/<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/g)].map((match) => match[1]);
if (!cssFiles.length || !jsFiles.length) throw new Error("app/dist/index.html has no built assets; run npm run build:app first");

const styles = cssFiles.map((file) => readFileSync(join(distDir, file), "utf8")).join("\n");
const scripts = jsFiles.map((file) => readFileSync(join(distDir, file), "utf8").replace(/<\/script/gi, "<\\/script")).join("\n");

const search =
  "野菜づくりがテーマの1人用カードゲーム。種や苗のカードを季節に合わせて畑の4つの区画に植え、収穫カードとペアにしてサイコロで収穫し、点数を集める。" +
  "水彩・絵本風のやさしい見た目のスマートフォン向けゲームで、カード図鑑と難易度ごとのランキングがある。農園カードゲーム、育成シミュレーションに近い。";
const skeleton =
  ":root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}" +
  "html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#faf9f5;color:#141413}" +
  "img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}";

const page = `<!DOCTYPE html>
<html lang="ja"${offlinePreview ? ' data-local-playtest="true"' : ""}>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
<title>やさいカードゲーム</title>
<meta name="claude:search" content="${search}" />
<style>${skeleton}</style>
${offlinePreview ? "" : `<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Mochiy+Pop+One&family=Zen+Maru+Gothic:wght@500;700;900&display=swap" rel="stylesheet" />`}
<style>
${styles}
</style>
</head>
<body>
<div id="root"></div>
<script type="module">
${scripts}
</script>
</body>
</html>
`;

mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, offlinePreview ? "yasai-harvest-playtest.html" : "yasai-card-game.html");
writeFileSync(outFile, page);
console.log(`wrote ${outFile} (${Math.round(page.length / 1024)} KB)`);
