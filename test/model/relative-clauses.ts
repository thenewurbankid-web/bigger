/** BRC1 Relative clauses: thing + that + verb. "A bird is an animal that flies." gives "A bird flies.";
 * "An animal is a thing that can move." gives "An animal can move.". Several verbs joined with "and" give one separate
 * fact per verb (owner, 16:30 UTC): "A living thing is something that eats, reproduces, grows and acts." gives four facts,
 * so one can be known without the others. The facts stay with the kind the line is about, never with "thing" or
 * "something". An unknown verb is asked about, and a clause with no verb stores nothing.
 * Builds on can + basic verbs (BIGA-174). The verb lines below are its form ("Sleep is an action."); if BIGA-174 teaches
 * them another way, change only SETUP. Written before BRC1 is built, so it fails until then. relative-clauses-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
type Run = ReturnType<Chat["run"]>;
const said = (r: Run) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
/** The verbs and kinds these checks need, taught as lessons. Each must be read: learned, or already known. */
const SETUP = ["Live is an action.", "Eat is an action.", "Reproduce is an action.", "Grow is an action.", "Act is an action.",
  "Move is an action.", "Fly is an action.", "Swim is an action.", "An animal is a thing.", "A bird is an animal.", "A fish is an animal."];
const lessonBrain = (name: string) => {
  const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
  for (const l of SETUP) { const r = b.run(l); check(`setup (${name}): ${l}`, r.couldNot.length === 0 && !r.asks, said(r)); }
  return b;
};
/** A lesson line: what it learned, and nothing it could not read. */
const teach = (b: ReturnType<typeof loadFrozen>, l: string) => { const r = b.run(l); log.push(`lesson> ${l}\n  ${said(r)}`); return r; };
let c: Chat;
const say = (l: string) => { const t = said(c.run(l)); log.push(`> ${l}\n  ${t}`); return t; };
const ask = (l: string, a: string) => { const t = say(l); check(l, t === a, t); };
const unknown = (l: string) => { const t = say(l); check(`${l} (I don't know)`, t.startsWith("I don't know"), t); };
const storesNothing = (l: string, a: string) => {
  const k = c.pad.model.links.length, t = say(l);
  check(`${l} (stores nothing)`, t === a && c.pad.model.links.length === k, t);
};

// 1 the owner's line: one separate fact per verb, in the order said, and no fact with two verbs in it
log.push("== several verbs with and, a lesson");
const OWNER = "A living thing is something that eats, reproduces, grows and acts.";
const VERBS = ["eats", "reproduces", "grows", "acts"];
const b1 = lessonBrain("owner line");
const r1 = teach(b1, OWNER);
const withVerb = r1.learned.filter((x) => VERBS.some((v) => x.includes(v)));
check(`${OWNER} (read, nothing asked)`, r1.couldNot.length === 0 && !r1.asks, said(r1));
check(`${OWNER} (one fact per verb)`, JSON.stringify(withVerb) === JSON.stringify(VERBS.map((v) => `Learned: A living thing ${v}.`)), r1.learned.join(" | "));
check(`${OWNER} (no fact has two verbs)`, r1.learned.every((x) => VERBS.filter((v) => x.includes(v)).length <= 1), r1.learned.join(" | "));
// besides the four, at most "A living thing is a thing." (from "something"); nothing else is made up
check(`${OWNER} (nothing else learned)`, r1.learned.filter((x) => !withVerb.includes(x)).every((x) => x === "Learned: A living thing is a thing."), r1.learned.join(" | "));
log.push("== the owner's line, asked in a chat"); c = new Chat(b1);
storesNothing("Does a living thing eat?", "Yes. A living thing eats.");
ask("Does a living thing reproduce?", "Yes. A living thing reproduces.");
ask("Does a living thing grow?", "Yes. A living thing grows.");
ask("Does a living thing act?", "Yes. A living thing acts.");
// the facts are about living things, not about every thing
for (const l of ["Does a thing eat?", "Does something grow?"]) { const t = say(l); check(`${l} (not yes)`, !t.startsWith("Yes"), t); }
unknown("Does a living thing fly?"); // not said
unknown("Does a cup grow?"); // a cup is a thing, not a living thing

// 2 separate facts: two verbs said, so the other two are not known
log.push("== two verbs only, a lesson");
const b2 = lessonBrain("two verbs");
const r2 = teach(b2, "A living thing is something that eats and grows.");
check("A living thing is something that eats and grows. (two facts)",
  JSON.stringify(r2.learned.filter((x) => VERBS.some((v) => x.includes(v)))) === JSON.stringify(["Learned: A living thing eats.", "Learned: A living thing grows."]), said(r2));
c = new Chat(b2);
ask("Does a living thing eat?", "Yes. A living thing eats.");
ask("Does a living thing grow?", "Yes. A living thing grows.");
unknown("Does a living thing act?");
unknown("Does a living thing reproduce?");

// 3 one verb, and "that can": "a bird that flies", "a thing that can move"
log.push("== that + verb, that + can + verb, a lesson");
const b3 = lessonBrain("that and that can");
const r3 = teach(b3, "A bird is an animal that flies.");
check("A bird is an animal that flies. (A bird flies.)", r3.learned.includes("Learned: A bird flies.") && r3.couldNot.length === 0 && !r3.asks, said(r3));
const r4 = teach(b3, "An animal is a thing that can move.");
check("An animal is a thing that can move. (An animal can move.)", r4.learned.includes("Learned: An animal can move.") && r4.couldNot.length === 0 && !r4.asks, said(r4));
c = new Chat(b3);
ask("Does a bird fly?", "Yes. A bird flies.");
ask("Can an animal move?", "Yes. An animal can move.");
ask("Can a bird move?", "Yes. A bird is an animal, and an animal can move."); // the reason, as in BIGA-174
unknown("Does a fish fly?"); // said of birds only
unknown("Can a cup move?");
for (const l of ["Can a thing move?"]) { const t = say(l); check(`${l} (not yes)`, !t.startsWith("Yes"), t); }

// 4 must not: an unknown verb is asked about; a clause with no verb stores nothing
log.push("== must not, a lesson");
const b4 = lessonBrain("must not");
const r5 = teach(b4, "A cup is a thing that blorps.");
check("A cup is a thing that blorps. (asks, learns nothing)", r5.learned.length === 0 && (r5.asks ?? "").includes("blorps"), said(r5));
const r6 = teach(b4, "A cup is a thing that a plate.");
check("A cup is a thing that a plate. (learns nothing)", r6.learned.length === 0, said(r6));
c = new Chat(b4);
unknown("Does a cup blorp?");

// 5 use mode: a told relative clause is kept for this chat only
log.push("== use mode"); const b5 = lessonBrain("use mode");
const n = b5.model.links.length, last = b5.model.links[n - 1];
c = new Chat(b5);
ask("A fish is an animal that swims.", "OK.");
ask("Does a fish swim?", "Yes. A fish swims.");
c = new Chat(b5);
unknown("Does a fish swim?"); // gone with its chat
check("the brain is unchanged by the chat", b5.model.links.length === n && b5.model.links[n - 1] === last);
writeFileSync(new URL("./relative-clauses-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} Relative clauses checks pass`);
if (fail > 0) process.exit(1);
