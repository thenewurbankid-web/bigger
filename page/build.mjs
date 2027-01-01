// Build the page: bundle page/app.ts (with the engine in src/) into one index.html, and copy the frozen brain next to it.
// Run from the repo root: npm run build. Output: page/out/.
import { build } from "esbuild";
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
const here = (p) => new URL(p, import.meta.url);
const out = await build({ entryPoints: [here("app.ts").pathname], bundle: true, format: "iife", platform: "browser", target: "es2020", write: false });
const js = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
mkdirSync(here("out/"), { recursive: true });
writeFileSync(here("out/index.html"), readFileSync(here("index.src.html"), "utf8").replace("/*APP*/", () => js));
copyFileSync(here("../data/frozen/brain-frozen.json.gz"), here("out/brain-frozen.json.gz"));
copyFileSync(here("../data/frozen/brain-frozen.LOCK"), here("out/brain-frozen.LOCK"));
console.log("page/out/index.html " + (readFileSync(here("out/index.html")).length / 1000).toFixed(0) + " KB");

// The word-shapes page (a draft, separate from Bigger's chat): page/words/ into page/out/words/.
const words = await build({ entryPoints: [here("words/app.ts").pathname], bundle: true, minify: true, format: "esm", platform: "browser", target: "es2022", write: false });
mkdirSync(here("out/words/"), { recursive: true });
writeFileSync(here("out/words/index.html"), readFileSync(here("words/index.src.html"), "utf8").replace("/*APP*/", () => words.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")));
copyFileSync(here("../data/dictionary/words.json"), here("out/words/dictionary.json"));
// The same shapes as a module for other pages on the site (the wiki): page/out/words/shapes.js.
// It leaves "effect" to the host page's import map, so the host ships one copy.
await build({ entryPoints: [here("words/module.ts").pathname], bundle: true, minify: true, format: "esm", platform: "browser", target: "es2022", external: ["effect"], outfile: here("out/words/shapes.js").pathname });
copyFileSync(here("words/words.json"), here("out/words/words.json"));
copyFileSync(here("../data/dictionary/WordNet-LICENSE"), here("out/words/WordNet-LICENSE"));
console.log("page/out/words/index.html " + (readFileSync(here("out/words/index.html")).length / 1000).toFixed(0) + " KB");
