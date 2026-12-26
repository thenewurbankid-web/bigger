/** QC0: questions from concepts. Only concepts are taught; the user names a thing in the chat ("A tiger is an animal.")
 * and "Learn more about a tiger." makes Bigger ask about it, one question at a time, from what it knows:
 * - each fact of its kinds that a taught question line names opens one question ("If a thing can eat, ask what it eats."
 *   → "What does a tiger eat?"); a cup under thing gets only thing's questions;
 * - "Some animals can swim." opens "Can a tiger swim?" for every animal in the chat, also ones named before it was
 *   taught, and is never inherited ("Can a tiger fly?" is never "Yes.");
 * - the kinds taught under animal at that moment are the choices of one closed question that ends "or none of these?";
 * - the next question is picked after each answer (legs only if it can walk); nothing known is asked again;
 * - a concept never seen in code (checked below) opens its question the same way: no code change.
 * The question lines are QC1's (BIGA-185); if QC1 picks another wording, only QUESTION_LINES and the asked texts change.
 * What comes after "None of these." is left open by the owner, so it is never answered here. The user's "I don't know."
 * (SKIP) is assumed to move on to the next question. Written before it is built, so it fails until then (QC2, BIGA-186;
 * "some" BIGA-251; moving BIGA-252). Writes qc-questions-run.txt. */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
import type { Ran } from "../../src/model/bigger";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const n = b.model.links.length, last = b.model.links[n - 1]; // the brain before any chat
const text = (r: Ran) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
const run = (c: Chat, l: string) => { const r = c.run(l); log.push(`> ${l}`, `  ${text(r)}`); return r; };
const say = (c: Chat, l: string) => text(run(c, l));
const teach = (c: Chat, ls: readonly string[]) => { for (const l of ls) check(`${l} (read)`, say(c, l) === "OK.", log[log.length - 1]); };

/** A question about x, with the name made "it": "What does a tiger eat?" and "What does it eat?" are the same question. */
const norm = (q: string, x: string) => q.replace(new RegExp(`\\b${x}'s\\b`, "gi"), "its").replace(new RegExp(`\\b${x}\\b`, "gi"), "it").replace(/^it\b/, "It").replace(/^its\b/, "Its");
/** It really asked about x (so a "never asks" check can't pass while nothing is built). */
const aboutIt = (q: string) => /\bits?\b/.test(q.split(/(?<=[.?])\s+/).pop()!); // its last sentence: "What is more?" is not
const real = (qs: readonly string[]) => qs.length > 0 && qs.every(aboutIt);
const SKIP = "I don't know.";
/** "Learn more about x." then each question it asks, answered by answer(q), until it asks no more (at most 20) or asks
 * the same thing twice in a row. Checks the whole walk: it asked something, every question is about x ("it"), one
 * question at a time (none in what it says), and it ends. A reply like "What is more?" is not about x, so a check on
 * what it never asks can't pass just because nothing is built. */
function learnMore(c: Chat, x: string, answer: (q: string) => string = () => SKIP): string[] {
  const qs: string[] = [], extra: string[] = []; let r = run(c, `Learn more about ${x}.`);
  for (let i = 0; i < 20 && r.asks !== null && norm(r.asks, x) !== qs[qs.length - 1]; i++) {
    extra.push(...r.says.filter((s) => s.includes("?"))); qs.push(norm(r.asks, x)); r = run(c, answer(qs[qs.length - 1]!));
  }
  const off = qs.filter((q) => !aboutIt(q));
  check(`"${x}": asks about it, one question at a time, and stops`, qs.length > 0 && off.length === 0 && extra.length === 0 && r.asks === null,
    `not about it [${off.join("; ")}] also asked [${extra.join("; ")}] last [${text(r)}]`);
  return qs;
}
const sameSet = (a: readonly string[], want: readonly string[]) => a.length === want.length && want.every((w) => a.includes(w));
const diff = (a: readonly string[], want: readonly string[]) => `missing [${want.filter((w) => !a.includes(w)).join("; ")}] extra [${a.filter((w) => !want.includes(w)).join("; ")}] asked [${a.join("; ")}]`;
const once = (a: readonly string[]) => new Set(a).size === a.length;
/** The choices of a closed question "... Is it a mammal or a bird, or none of these?", or null if it is not one. */
const choices = (q: string) => { const m = /Is it (.*), or none of these\?$/.exec(q); return m === null ? null : m[1]!.split(/, | or /).map((w) => w.replace(/^an? /, "")); };

// the concepts, by hand. No animal is taught: the user names them.
const KINDS = ["A creature is a thing.", "A creature can eat.", "A creature can reproduce.", "A creature can live.", "An animal is a creature.",
  "An animal can move.", "An animal has a body."];
const QUESTION_LINES = ["If a thing can eat, ask what it eats.", "If a thing can move, ask how it moves.", "If a thing has a body, ask what its body has.",
  "If a thing can reproduce, ask what its babies are called.", "If a thing can live, ask where it lives."];
