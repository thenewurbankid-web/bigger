/**
 * Code backing: every lesson line and the code it gives. Run: npx tsx test/model/code-backing.ts (--list prints every line)
 *
 * The live brain is taught (the frozen part, then the page lessons) and generate() writes its code. A line's code kind is
 * read only from that code and from the abilities table, never guessed:
 *   class     a class generate() wrote, carrying the line ("class Cup extends Object {} // A cup is an object.")
 *   field     a field on a kind's type, carrying the line ("readonly name?: Word; // A thing can have a name.")
 *   function  a function that runs: an atom generate() wrote, or an ability tied to its function (abilities.ts)
 *   nothing   no code carries the line: what it taught lives only in links
 * A page lesson line with nothing can't go live. The lines that have nothing now are listed in code-backing.json, and that
 * list only shrinks: a new nothing line fails, and a listed line that gets code fails until it is taken off the list
 * (npx tsx test/model/code-backing.ts --update).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { generate } from "../../src/model/gen";
import { abilities } from "../../src/model/abilities";
import { BASE_LESSON, PAGE_LESSONS, WORD_LESSON_LINES, WORD_LINES } from "../../src/model/lessons";
import * as LS from "../../src/model/lessons";

type Kind = "class" | "field" | "function" | "nothing";
const b = loadFrozen();
for (const l of PAGE_LESSONS) b.run(l);
const code = generate(b.model).split("\n");
const fns = new Map(abilities(b.model).map((a) => [a.sentence, a.fn]));

/** What one generated line is: its code before the comment ("// <the sentence>", gen.ts GEN). A comment alone is nothing. */
const kindOf = (c: string): Kind => c.startsWith("class ") ? "class" : c.startsWith("readonly ") ? "field" : /^const \w+ = \(.*=>/.test(c) || /^\w+\(/.test(c) ? "function" : "nothing";
const RANK: readonly Kind[] = ["function", "class", "field", "nothing"];
/** Every generated line whose comment carries the line; the line's kind is the strongest of them. */
function backing(line: string): { kind: Kind; code: string } {
  const fn = fns.get(line);
  if (fn !== undefined) return { kind: "function", code: fn };
  const at = code.map((c) => c.trim()).filter((c) => { const i = c.indexOf("// "); return i >= 0 && c.slice(i).includes(line); })
    .map((c) => ({ kind: kindOf(c), code: c.slice(0, c.indexOf("// ")).trim() })).filter((x) => x.kind !== "nothing");
  if (at.length === 0) return { kind: "nothing", code: "" };
  return { kind: RANK.find((k) => at.some((x) => x.kind === k))!, code: at.map((x) => x.code).join("  +  ") };
}

const FROZEN = [...WORD_LINES, ...BASE_LESSON, ...WORD_LESSON_LINES];
const groups: [string, readonly string[], boolean][] = [
  ["Frozen: words for is, has, can", WORD_LINES, false], ["Frozen: base lesson", BASE_LESSON, false], ["Frozen: letters, phonics and words", WORD_LESSON_LINES, false],
  ["Page: questions and answers", LS.QA_SEED, true], ["Page: first and last", LS.QA_POSITIONS, true], ["Page: a question inside a sentence", LS.QA_NESTED, true],
  ["Page: objects, space and properties", LS.THINGS_PART_ONE, true], ["Page: abilities", LS.ABILITY_LINES, true], ["Page: home things", LS.HOME_THINGS, true],
];
const rows = groups.flatMap(([g, lines, page]) => lines.map((line) => ({ g, line, page, ...backing(line) })));

if (process.argv.includes("--list")) {
  let last = "";
  for (const r of rows) { if (r.g !== last) console.log(`\n## ${(last = r.g)}`); console.log(`${r.kind.padEnd(8)} ${r.line}${r.code ? `  ->  ${r.code}` : ""}`); }
  console.log();
}

let ok = 0, bad = 0;
const check = (label: string, good: boolean, detail = "") => { if (good) ok++; else bad++; console.log((good ? "ok   " : "FAIL ") + label + (good ? "" : "\n     " + detail)); };
const count = (rs: typeof rows) => (["class", "field", "function", "nothing"] as Kind[]).map((k) => `${rs.filter((r) => r.kind === k).length} ${k}`).join(", ");
console.log(`frozen lines: ${count(rows.filter((r) => !r.page))}`);
console.log(`page lines:   ${count(rows.filter((r) => r.page))}`);

const BASE = new URL("./code-backing.json", import.meta.url);
const nothing = [...new Set(rows.filter((r) => r.page && r.kind === "nothing").map((r) => r.line))];
if (process.argv.includes("--update")) { writeFileSync(BASE, JSON.stringify({ pageLinesWithNoCode: nothing }, null, 1) + "\n"); console.log("code-backing.json updated"); process.exit(0); }
const allowed: string[] = JSON.parse(readFileSync(BASE, "utf8")).pageLinesWithNoCode;
const fresh = nothing.filter((l) => !allowed.includes(l));
const backed = allowed.filter((l) => !nothing.includes(l));
check("every listed line is still a page lesson line", allowed.every((l) => (PAGE_LESSONS as readonly string[]).includes(l)), allowed.filter((l) => !(PAGE_LESSONS as readonly string[]).includes(l)).join(" | "));
check("no new page lesson line without code (a nothing line can't go live)", fresh.length === 0, fresh.join(" | "));
check("a listed line that now has code is taken off the list (the list only shrinks)", backed.length === 0, backed.join(" | "));
check("a frozen line is counted once, not as a page line", FROZEN.every((l) => !(PAGE_LESSONS as readonly string[]).includes(l)));
console.log(`\n${ok} ok, ${bad} failed`);
if (bad > 0) process.exit(1);
