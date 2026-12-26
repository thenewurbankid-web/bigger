/** BK1: "Tell me about an animal.", "Describe an animal." and "What do you know about an animal?" say back every taught
 * fact about it, also through its kinds, each once, as full sentences: the name first, then "it". The three shapes give
 * the same reply. Only what was taught: the facts are checked against a list written here by hand, so nothing missing
 * and nothing extra. Round trip: every sentence it says, typed back in, is read ("OK."), changes nothing in a chat that
 * knows it, and in a new chat teaches the same facts. Nothing known: "I don't know anything about a zebra yet."
 * Written before it is built, so it fails until then. The lesson is BA0's lines (BIGA-176), taught in the chat; the
 * (H1) line needs "has" with more than one (BIGA-143, BIGA-179); the round trip needs "it" and "and" read (BIGA-103).
 * Writes tell-about-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const n = b.model.links.length, last = b.model.links[n - 1]; // the brain before any chat
const say = (c: Chat, l: string) => { const r = c.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${l}`, `  ${t}`); return t; };
const SHAPES = ["Tell me about {x}.", "Describe {x}.", "What do you know about {x}?"];
const ask = (c: Chat, x: string) => SHAPES.map((s) => say(c, s.replace("{x}", x)));

/** The sentences of a reply, and its facts: "has a body", "can move", "is a creature". A clause with no verb ("a size")
 * keeps the verb before it, so a list split in a strange place still counts each fact once. */
const sentences = (t: string) => t.split(/(?<=\.)\s+/).filter(Boolean);
function facts(t: string): string[] {
  let rel = "?";
  return sentences(t).flatMap((s) => s.replace(/\.$/, "").split(/, and /)).flatMap((cl) => {
    const m = /\b(can have|has|have|can|is|are)\s+(.*)$/.exec(cl);
    if (m !== null) rel = m[1] === "have" ? "has" : m[1] === "are" ? "is" : m[1]!;
    return (m === null ? cl : m[2]!).split(/, | and /).map((w) => `${rel} ${w.trim()}`);
  });
}
const sameSet = (a: readonly string[], want: readonly string[]) => a.length === want.length && want.every((w) => a.includes(w));
const missing = (a: readonly string[], want: readonly string[]) => `missing [${want.filter((w) => !a.includes(w)).join("; ")}] extra [${a.filter((w) => !want.includes(w)).join("; ")}]`;

/** One reply about x, all three shapes: the same text; the name first, then "it"; ends in a full stop; each fact once;
 * exactly the facts in want (nothing untaught, nothing left out). */
function about(c: Chat, x: string, want: readonly string[]) {
  const [t, ...rest] = ask(c, x), f = facts(t!), ss = sentences(t!), name = x.charAt(0).toUpperCase() + x.slice(1);
  check(`"${x}": the three questions give the same reply`, rest.every((r) => r === t), rest.find((r) => r !== t));
  check(`"${x}": the name first ("${name} ..."), then "It ..."`, ss.length > 1 && ss[0]!.startsWith(`${name} `) && ss.slice(1).every((s) => s.startsWith("It ")), t);
  check(`"${x}": full sentences (each ends in a full stop)`, ss.length > 0 && ss.every((s) => /^[A-Z].*\.$/.test(s)), t);
  check(`"${x}": no fact twice`, t!.startsWith(`${name} `) && f.length > 0 && new Set(f).size === f.length, f.filter((w, i) => f.indexOf(w) !== i).join("; "));
  check(`"${x}": every taught fact, nothing untaught`, sameSet(f, want), `${missing(f, want)}\n     ${t}`);
  return t!;
}

// the facts, by hand, from the taught lines only. Thing (frozen part): it can have a name, a color, a size and a shape.
const THING = ["can have a name", "can have a color", "can have a size", "can have a shape"];
const CREATURE = ["is a thing", "has cells", "can grow", "can eat", ...THING];
const ANIMAL = ["is a creature", "has a body", "can move", ...CREATURE];
const TIGER = ["is an animal", ...ANIMAL];
const LESSON = ["A creature is a thing.", "A creature can grow.", "A creature can eat.", "An animal is a creature.", "An animal can move.",
  "An animal has a body.", "A tiger is an animal."];
