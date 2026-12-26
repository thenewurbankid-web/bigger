/** The animal concepts (Living thing, Animal) and their small tests. No animal is taught: the user names one in the chat.
 * Before that, Bigger must not say yes; after "A tiger is an animal." it answers from the concepts, through the kinds,
 * and must-not lines never answer yes. Loaded on the frozen part and the page lessons, the way the page loads it.
 * Writes animals-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { ANIMAL_CONCEPTS, PAGE_LESSONS } from "../../src/model/lessons";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const say = (b: Bigger, line: string) => { const r = b.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${line}\n  ${t}`); return t; };
const is = (b: Bigger, line: string, want: string) => { const t = say(b, line); check(line, t === want, t); };
const never = (b: Bigger, line: string) => { const t = say(b, line); check(`${line} never yes`, t.startsWith("I don't know."), t); };

// On a brain without the concepts (the page lessons before them), the first line also asks what "living" means:
// Bigger knows "living thing" only as a phrase, not the word "living".
const concepts: readonly string[] = ANIMAL_CONCEPTS.flatMap((c) => c.lines);
const fresh = loadFrozen(); for (const l of PAGE_LESSONS) if (!concepts.includes(l)) fresh.run(l);
log.push("== fresh brain");
is(fresh, "A living thing is a thing.", "Learned: A living thing is a thing. What does living mean?");
// The page loads the concepts, so each line is already known there.
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
for (const c of ANIMAL_CONCEPTS) { log.push(`== ${c.name}`); for (const l of c.lines) is(b, l, `Learned: ${l}`); }
log.push("== concepts");
is(b, "What is an animal?", "An animal is a living thing. It has a body, and it can have a name, a color, a size and a shape, and it can move, eat, sleep, live, grow, act and reproduce.");
never(b, "Is a living thing an animal?");

log.push("== the user names an animal");
never(b, "Is a tiger an animal?"); // not told yet: no yes before the user names it
is(b, "A tiger is an animal.", "Learned: A tiger is an animal.");
is(b, "Is a tiger an animal?", "Yes. A tiger is an animal.");
is(b, "Is a tiger a thing?", "Yes. A tiger is an animal, and an animal is a living thing, and a living thing is a thing.");
is(b, "Is a tiger a living thing?", "Yes. A tiger is an animal, and an animal is a living thing.");
is(b, "What is a tiger?", "A tiger is an animal. It has a body, and it can have a name, a color, a size and a shape, and it can move, eat, sleep, live, grow, act and reproduce.");
never(b, "Is a tiger a place?");
never(b, "Is an animal a tiger?"); // "is" goes one way: a tiger is an animal, not every animal is a tiger

writeFileSync(new URL("./animals-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} animals checks pass`);
if (fail > 0) process.exit(1);
