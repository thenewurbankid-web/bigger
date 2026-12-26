/** Kinds lesson: living and non-living, with its own small test. The lines need the reader for "a living thing" and
 * "a non-living thing" (B1e); until then each line is learned or stores nothing, and each yes question is answered
 * right or not at all. Nothing is ever on both sides. Loaded on the frozen part and the page lessons. Writes kinds-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { BASICS_1, KINDS_1, PAGE_LESSONS } from "../../src/model/lessons";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const say = (b: Bigger, line: string) => {
  const n = b.model.links.length, r = b.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
  const stored = b.model.links.slice(n).map((l) => `${l.from} -${l.rel}${l.not ? " (not)" : ""}-> ${l.to}`);
  log.push(`> ${line}\n  ${t}\n  stored: ${stored.length ? stored.join("; ") : "nothing"}`);
  return { t, stored };
};

const b = loadFrozen();
for (const l of PAGE_LESSONS) b.run(l);
for (const c of BASICS_1) for (const l of c.lines) b.run(l);
log.push("== Living and non-living");
for (const l of KINDS_1[0].lines) {
  const r = say(b, l);
  check(`"${l}" is learned, or stores nothing`, r.t.startsWith(`Learned: ${l}`) || r.stored.length === 0, r.stored.join("; "));
}
for (const l of ["A boy is a human.", "A rose is a plant.", "A city is a place.", "A tiger is an animal.", "A cup is an object."]) say(b, l);
// each yes goes through the line that taught it, or waits
const yes = (q: string, want: string) => { const { t } = say(b, q); check(`${q} is answered, or waits`, t === want || !t.startsWith("Yes"), t); };
yes("Is a boy a living thing?", "Yes. A boy is a human, and a human is a living thing.");
yes("Is a rose a living thing?", "Yes. A rose is a plant, and a plant is a living thing.");
yes("Is a city a non-living thing?", "Yes. A city is a place, and a place is a non-living thing.");
yes("Is a cup a non-living thing?", "Yes. A cup is an object, and an object is a non-living thing.");
// never on both sides, and the "is a" lines are never turned round
for (const q of ["Is a tiger a non-living thing?", "Is a tiger an object?", "Is a boy an object?", "Is a cup a living thing?",
  "Is a city a living thing?", "Is a human a non-living thing?", "Is a living thing a human?", "Is a non-living thing an object?",
  "Is a plant an animal?", "Is a living thing a non-living thing?"]) check(`${q} never yes`, !say(b, q).t.startsWith("Yes"));

writeFileSync(new URL("./kinds-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} kinds checks pass`);
if (fail > 0) process.exit(1);
