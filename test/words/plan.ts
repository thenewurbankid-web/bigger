// The word-shapes test plan: each set of lines, and what Bigger says to the last one.
// Lines marked later are in the plan but not built yet; they are shown, not failed.
import { readFileSync } from "node:fs";
import type { Entry } from "../../page/words/kinds";
import { makeBigger } from "../../page/words/walk";

const words: Record<string, Entry> = JSON.parse(readFileSync(new URL("../../data/dictionary/words.json", import.meta.url), "utf8")).words;
const dictionary = (w: string) => words[w];
const wordFile = JSON.parse(readFileSync(new URL("../../page/words/words.json", import.meta.url), "utf8"));
/** A line of "yes" or "no" in a case stands for a press of the Yes or No button. */
const say = (bigger: ReturnType<typeof makeBigger>, line: string) =>
  line === "yes" || line === "no" ? bigger.answer(line === "yes") ?? { ok: false as const, question: "(nothing was waiting)" } : bigger.reply(line);
const known = ["Program is a thing", "Bigger is a program"];
const feeling = ["Feeling is a property", "Well is a feeling", ...known];
const well = "A dictionary says a well is a deep hole or shaft dug or drilled to obtain water or oil or gas or brine. An excavation is a hole in the ground made by excavating. Is a well, which is an excavation, a thing Bigger has?";
const dog = "A dictionary says a dog is a member of the genus Canis (probably descended from the common wolf) that has been domesticated by man since prehistoric times; occurs in many breeds. Is a dog, which is a domestic animal, an animal and a living thing, a thing Bigger has?";

type Case = { lines: string[]; says: string | null; later?: true };
const plan: Case[] = [
  { lines: ["Bigger"], says: "What is Bigger? Is Bigger a thing or a property?" },
  { lines: ["Bigger is a program"], says: "What is program?" },
  { lines: known, says: null },
  { lines: [...known, "Bigger has a name"], says: "What is the name of Bigger?" },
  { lines: [...known, "Bigger has height"], says: "What is the height of Bigger?" },
  // "finish" mostly takes nothing after it (WordNet's verb frames), so "Bigger has finished" is a whole sentence.
  { lines: [...known, "Bigger has finished"], says: null },
  { lines: [...known, "Bigger has written"], says: "What did Bigger write?" },
  { lines: [...known, "Bigger has slept"], says: null },
  { lines: [...feeling, "Bigger has a well"], says: well },
  { lines: [...feeling, "Bigger has a well", "yes"], says: null },
  { lines: [...feeling, "Bigger has a well", "yes", "Bigger has a well"], says: null },
  { lines: [...feeling, "Bigger has a well", "no"], says: "Which step is wrong: a well is an excavation or an excavation is a thing?" },
  { lines: [...feeling, "Bigger has a well", "no", "Bigger has a well"], says: well },
  // A new word the dictionary says is a thing: one question with the whole chain; yes keeps every link, no asks which step.
  { lines: [...known, "Bigger has a dog"], says: dog },
  { lines: [...known, "Bigger has a dog", "yes"], says: null },
  { lines: [...known, "Bigger has a dog", "no"], says: "Which step is wrong: a dog is a domestic animal, a domestic animal is an animal, an animal is a living thing or a living thing is a thing?" },
  { lines: [...known, "Bigger has a dog", "yes", "Dog is a thing"], says: "A dog is a domestic animal or Dog is a thing?" },
  { lines: ["Thing is a"], says: "Thing is a what?" },
  { lines: [...known, "Bigger is a thing"], says: "Bigger is a program or Bigger is a thing?" },
  { lines: [...feeling, "Bigger is not feeling well"], says: "What kind of thing is Bigger?", later: true },
];

let failed = 0;
for (const c of plan) {
  const bigger = makeBigger(wordFile, dictionary);
  const replies = c.lines.map((l) => say(bigger, l));
  const last = replies[replies.length - 1]!;
  const got = last.ok ? null : last.question;
  const pass = got === c.says;
  if (!pass && !c.later) failed++;
  console.log(`${pass ? "ok  " : c.later ? "later" : "FAIL"} ${c.lines.join(" / ")} -> ${got ?? "ok"}${pass ? "" : ` (want ${c.says ?? "ok"})`}`);
}
// A host's own store works the same as the page's Map, and a yes hands back the lines to keep.
const store = new Map();
const host = makeBigger(wordFile, dictionary, store);
for (const l of [...known, "Bigger has a dog"]) host.reply(l);
const yes = host.answer(true)!;
const handed = yes.ok && yes.kept?.length === 4 && yes.kept[0] === "A dog is a domestic animal." && store.has("dog");
if (!handed) failed++;
console.log(`${handed ? "ok  " : "FAIL"} a host's store gets every link, and kept lists them: ${yes.ok ? yes.kept?.join(" ") : ""}`);
// A typed "yes" is a line like any other: only a press answers.
const typed = makeBigger(wordFile, dictionary);
for (const l of [...known, "Bigger has a dog"]) typed.reply(l);
const typedYes = typed.reply("yes");
const pressOnly = !typedYes.ok && typed.known().every((k) => k.word !== "dog");
if (!pressOnly) failed++;
console.log(`${pressOnly ? "ok  " : "FAIL"} a typed yes keeps nothing: ${typedYes.ok ? "ok" : typedYes.question}`);
const note = makeBigger(wordFile, dictionary).reply("Bigger is a program");
const noted = !note.ok && note.note?.startsWith("A dictionary says program can mean: a series of steps");
if (!noted) failed++;
console.log(`${noted ? "ok  " : "FAIL"} "What is program?" shows what a dictionary says, as a label: ${note.ok ? "" : note.note}`);
console.log(`${failed === 0 ? "ok  " : "FAIL"} word shapes plan`);
if (failed > 0) process.exit(1);
