/** MN3: every question Bigger can ask has readable answers. For each question: make Bigger ask it, then give it at
 * least three natural answers, each in a new chat. An answer is read when the reply has no error, nothing it could not
 * read, and something learned or said. Some answers are then asked back, so an "OK." with nothing kept does not pass.
 * A question whose answers Bigger can't read is not asked. The last part keeps this for later lessons: every question
 * in Bigger's words (one that ends with "?") must be in the table below, or in NOT_ASKED_BACK with its reason.
 * From the live page: "What does living mean?" then "living means to live" gave "What is means?". Written before it
 * is built, so it fails until then. asked-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
import type { Said } from "../../src/model/model";
import { SAY, READER_SAY, SHAPE_SAY, EQUALS_SAY, ERROR_SAY, QA_SAY } from "../../src/model/words";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const text = (r: Said) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
const run = (c: Chat, l: string) => { const r = c.run(l); log.push(`> ${l}`, `  ${text(r)}`); return r; };
const readable = (r: Said) => r.error === undefined && r.couldNot.length === 0 && (r.learned.length > 0 || r.says.length > 0);

/** One question Bigger asks: where it comes from in Bigger's words, how to make Bigger ask it, and natural answers.
 * back: a question to ask after an answer, and a word its reply must have (the answer was kept, not only "OK."). */
type Asked = { readonly from: string; readonly before: readonly string[]; readonly say: string; readonly asks: string; readonly answers: readonly string[]; readonly back?: { readonly answer: string; readonly ask: string; readonly has: string }[] };
const ASKED: readonly Asked[] = [
  { from: "newWord", before: [], say: "An animal is a living thing.", asks: "What does living mean?",
    answers: ["Living means alive.", "living means to live", "Living means it is alive.", "Living is being alive.", "A living thing is alive."],
    back: [{ answer: "Living means alive.", ask: "What does living mean?", has: "alive" }, { answer: "Living is being alive.", ask: "What is living?", has: "alive" }] },
  { from: "newWord", before: [], say: "A cup is a red thing.", asks: "What does red mean?",
    answers: ["Red is a color.", "Red means a color.", "It is a color."],
    back: [{ answer: "Red is a color.", ask: "What does red mean?", has: "color" }, { answer: "It is a color.", ask: "What is red?", has: "color" }] }, // "it" is red, not a thing named It
  { from: "newWord", before: [], say: "A mub is a blick.", asks: "What does blick mean?",
    answers: ["A blick is a cup.", "Blick means a cup.", "It is a cup."],
    back: [{ answer: "A blick is a cup.", ask: "What is a blick?", has: "cup" }, { answer: "It is a cup.", ask: "What is a blick?", has: "cup" }] },
  { from: "ERROR_SAY.whatIs", before: ["Rex is a dog."], say: "Rex runs.", asks: "What is runs?",
    answers: ["Runs means moves fast.", "To run is to move fast.", "Running is moving fast."] },
  // the owner's second line answers "What is means?", a question Bigger asked about its own word
  { from: "ERROR_SAY.whatIs", before: ["An animal is a living thing."], say: "living means to live", asks: "What is means?",
    answers: ["means is when thing is something", "Means says what a word is.", "Means tells what a word is."] },
  { from: "QA_SAY.whichThing", before: [], say: "Is a?", asks: "Which thing do you mean?", answers: ["A cup.", "a cup", "The cup."] },
  { from: "QA_SAY.oneOrMore", before: ["A cup is an object."], say: "What is the cups?", asks: "Do you mean one cup or more?",
    answers: ["One.", "One cup.", "More than one."], back: [{ answer: "One.", ask: "What is a cup?", has: "object" }] },
  { from: "SAY.openPlace", before: [], say: "You are a", asks: "You are a what?", answers: ["a robot", "A robot.", "A helper robot."],
    back: [{ answer: "A robot.", ask: "What are you?", has: "robot" }] },
  { from: "QA_SAY.whatAbout", before: [], say: "A cup?", asks: "What do you want to know about a cup?", answers: ["What it is.", "What a cup is.", "Its color."] },
  { from: "QA_SAY.askOrTell", before: [], say: "A cup is an object?", asks: "Are you asking me or telling me?", answers: ["Asking.", "I am asking.", "Telling."] },
  { from: "SAY.frozenClash", before: [], say: "Your name is Max.", asks: "Did you mean something else?", answers: ["Yes.", "No.", "No, your name is Bigger."] },
];

/** Questions whose answer is the same line said again another way: that line is checked by its own lesson's test. */
const NOT_ASKED_BACK: Readonly<Record<string, string>> = {
  "READER_SAY.cannotRead": "say it another way", "ERROR_SAY.unclear": "say it another way", "ERROR_SAY.noOpen": "say it another way",
  "ERROR_SAY.cannotPlace": "say it another way",
};

for (const q of ASKED) {
  log.push(`== ${q.from}: ${q.asks}`);
  { const c = new Chat(b); for (const l of q.before) run(c, l); const t = text(run(c, q.say)); check(`"${q.say}" asks "${q.asks}"`, t.endsWith(q.asks), t); }
  check(`"${q.asks}" has at least three answers listed`, q.answers.length >= 3, String(q.answers.length));
  for (const a of q.answers) {
    const c = new Chat(b); for (const l of q.before) run(c, l); run(c, q.say);
    const r = run(c, a), t = text(r);
    check(`"${q.asks}" -> "${a}" is read`, readable(r), t);
    check(`"${q.asks}" -> "${a}" is not the same question again`, !t.endsWith(q.asks), t);
  }
  for (const k of q.back ?? []) {
    const c = new Chat(b); for (const l of q.before) run(c, l); run(c, q.say); run(c, k.answer);
    const t = text(run(c, k.ask));
    check(`"${q.asks}" -> "${k.answer}", then "${k.ask}" has "${k.has}"`, t.toLowerCase().includes(k.has), t);
  }
}

// every question in Bigger's words is in the table or has a reason: a new question needs its answers before it is asked
log.push("== every question in Bigger's words");
const groups = { SAY, READER_SAY, SHAPE_SAY, EQUALS_SAY, ERROR_SAY, QA_SAY } as Record<string, Record<string, unknown>>;
const listed = new Set(ASKED.map((q) => q.from));
for (const [g, words] of Object.entries(groups)) for (const [k, v] of Object.entries(words)) {
  if (typeof v !== "string" || !v.includes("?")) continue;
  const key = `${g}.${k}`;
  check(`${key} ("${v}") has answers listed`, listed.has(key) || key in NOT_ASKED_BACK, "Bigger can ask this, but no readable answers are listed for it");
}

writeFileSync(new URL("./asked-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
