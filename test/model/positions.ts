/** The question lesson, part 3: positions as a concept. The atoms know only an index; first/last are taught words; the
 * order rules are taught lines. Checked on letters, words and steps, then the question lines with and without part 3. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { QA_POSITIONS, QA_SEED, THINGS_PART_ONE } from "../../src/model/lessons";
import { pick } from "../../src/model/positions";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const brain = (pos: boolean) => { const b = loadFrozen(); for (const l of [...QA_SEED, ...(pos ? QA_POSITIONS : []), ...THINGS_PART_ONE, "A cup is an object.", "Cups means more than one cup."]) b.run(l); return b; };
const say = (b: Bigger, l: string) => { const r = b.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${l}\n  ${t}\n  steps: ${(r.trace ?? []).join(" | ")}`); return t; };
const b = brain(true), off = brain(false);
for (const l of QA_POSITIONS) check(`read: ${l}`, b.model.links.some((k) => k.sentence === l));
const L = { letters: ["s", "h", "i", "p"], words: ["The", "cat", "sat"], steps: ["take", "find", "say"] };
for (const [k, list] of Object.entries(L)) {
  check(`first of the ${k}`, pick(b.model, "first", list).join() === list[0]);
  check(`last of the ${k}`, pick(b.model, "last", list).join() === list[list.length - 1]);
  check(`without part 3, "first" picks nothing in the ${k}`, pick(off.model, "first", list).length === 0);
}
log.push("== with part 3");
check("What are cups? (are after what)", say(b, "What are cups?").startsWith("Cups are objects."));
check("Cup a is what? (what not first): asking or telling", say(b, "Cup a is what?") === "Are you asking me or telling me?");
check("What cups are? (are not after what): not read as one thing", say(b, "What cups are?").startsWith("I could not read"));
log.push("", "== without part 3");
check("What are cups? without \"Is and are come after what.\": are is not a number word", !say(off, "What are cups?").startsWith("Cups are"));
check("Cup a is what? without \"In a question, what comes first.\": not asking-or-telling", say(off, "Cup a is what?") !== "Are you asking me or telling me?");
writeFileSync(new URL("./positions-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} position checks pass`);
if (fail > 0) process.exit(1);
