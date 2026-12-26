/** Basics 3, Can: "Can a X V?" answered through the kinds, from a taught "can" line on X or a kind above it. Its own test:
 * a telling line, yes/no questions, a "What is ..." question, and lines that must not be stored wrongly ("can" the thing:
 * "A can is an object." is about a can, never about "a"). Words here are not the lesson's. Writes can-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { CAN_CONCEPT, PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const c = new Chat(b);
const say = (l: string) => { const r = c.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${l}`, `  ${t}`); return t; };
const is = (l: string, want: string) => { const t = say(l); check(l, t === want, t); };
const notYes = (l: string) => { const t = say(l); check(`${l} (not yes)`, !t.startsWith("Yes."), t); };

// the lesson, on a brain without it: each line is learned
const fresh = loadFrozen(); for (const l of PAGE_LESSONS) if (!(CAN_CONCEPT.lines as readonly string[]).includes(l)) fresh.run(l);
log.push(`== ${CAN_CONCEPT.name}`);
for (const l of CAN_CONCEPT.lines) { const r = fresh.run(l); check(`learn: ${l}`, r.learned.length > 0, [...r.couldNot, ...(r.asks ? [r.asks] : [])].join(" ")); }

log.push("== before the user names it");
is("Can a fox sleep?", "I don't know.");
log.push("== the user names an animal");
is("A fox is an animal.", "OK.");
is("Can a fox sleep?", "Yes. A fox is an animal, and an animal can sleep.");
is("Can a fox move?", "Yes. A fox is an animal, and an animal can move.");
is("Can a fox grow?", "Yes. A fox is an animal, and an animal is a living thing, and a living thing can grow."); // two kinds up
is("Can an animal sleep?", "Yes. An animal can sleep.");
is("What is a fox?", "A fox is an animal. It has a body, and it can have a name, a color, a size and a shape, and it can move, eat, sleep, live, grow, act and reproduce.");
log.push("== not taught: never yes");
is("Can a spoon sleep?", "I don't know."); // no spoon yet
is("A spoon is an object.", "OK.");
is("Can a spoon sleep?", "I don't know."); // an object can't sleep is not taught either: no "No."
notYes("Can a living thing move?"); // "can move" sits on Animal, not on Living thing
notYes("Can a fox fly?");
log.push("== can, the thing");
is("A can is an object.", "OK.");
is("Is a can an object?", "Yes. A can is an object.");
is("What is a can?", "A can is an object. It is in space. It has a place, and it can have a name, a color, a size and a shape.");
notYes("Can a can sleep?");
notYes("Is a can an action?");
check("\"a is an object\" is never stored", !c.pad.model.links.some((l) => l.from === "a" && l.rel === "extends" && l.to === "object"), "a extends object");

writeFileSync(new URL("./can-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} can checks pass`);
if (fail > 0) process.exit(1);
