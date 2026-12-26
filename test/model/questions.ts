/** The question lesson, parts 1, 2 and 5. The coordinator's
 * table, then the same lines with the lesson taken out. Writes questions-run.txt with every reply and its trace. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { QA_POSITIONS, QA_SEED, THINGS_PART_ONE } from "../../src/model/lessons";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const say = (b: Bigger, line: string) => {
  const n = b.model.links.length, r = b.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
  log.push(`> ${line}\n  ${t}${r.trace?.length ? `\n  steps: ${r.trace.join(" | ")}` : ""}${b.model.links.length > n ? `\n  stored ${b.model.links.length - n}` : ""}`);
  return { t, stored: b.model.links.length - n };
};
const brain = (seed: boolean) => { const b = loadFrozen(); for (const l of [...(seed ? [...QA_SEED, ...QA_POSITIONS] : []), ...THINGS_PART_ONE, "Cups means more than one cup."]) b.run(l); return b; };
const b = brain(true);
log.push("== with the question lesson");
for (const l of QA_SEED) check(`the lesson line is read: ${l}`, b.model.links.some((k) => k.sentence === l));
const table: [string, (t: string, n: number) => boolean][] = [
  ["A cup is an object.", (t, n) => t === "Learned: A cup is an object." && n === 1],
  ["What is a cup?", (t) => t.startsWith("A cup is an object.")],
  ["What are cups?", (t) => t.startsWith("Cups are objects.")],
  ["Is a cup an object?", (t) => t === "Yes. A cup is an object."],
  ["Is a cup a place?", (t) => t.startsWith("I don't know.")],
  ["What is cups?", (t) => t === "Do you mean one cup or more?"],
  ["What is first is always better.", (t, n) => n === 0 && t.includes("is not a question to me")],
  ["What is first is always better", (t, n) => n === 0 && t.includes("is not a question to me")],
  ["Cup a is what?", (t, n) => n === 0 && t === "Are you asking me or telling me?"],
  ["A cup is an object?", (t, n) => n === 0 && t === "Are you asking me or telling me?"],
  ["Is a cup an object", (t, n) => n === 0 && t === "Yes. A cup is an object."],
  ["A cup?", (t) => t === "What do you want to know about a cup?"],
  ["What is?", (t) => t === "Which thing do you mean?"],
  ["What is your name?", (t) => t === "My name is Bigger."],
  ["Is your name Max?", (t) => t === "No. My name is Bigger."],
  ["A zib is a thing.", (_, n) => n === 1],
  ["What is a zib?", (t) => t.startsWith("A zib is a thing.")],
  ["Is a zib a letter?", (t) => t.startsWith("I don't know.")],
  ["A zib is a mub.", (t, n) => n === 0 && t === "What does mub mean?"],
  ["What is a jug?", (t, n) => n === 0 && t === "What does jug mean?"], // never seen with "a": a new word asks its meaning
  ["What is your color?", (t) => t.startsWith("I don't know.")], // never seen with "your"
  ["What you say is right", (_, n) => n === 0],
  ["Is what you say right?", (_, n) => n === 0],
  ["Do the dishes.", (_, n) => n === 0],
];
for (const [l, ok] of table) { const r = say(b, l); check(l, ok(r.t, r.stored), r.t); }
log.push("", "== the same lines with the question lesson taken out");
const off = brain(false);
let answered = 0;
for (const [l] of table) { const r = say(off, l); if (l.endsWith("?") && !r.t.startsWith("I don't know what a question is") && !r.t.startsWith("I can't answer questions yet")) answered++; }
check("without the lesson no question is answered", answered === 0, `${answered} answered`);
writeFileSync(new URL("./questions-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} question checks pass`);
if (fail > 0) process.exit(1);
