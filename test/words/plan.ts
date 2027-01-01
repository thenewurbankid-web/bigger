// The word-shapes test plan: each line, and the question Bigger should ask (or none).
// Lines marked later are in the plan but not built yet; they are shown, not failed.
import { makeBigger } from "../../page/words/walk";

type Case = { lines: string[]; asks: string | null; later?: true };
const plan: Case[] = [
  { lines: ["Bigger"], asks: "What is Bigger?" },
  { lines: ["Bigger is a program"], asks: "What is program?" },
  { lines: ["Program is a thing", "Bigger is a program"], asks: null },
  { lines: ["Program is a thing", "Bigger is a program", "Bigger has a name"], asks: "What is the name of Bigger?" },
  { lines: ["Program is a thing", "Bigger is a program", "Bigger has height"], asks: "What is the height of Bigger?" },
  { lines: ["Thing is a"], asks: "Thing is a what?" },
  { lines: ["Program is a thing", "Bigger is a program", "Bigger is a thing"], asks: "Bigger is a program or Bigger is a thing?" },
  { lines: ["Bigger"], asks: "What is Bigger? Is Bigger a thing or a property?", later: true },
  { lines: ["Program is a thing", "Bigger is a program", "Bigger has finished"], asks: "What did Bigger finish?", later: true },
];

let failed = 0;
for (const c of plan) {
  const bigger = makeBigger();
  const replies = c.lines.map((l) => bigger.reply(l));
  const last = replies[replies.length - 1]!;
  const got = last.ok ? null : last.question;
  const pass = got === c.asks;
  const tag = pass ? "ok  " : c.later ? "later" : "FAIL";
  if (!pass && !c.later) failed++;
  console.log(`${tag} ${c.lines.join(" / ")} -> ${got ?? "no question"}${pass ? "" : ` (want ${c.asks ?? "no question"})`}`);
}
console.log(`${failed === 0 ? "ok  " : "FAIL"} word shapes plan`);
if (failed > 0) process.exit(1);
