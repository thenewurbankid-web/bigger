// Build the page: bundle page/app.ts (with the engine in src/) into one index.html, and copy the frozen brain next to it.
// Run from the repo root: npm run build. Output: page/out/.
import { build } from "esbuild";
import { readFileSync, writeFileSync, copyFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const here = (p) => new URL(p, import.meta.url);
const out = await build({ entryPoints: [here("app.ts").pathname], bundle: true, format: "iife", platform: "browser", target: "es2020", write: false });
const js = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
// The footer version comes from the build, never hand-written: package version, then the commit's short id and date.
const pkg = JSON.parse(readFileSync(here("../package.json"), "utf8"));
let commit = "";
try { commit = execFileSync("git", ["log", "-1", "--format=%h · %cs"], { encoding: "utf8" }).trim(); } catch {}
const version = "Version " + pkg.version + (commit ? " · " + commit : "");
mkdirSync(here("out/"), { recursive: true });
writeFileSync(here("out/index.html"), readFileSync(here("index.src.html"), "utf8").replace("<!--VERSION-->", () => version).replace("/*APP*/", () => js));
copyFileSync(here("../data/frozen/brain-frozen.json.gz"), here("out/brain-frozen.json.gz"));
copyFileSync(here("../data/frozen/brain-frozen.LOCK"), here("out/brain-frozen.LOCK"));
console.log("page/out/index.html " + (readFileSync(here("out/index.html")).length / 1000).toFixed(0) + " KB");
