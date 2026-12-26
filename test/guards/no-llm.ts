/** Bigger has no language model in it: no model library, and the engine makes no network calls. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") ? [p] : []; });
const BANNED = /from\s+["'](openai|@anthropic-ai\/[^"']*|@mlc-ai\/[^"']*|ollama|@huggingface\/[^"']*|@xenova\/[^"']*|onnxruntime[^"']*|langchain[^"']*|node:https?|node:net)["']|\bfetch\s*\(|XMLHttpRequest|WebSocket\s*\(/;
const found = walk("src").flatMap((f) => readFileSync(f, "utf8").split("\n").flatMap((l, i) => (BANNED.test(l) ? [`${f}:${i + 1}: ${l.trim().slice(0, 120)}`] : [])));
for (const x of found) console.log("FAIL " + x);
console.log(`${found.length === 0 ? "ok  " : "FAIL"} no language model and no network calls in src/`);
if (found.length > 0) process.exit(1);
