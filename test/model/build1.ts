/** Micro build 1: what works today, on the frozen part plus PAGE_LESSONS. Load time, then every reply. build1-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const t0 = performance.now(), b = loadFrozen(), t1 = performance.now();
const unread = PAGE_LESSONS.filter((l) => b.run(l).learned.length === 0);
const t2 = performance.now();
check("every page lesson line is read", unread.length === 0, unread.join(" / "));
log.push(`frozen part ${(t1 - t0).toFixed(0)} ms, ${PAGE_LESSONS.length} lesson lines ${(t2 - t1).toFixed(0)} ms`);
const say = (l: string) => { const r = b.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${l}\n  ${t}`); return t; };
const want: [string, string][] = [
  ["What is your name?", "My name is Bigger."],
  ["What is a cup?", "A cup is an object. It is in space. It has a place, and it can have a name, a color, a size and a shape."],
  ["What are plates?", "Plates are objects."],
  ["Is a towel an object?", "Yes. A towel is an object."],
  ["Is a jug a thing?", "Yes. A jug is an object, and an object is a thing."],
  ["Is a table a place?", "I don't know."],
  ["What is a spoon?", "What does spoon mean?"],
  ["What is cups?", "Do you mean one cup or more?"],
  ["A cup?", "What do you want to know about a cup?"],
  ["A cup is an object?", "Are you asking me or telling me?"],
  ["What is first is always better.", "Learned: What is first is always better."],
  ["The jug is first.", "Learned: The jug is first."],
  ["Is the jug better?", "Yes. The jug is first, and what is first is always better."],
  ["Is the plate better?", "I don't know. I know that what is first is always better, but I don't know if the plate is first."],
];
for (const [q, a] of want) { const t = say(q); check(q, t.startsWith(a), t); }
writeFileSync(new URL("./build1-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(log[0]); console.log(`${pass} of ${pass + fail} build 1 checks pass`);
if (fail > 0) process.exit(1);
