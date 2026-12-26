/** The Place concept and its small test. No place is taught: the user names one in the chat. Before that, Bigger must
 * not say yes; after "A city is a place." it answers from the concept, and must-not lines never answer yes. Loaded on
 * the frozen part and the page lessons, the way the page would load it. Writes place-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS, PLACE_CONCEPT } from "../../src/model/lessons";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const say = (b: Bigger, line: string) => { const r = b.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${line}\n  ${t}`); return t; };
const is = (b: Bigger, line: string, want: string) => { const t = say(b, line); check(line, t === want, t); };
const never = (b: Bigger, line: string) => { const t = say(b, line); check(`${line} never yes`, t.startsWith("I don't know"), t); };

const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
log.push("== before");
never(b, "What is a place?"); // the page lessons alone: "A place is a part of space." gives no kind
log.push(`== ${PLACE_CONCEPT.name}`);
for (const l of PLACE_CONCEPT.lines) is(b, l, `Learned: ${l}`);
is(b, "What is a place?", "A place is a thing. It is a part of space. It can have a name, a color, a size and a shape.");
is(b, "Is a place a thing?", "Yes. A place is a thing.");
never(b, "Is a place an object?"); // not taught: a place is a thing, not said to be an object
never(b, "Is a cup a place?");

log.push("== the user names a place");
never(b, "Is a city a place?"); // not told yet: no yes before the user names it
is(b, "A city is a place.", "Learned: A city is a place.");
is(b, "Is a city a place?", "Yes. A city is a place.");
is(b, "Is a city a thing?", "Yes. A city is a place, and a place is a thing.");
is(b, "What is a city?", "A city is a place. It is a part of space. It can have a name, a color, a size and a shape.");
never(b, "Is a place a city?"); // "is" goes one way: a city is a place, not every place is a city

writeFileSync(new URL("./place-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} place checks pass`);
if (fail > 0) process.exit(1);