const CELLS = "A creature has cells."; // (H1) a "has" with more than one: said "has cells", never "a cells"
const OTHER = ["A dog is an animal.", "A dog has a tail.", "A cup is an object."]; // taught, but not about an animal

// 0 the checks check themselves: a right reply passes, a wrong one never does (no pass by luck)
{ const good = "An animal is a creature, and a creature is a thing. It has a body and cells, and it can have a name, a color, a size and a shape, and it can move, grow and eat.";
  check("self-check: a right reply has exactly the animal facts", sameSet(facts(good), ANIMAL), missing(facts(good), ANIMAL));
  check("self-check: \"a cells\" is caught", !sameSet(facts(good.replace("and cells", "and a cells")), ANIMAL));
  check("self-check: an untaught \"bark\" is caught", !sameSet(facts(good.replace("grow and eat", "grow, eat and bark")), ANIMAL));
  const twice = facts(good.replace("It has a body", "It has a body, a body")); check("self-check: a fact twice is caught", new Set(twice).size < twice.length); }

// 1 the lesson is read
log.push("== the animals lesson (BA0), in a chat");
let c = new Chat(b);
for (const l of [...LESSON, CELLS, ...OTHER]) check(`${l} (read)`, say(c, l) === "OK.", log[log.length - 1]);

// 2 an animal, a tiger (through its kinds) and a creature (only its own kinds: nothing from below it)
log.push("== tell me about");
const said = about(c, "an animal", ANIMAL);
about(c, "a tiger", TIGER);
about(c, "a creature", CREATURE);
{ const t = say(c, "Tell me about an animal.").toLowerCase();
  check("an animal: never the dog's tail or the cup's kind", t.startsWith("an animal is ") && !t.includes("tail") && !t.includes("object") && !t.includes("a dog"), t); }
{ const t = say(c, "Tell me about a creature.").toLowerCase();
  check("a creature: never an animal's body or move (facts go up the kinds, not down)", t.startsWith("a creature is ") && !t.includes("body") && !t.includes("move"), t); }
{ const t = say(c, "Tell me about an animal.");
  check("a and an right: never \"a cells\", \"a animal\" or \"an body\"", t.startsWith("An animal is ") && !/\ba cells\b/.test(t) && !/\ba [aeiou]/i.test(t) && !/\ban [^aeiou\s]/i.test(t), t); }

// 3 round trip, same chat: each sentence it said, typed back in, is read and is a fact it already had; the reply is unchanged
log.push("== round trip, the same chat");
for (const s of sentences(said)) check(`typed back in: ${s} (read)`, say(c, s) === "OK.", log[log.length - 1]);
check("after typing it all back in, the same reply (no fact added twice)", sameSet(facts(said), ANIMAL) && say(c, "Tell me about an animal.") === said, log[log.length - 1]);

// 4 round trip, a new chat: the sentences alone teach the same facts
log.push("== round trip, a new chat with only the sentences it said"); c = new Chat(b);
for (const s of sentences(said)) check(`taught from its own words: ${s} (read)`, say(c, s) === "OK.", log[log.length - 1]);
{ const f = facts(say(c, "Tell me about an animal."));
  check("a new chat taught only its sentences: the same facts", sameSet(f, ANIMAL), missing(f, ANIMAL)); }

// 5 nothing known: says so, never invents, and a question stores nothing
log.push("== nothing known, a new chat"); c = new Chat(b);
for (const t of ask(c, "a zebra")) check(`a zebra: "I don't know anything about a zebra yet."`, t === "I don't know anything about a zebra yet.", t);
{ const t = say(c, "Is a zebra an animal?"); check("Is a zebra an animal? (not yes: asking stored nothing)", !t.startsWith("Yes.") && !t.startsWith("OK."), t); }
{ const t = say(c, "Tell me about an animal."); check("an animal, not taught in this chat: says it does not know", t.startsWith("I don't know anything about an animal yet."), t); }

check("the brain is unchanged by the chats", b.model.links.length === n && b.model.links[n - 1] === last);
writeFileSync(new URL("./tell-about-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} tell-me-about checks pass`);
if (fail > 0) process.exit(1);
