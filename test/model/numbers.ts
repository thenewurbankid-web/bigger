/** TB1 Numbers: an amount told with "has" ("A car has 4 wheels."), digits and words up to twenty alike, the reply always
 * in words ("A car has four wheels."), "zero" as an amount, and a number that is a name ("room 4") never read as a count.
 * Builds on BIGA-188 (legs, "How many legs does a tiger have?"); here the amounts are on things that are not legs.
 * Kept for this chat only (use mode). Written before Numbers is built, so it fails until then. numbers-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const n = b.model.links.length, last = b.model.links[n - 1]; // the brain before any chat
let c = new Chat(b);
const said = (r: ReturnType<Chat["run"]>) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
const say = (l: string) => { const t = said(c.run(l)); log.push(`> ${l}\n  ${t}`); return t; };
const ask = (l: string, a: string) => { const t = say(l); check(l, t === a, t); }; // the whole reply, nothing more
const has = (t: string, p: string) => new RegExp(`\\b${p}\\b`, "i").test(t);
const COUNTS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "\\d+"];
/** "I don't know" first, with no count at all: not zero, not a guess. */
const unknown = (l: string) => { const t = say(l); check(l, t.startsWith("I don't know.") && !COUNTS.some((p) => has(t, p)), t); };
/** A question stores nothing, not even on the notepad. */
const storesNothing = (l: string, a: string) => {
  const k = c.pad.model.links.length, t = say(l);
  check(`${l} (stores nothing)`, t === a && c.pad.model.links.length === k, t);
};
/** The number in a name is not a count: the reply has no count in it. */
const noCount = (l: string, ...counts: string[]) => { const t = say(l); check(`${l} (no count from a name)`, !counts.some((p) => has(t, p)), t); };
const things = () => { for (const t of ["car", "wheel", "box", "pen", "bag", "marble", "bowl", "handle", "plate", "bike"]) ask(`A ${t} is an object.`, "OK."); };

// 1 a digit: told with "4", answered in words, on wheels (not legs)
log.push("== a digit, a new chat"); things();
ask("A car has 4 wheels.", "OK.");
storesNothing("How many wheels does a car have?", "A car has four wheels.");

// 2 a word: told with "four", the same answer as the digit
log.push("== a word, a new chat"); c = new Chat(b); things();
ask("A car has four wheels.", "OK.");
ask("How many wheels does a car have?", "A car has four wheels.");

// 3 up to twenty, digits and words alike
log.push("== up to twenty, a new chat"); c = new Chat(b); things();
ask("A box has 12 pens.", "OK.");
ask("How many pens does a box have?", "A box has twelve pens.");
ask("A bag has twenty marbles.", "OK.");
ask("How many marbles does a bag have?", "A bag has twenty marbles.");
log.push("== the same amounts the other way, a new chat"); c = new Chat(b); things();
ask("A box has twelve pens.", "OK.");
ask("How many pens does a box have?", "A box has twelve pens."); // not "12 pens"
ask("A bag has 20 marbles.", "OK.");
ask("How many marbles does a bag have?", "A bag has twenty marbles.");

// 4 zero is an amount: told, so it is known (not "I don't know")
log.push("== zero, a new chat"); c = new Chat(b); things();
ask("A bowl has zero handles.", "OK.");
ask("How many handles does a bowl have?", "A bowl has zero handles.");
ask("A plate has 0 handles.", "OK.");
ask("How many handles does a plate have?", "A plate has zero handles.");

// 5 not told: "I don't know", never zero and never a count taken from another thing
log.push("== not told, a new chat"); c = new Chat(b); things();
ask("A car has 4 wheels.", "OK.");
unknown("How many wheels does a bike have?"); // a bike is known, its wheels were not said
unknown("How many handles does a car have?"); // the car's wheels were said, not its handles

// 6 a number in a name: "room 4" is a room, not four of something
log.push("== a number in a name, a new chat"); c = new Chat(b); things();
say("The pen is in room 4."); // whatever is said, it is not a count
noCount("How many pens are there?", "four", "4");
noCount("How many rooms are there?", "four", "4");
noCount("How many pens does a room have?", "four", "4");

// 7 use mode: the chat's lines stay in the chat
log.push("== a new chat"); c = new Chat(b); things();
unknown("How many wheels does a car have?"); // the 4 wheels of the chats above are gone
check("the brain is unchanged by the chat", b.model.links.length === n && b.model.links[n - 1] === last);
writeFileSync(new URL("./numbers-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} Numbers checks pass`);
if (fail > 0) process.exit(1);
