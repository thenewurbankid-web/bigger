/** The question lesson, part 5 (2.3): a question inside a line that carries its own facts. "A cup, a jug, a plate.
 * Which is better?" is two sentences, read one after another; the answer comes with both reasons. Checked in use mode
 * and lesson mode, with and without the part 5 lines, and on lines it must not answer. Writes inside-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { QA_NESTED, QA_POSITIONS, QA_SEED, QA_WHICH, THINGS_PART_ONE } from "../../src/model/lessons";
import { sentencesOf, type Bigger } from "../../src/model/bigger";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const brain = (which: readonly string[]) => { const b = loadFrozen(); for (const l of [...QA_SEED, ...QA_POSITIONS, ...QA_NESTED, ...which, ...THINGS_PART_ONE, "A cup is an object.", "A jug is an object.", "A plate is an object."]) b.run(l); return b; };
const text = (r: ReturnType<Bigger["run"]>) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
const say = (who: Bigger | Chat, l: string) => { const r = who.run(l), t = text(r); log.push(`> ${l}\n  ${t}`); return { t, r }; };
const DONE = "A cup, a jug, a plate. Which is better?", CUP = "The cup. It is first, and what is first is always better.";

const b = brain(QA_WHICH);
for (const l of QA_WHICH) check(`read: ${l}`, b.model.links.some((k) => k.sentence === l));

log.push("== sentences");
check("two sentences are split", sentencesOf(DONE).join(" | ") === "A cup, a jug, a plate. | Which is better?");
check("one sentence stays whole", sentencesOf("Which is better?").length === 1);
check("not split inside quotes", sentencesOf('"What does a word mean?" asks for its meaning.').length === 1);
check("not split before a small letter", sentencesOf("A cup. which is better?").length === 1);

log.push("", "== use mode (the page)");
const c = new Chat(b), n = c.pad.model.links.length;
const done = say(c, DONE);
check("done when: the exact reply", done.t === CUP, done.t);
check("only the list is kept, nothing from the question", c.pad.model.links.slice(n).every((k) => k.rel === "item") && c.pad.model.links.length - n === 3);
check("the brain is not changed", !b.model.links.some((k) => k.sentence === "A cup, a jug, a plate."));
check("the thinking shows both sentences", done.r.thinking.filter((x) => x.fn === "bigger.ts sentencesOf").length === 2);
check("Which is better? alone: the list said last", say(c, "Which is better?").t === CUP);
check("another list, another first", say(c, "A plate, a jug. Which is better?").t === "The plate. It is first, and what is first is always better.");
check("Is the plate better? yes with both reasons", say(c, "Is the plate better?").t === "Yes. The plate is first, and what is first is always better.");
check("Is the jug better? not first, so not known (never a made-up no)", say(c, "Is the jug better?").t.startsWith("I don't know."));
say(c, "The jug is first.");
check("two things first: not sure, so no thing is named", say(c, "Which is better?").t === "I don't know.");

const two = new Chat(brain([...QA_WHICH, "What is last is always better."]));
say(two, "A cup, a jug, a plate.");
check("two rules pick two things: not sure, so no thing is named", say(two, "Which is better?").t === "I don't know.");
check("each one still has its reason", say(two, "Is the plate better?").t === "Yes. The plate is last, and what is last is always better.");

log.push("", "== lesson mode");
const l = brain(QA_WHICH), got = say(l, DONE);
check("lesson mode says what it learned, then the answer", got.t === `Learned: A cup, a jug, a plate. ${CUP}`, got.t);

log.push("", "== lines it must not answer");
const c2 = new Chat(brain(QA_WHICH));
const mub = say(c2, "A cup is a mub. Which is better?");
check("a fact with a new word asks about it, and the question is not answered", mub.t === "What does mub mean?" && mub.r.says.length === 0, mub.t);
check("no list in the chat: it does not name a thing", say(new Chat(brain(QA_WHICH)), "Which is better?").t === "I don't know.");

log.push("", "== without part 5");
const o = new Chat(brain([]));
const nw = say(o, DONE);
check("without the which lines, no thing is named", !nw.t.includes("The cup."), nw.t);
const noRule = new Chat(brain(QA_WHICH.slice(0, 2)));
const nr = say(noRule, DONE);
check("without the rule: the list is kept, and better is a new word", nr.t === "OK. What does better mean?", nr.t);

writeFileSync(new URL("./inside-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} question-inside checks pass`);
if (fail > 0) process.exit(1);