const FIVE = ["What does it eat?", "How does it move?", "What does its body have?", "What are its babies called?", "Where does it live?"];
const COLOR_LINE = "If a thing can have a color, ask what color it is."; // thing's own fact (frozen part): it can have a color
const SOME = ["Some animals can walk.", "Some animals can swim.", "Some animals can fly."];
const WAYS = ["Walking is moving on legs.", "Swimming is moving in water.", "Flying is moving in the air.", "If a thing can walk, ask how many legs it has."];
const CAN = ["Can it walk?", "Can it swim?", "Can it fly?"], LEGS = "How many legs does it have?";

// 0 the checks check themselves (no pass by luck)
check("self-check: the name is made \"it\"", norm("What does a tiger's body have?", "a tiger") === "What does its body have?" && norm("What does a tiger eat?", "a tiger") === "What does it eat?");
check("self-check: \"What is more?\" is not a question about it", aboutIt("What does it eat?") && aboutIt("What type of animal is it? Is it a bird, or none of these?") && !aboutIt("I know more is a word, but not what it means here. What is more?"));
check("self-check: a question asked twice is caught", !once([...FIVE, FIVE[0]!]));
check("self-check: a missing or an extra question is caught", !sameSet(FIVE.slice(1), FIVE) && !sameSet([...FIVE.slice(1), "Can it fly?"], FIVE));
check("self-check: the choices of a closed question", JSON.stringify(choices("What type of animal is it? Is it a mammal, a bird or a fish, or none of these?")) === '["mammal","bird","fish"]' && choices("Can it fly?") === null);

// 1 a tiger under animal: the five questions, each once, and nothing stored as a fact
log.push("== a tiger: the five questions"); let c = new Chat(b);
teach(c, [...KINDS, ...QUESTION_LINES]);
const before = c.pad.model.links.length;
teach(c, ["A tiger is an animal."]);
const placed = c.pad.model.links.length - before;
{ const qs = learnMore(c, "a tiger");
  check("a tiger: the five questions, each once, nothing else", once(qs) && sameSet(qs, FIVE), diff(qs, FIVE)); }
{ const t = say(c, "Can a tiger fly?"); check("Can a tiger fly? (\"I don't know.\": nothing was taught about flying)", t.startsWith("I don't know."), t); }
// the same placing in a chat with no question lines stores the same: the questions are not facts
{ const c0 = new Chat(b); for (const l of KINDS) c0.run(l); const b0 = c0.pad.model.links.length; c0.run("A tiger is an animal.");
  check("placing a tiger stores only that it is an animal (the questions are not stored as facts)", placed === c0.pad.model.links.length - b0, `${placed} vs ${c0.pad.model.links.length - b0}`); }

// 2 a fact already known is not asked; "What does it eat?" still is
log.push("== a fact already known"); c = new Chat(b);
teach(c, [...KINDS, ...QUESTION_LINES, "A lion is an animal.", "A lion can eat."]);
{ const qs = learnMore(c, "a lion");
  check("a lion that can eat: still \"What does it eat?\", never \"Can it eat?\"", qs.includes("What does it eat?") && !qs.includes("Can it eat?"), qs.join("; ")); }

// 3 a cup under thing: only thing's questions (never eat, move, body, babies or live)
log.push("== a cup: only thing's questions"); c = new Chat(b);
teach(c, [...KINDS, ...QUESTION_LINES, COLOR_LINE, "A cup is a thing.", "A tiger is an animal."]);
{ const qs = learnMore(c, "a cup"); check("a cup: only \"What color is it?\"", sameSet(qs, ["What color is it?"]), diff(qs, ["What color is it?"])); }
{ const qs = learnMore(c, "a tiger"); check("a tiger: the five and thing's color question", once(qs) && sameSet(qs, [...FIVE, "What color is it?"]), diff(qs, [...FIVE, "What color is it?"])); }

// 4 "some": "Can it walk/swim/fly?" one by one, for an animal named before "some" was taught too; never inherited
log.push("== some animals can"); c = new Chat(b);
teach(c, [...KINDS, COLOR_LINE, "A penguin is an animal.", "A cup is a thing.", ...SOME, ...WAYS]);
{ const qs = learnMore(c, "a penguin"); // the penguin was named before "some" was taught
  check("a penguin (named first): walk, swim and fly asked, each once, as yes or no", once(qs) && CAN.every((q) => qs.includes(q)), qs.join("; ")); }
{ const qs = learnMore(c, "a cup"); check("a cup: never asked if it can walk, swim or fly (some ANIMALS)", real(qs) && !qs.some((q) => CAN.includes(q)), qs.join("; ")); }
for (const w of ["walk", "swim", "fly"]) { const t = say(c, `Can a penguin ${w}?`); check(`Can a penguin ${w}? ("I don't know.", never yes: "some" is not inherited)`, t.startsWith("I don't know.") && !t.startsWith("Yes."), t); }
{ const t = say(c, "Can some animals swim?"); check("Can some animals swim? (yes)", t.startsWith("Yes."), t); }

