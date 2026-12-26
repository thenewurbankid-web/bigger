/** The Who lesson (BIGA-123): its lines are learned, and until the engine reads the find atom, a line with "who" is
 * asked about, never kept, and "Who raps?" never names anyone. The full checks for "who" are the little words checks
 * (BIGA-118); they pass once the reader uses the atom. Loaded on the frozen part and the page lessons. Writes who-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS, WHO } from "../../src/model/lessons";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const say = (b: Bigger, line: string) => {
  const n = b.model.links.length, r = b.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
  const stored = b.model.links.slice(n).map((l) => `${l.from} -${l.rel}-> ${l.to}`);
  log.push(`> ${line}\n  ${t}\n  stored: ${stored.length ? stored.join("; ") : "nothing"}`);
  return { t, stored };
};
const is = (b: Bigger, line: string, want: string) => { const { t } = say(b, line); check(line, t === want, t); };

log.push("== Who: the lines");
let b = loadFrozen();
for (const l of PAGE_LESSONS.filter((l) => !WHO.lines.includes(l))) b.run(l);
for (const l of WHO.lines) is(b, l, `Learned: ${l}`);

log.push("== Who: nothing kept or made up before the engine reads it");
b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
for (const l of ["A person is a thing.", "Rap is an action.", "GZA is a person."]) is(b, l, `Learned: ${l}`);
for (const l of ["GZA is someone who raps.", "RZA is someone who blorps."]) {
  const r = say(b, l);
  check(`"${l}" is not kept`, r.stored.length === 0 && !r.t.startsWith("OK."), r.t);
}
for (const q of ["Who raps?", "Who blorps?"]) { const { t } = say(b, q); check(`${q} names nobody`, !/\b(GZA|RZA)\b/.test(t), t); }
is(b, "Is a cup an object?", "Yes. A cup is an object."); // lines that worked before read the same

writeFileSync(new URL("./who-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} who checks pass`);
if (fail > 0) process.exit(1);
