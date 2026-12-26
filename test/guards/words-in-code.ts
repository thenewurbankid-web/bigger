/**
 * No word-specific code: English words belong in taught lines and word files, not in the engine's logic.
 * Most files still hold some quoted text (tags, messages). This check is a ratchet: no file may hold more
 * quoted English text than its count in word-literals.json, and a new file outside the word files starts at 0.
 * Strings that start with a file name ("model.ts store") point at code, so they are not counted.
 * When you remove some, lower the count with: npx tsx test/guards/words-in-code.ts --update
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const WORD_FILES = new Set(["src/lessons.ts", "src/model/lessons.ts", "src/model/words.ts", "src/plain/lessons.ts", "src/plain/words.ts"]);
const BASE = new URL("./word-literals.json", import.meta.url);
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") ? [p] : []; });
const count = (f: string) => readFileSync(f, "utf8").split("\n")
  .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l) && !/^\s*import\b|\bfrom\s+["']/.test(l))
  .flatMap((l) => l.replace(/\/\/ .*$/, "").match(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g) ?? [])
  .filter((s) => /[A-Za-z]{2,}/.test(s) && !/^["'`][\w./-]+\.ts\b/.test(s)).length; // "model.ts store" names where a step ran: a code pointer, not a word
const now = Object.fromEntries(walk("src").filter((f) => !WORD_FILES.has(f)).sort().map((f) => [f, count(f)]));
if (process.argv.includes("--update")) { writeFileSync(BASE, JSON.stringify(now, null, 1) + "\n"); console.log("word-literals.json updated"); process.exit(0); }
const base: Record<string, number> = JSON.parse(readFileSync(BASE, "utf8"));
const over = Object.entries(now).filter(([f, n]) => n > (base[f] ?? 0));
for (const [f, n] of over) console.log(`FAIL ${f}: ${n} quoted words, allowed ${base[f] ?? 0}. Teach the words as lines or move them to a word file.`);
console.log(`${over.length === 0 ? "ok  " : "FAIL"} no new words in code (${Object.keys(now).length} files)`);
if (over.length > 0) process.exit(1);