// 5 the next question is picked after each answer: legs only if it can walk; an answer is not asked again
log.push("== the next question after each answer"); c = new Chat(b);
teach(c, [...KINDS, ...SOME, ...WAYS, "A whale is an animal.", "A tiger is an animal.", "A seal is an animal.", "A seal can swim."]);
{ const qs = learnMore(c, "a whale", (q) => (q === "Can it walk?" ? "No." : SKIP));
  check("a whale that can't walk: never asked about legs", qs.includes("Can it walk?") && !qs.includes(LEGS), qs.join("; ")); }
{ const qs = learnMore(c, "a tiger", (q) => (q === "Can it walk?" ? "Yes." : SKIP));
  check("a tiger that can walk: asked about legs, after the walk question", qs.includes(LEGS) && qs.indexOf(LEGS) > qs.indexOf("Can it walk?") && qs.indexOf("Can it walk?") >= 0, qs.join("; ")); }
{ const t = say(c, "Can a tiger walk?"); check("Can a tiger walk? (yes: the answer was kept)", t.startsWith("Yes."), t); }
{ const qs = learnMore(c, "a tiger"); check("a tiger again: \"Can it walk?\" not asked twice", real(qs) && !qs.includes("Can it walk?"), qs.join("; ")); }
{ const qs = learnMore(c, "a seal"); check("a seal taught to swim: \"Can it swim?\" not asked", !qs.includes("Can it swim?") && qs.includes("Can it walk?"), qs.join("; ")); }

// 6 an answer with no concept behind it ("krill") is an open doubt: it does not stop the questions
log.push("== an answer it has no concept for"); c = new Chat(b);
teach(c, [...KINDS, ...QUESTION_LINES, "A whale is an animal."]);
{ const qs = learnMore(c, "a whale", (q) => (q === "What does it eat?" ? "Krill." : SKIP));
  check("a whale that eats krill: the questions go on after \"Krill.\"", qs.includes("What does it eat?") && qs.length === FIVE.length && sameSet(qs, FIVE), diff(qs, FIVE)); }

// 7 applying a concept: one closed question, the kinds taught under animal at that moment, ending "or none of these?"
log.push("== what type of animal"); c = new Chat(b);
teach(c, [...KINDS, "A mammal is an animal.", "A bird is an animal.", "A fox is an animal."]);
const closed = (qs: readonly string[]) => qs.filter((q) => choices(q) !== null);
{ const cq = closed(learnMore(c, "a fox"));
  check("a fox: one closed question, choices mammal and bird", cq.length === 1 && sameSet(choices(cq[0]!)!, ["mammal", "bird"]), cq.join("; ")); }
teach(c, ["A fish is an animal.", "A shark is an animal."]);
{ const cq = closed(learnMore(c, "a shark"));
  check("after \"A fish is an animal.\": the choices are mammal, bird and fish (no code change)", cq.length === 1 && sameSet(choices(cq[0]!)!, ["mammal", "bird", "fish"]), cq.join("; ")); }
{ const cq = closed(learnMore(c, "a fox")); check("the choices never hold the thing itself, a kind above it, or a thing named in the chat",
  cq.length === 1 && !["fox", "shark", "animal", "creature", "thing"].some((w) => choices(cq[0]!)!.includes(w)), cq.join("; ")); }
{ const c2 = new Chat(b); teach(c2, [...KINDS, COLOR_LINE, "A cup is a thing.", "A mammal is an animal.", "A bird is an animal."]);
  const qs = learnMore(c2, "a cup"); check("a cup: never asked which type of animal it is", real(qs) && !qs.some((q) => (choices(q) ?? []).includes("mammal")), qs.join("; ")); }

// 8 an unseen concept (in no code or data file) opens its question the same way, also for a thing named before it
const UNSEEN = ["gadget", "glow", "lamp"];
const files = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? files(p) : [p]; });
// the spelling list (data/wordlist) holds every English word, so it is left out; it gives no word a meaning
const inCode = UNSEEN.filter((w) => [...files("src"), ...files("data").filter((p) => !p.includes("wordlist") && !p.includes("SCOWL")), ...files("page").filter((p) => !p.includes("/out/") && !p.endsWith("app.js"))]
  .some((p) => new RegExp(`\\b${w}`, "i").test(readFileSync(p, "utf8"))));
check(`the unseen words are in no code or data file (${UNSEEN.join(", ")})`, inCode.length === 0, inCode.join(", "));
log.push("== an unseen concept"); c = new Chat(b);
teach(c, ["A gadget is a thing.", "A lamp is a gadget.", "A gadget can glow.", "If a thing can glow, ask what color it glows."]);
{ const qs = learnMore(c, "a lamp"); check("a lamp (named before the line): \"What color does it glow?\", once", qs.filter((q) => q === "What color does it glow?").length === 1, qs.join("; ")); }
{ const t = say(c, "Can a lamp glow?"); check("Can a lamp glow? (yes, from its kind: a fact, not a question)", t.startsWith("Yes."), t); }

check("the brain is unchanged by the chats", b.model.links.length === n && b.model.links[n - 1] === last);
writeFileSync(new URL("./qc-questions-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} questions-from-concepts checks pass`);
if (fail > 0) process.exit(1);
