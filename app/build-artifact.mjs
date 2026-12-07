// Packs the production build (app/dist) into one self-contained page for a claude.ai Artifact:
// CSS and JS are inlined, and the document wrapper is dropped because the Artifact adds its own skeleton.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const appDir = dirname(fileURLToPath(import.meta.url));
const distDir = join(appDir, "dist");
const outDir = join(appDir, "dist-artifact");
const html = readFileSync(join(distDir, "index.html"), "utf8");

const cssFiles = [...html.matchAll(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/g)].map((match) => match[1]);
const jsFiles = [...html.matchAll(/<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/g)].map((match) => match[1]);
if (!cssFiles.length || !jsFiles.length) throw new Error("app/dist/index.html has no built assets; run npm run build:app first");

const styles = cssFiles.map((file) => readFileSync(join(distDir, file), "utf8")).join("\n");
const scripts = jsFiles.map((file) => readFileSync(join(distDir, file), "utf8").replace(/<\/script/gi, "<\\/script")).join("\n");

const page = `<title>やさいカードゲーム</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Mochiy+Pop+One&family=Zen+Maru+Gothic:wght@500;700;900&display=swap" rel="stylesheet" />
<style>
${styles}
</style>
<div id="root"></div>
<script type="module">
${scripts}
</script>
`;

mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, "yasai-card-game.html");
writeFileSync(outFile, page);
console.log(`wrote ${outFile} (${Math.round(page.length / 1024)} KB)`);
