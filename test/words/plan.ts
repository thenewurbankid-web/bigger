// The word-shapes test plan: each set of lines, and what Bigger says to the last one.
// Lines marked later are in the plan but not built yet; they are shown, not failed.
import { readFileSync } from "node:fs";
import type { Entry } from "../../page/words/kinds";
import { makeBigger } from "../../page/words/walk";

const words: Record<string, Entry> = JSON.parse(readFileSync(new URL("../../data/dictionary/words.json", import.meta.url), "utf8")).words;
const dictionary = (w: string) => words[w];
const known = ["Program is a thing", "Bigger is a program"];
const feeling = ["Feeling is a property", "Well is a feeling", ...known];
const well = "A dictionary says a well is a deep hole or shaft dug or drilled to obtain water or oil or gas or brine. Is that the well Bigger has?";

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
  { lines: [...feeling, "Bigger has a well", "no"], says: "What is the well that Bigger has?" },
  { lines: [...feeling, "Bigger has a well", "no", "Bigger has a well"], says: well },
  { lines: ["Thing is a"], says: "Thing is a what?" },
  { lines: [...known, "Bigger is a thing"], says: "Bigger is a program or Bigger is a thing?" },
  { lines: [...feeling, "Bigger is not feeling well"], says: "What kind of thing is Bigger?", later: true },
];

let failed = 0;
for (const c of plan) {
  const bigger = makeBigger(dictionary);
  const replies = c.lines.map((l) => bigger.reply(l));
  const last = replies[replies.length - 1]!;
  const got = last.ok ? null : last.question;
  const pass = got === c.says;
  if (!pass && !c.later) failed++;
  console.log(`${pass ? "ok  " : c.later ? "later" : "FAIL"} ${c.lines.join(" / ")} -> ${got ?? "ok"}${pass ? "" : ` (want ${c.says ?? "ok"})`}`);
}
const note = makeBigger(dictionary).reply("Bigger is a program");
const noted = !note.ok && note.note?.startsWith("A dictionary says program can mean: a series of steps");
if (!noted) failed++;
console.log(`${noted ? "ok  " : "FAIL"} "What is program?" shows what a dictionary says, as a label: ${note.ok ? "" : note.note}`);
console.log(`${failed === 0 ? "ok  " : "FAIL"} word shapes plan`);
if (failed > 0) process.exit(1);
