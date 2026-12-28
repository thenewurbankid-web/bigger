/** The Not lesson (BIGA-133): its lines are learned, and a line with "not" is never kept without its not, nor answered
 * "Yes". The full checks for "not" are the little words checks (BIGA-118); they pass once the reader keeps the not.
 * Loaded on the frozen part and the page lessons. Writes not-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { NOT, PAGE_LESSONS } from "../../src/model/lessons";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const say = (b: Bigger, line: string) => {
  const n = b.model.links.length, r = b.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
  const stored = b.model.links.slice(n).map((l) => `${l.from} -${l.rel}${l.not ? " (not)" : ""}-> ${l.to}`);
  log.push(`> ${line}\n  ${t}\n  stored: ${stored.length ? stored.join("; ") : "nothing"}`);
  return { t, stored };
};
const is = (b: Bigger, line: string, want: string) => { const { t } = say(b, line); check(line, t === want, t); };

log.push("== Not: the lines");
let b = loadFrozen();
for (const l of PAGE_LESSONS.filter((l) => !NOT.lines.includes(l))) b.run(l);
for (const l of NOT.lines) is(b, l, `Learned: ${l}`);

log.push("== Not: never kept without its not");
b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
is(b, "A city is a place.", "Learned: A city is a place.");
for (const [line, q] of [["America is not a place.", "Is America a place?"], ["A dog is not a city.", "Is a dog a city?"]] as const) {
  const r = say(b, line);
  check(`"${line}" stores nothing, or only with not`, r.stored.every((s) => s.includes("(not)")), r.stored.join("; "));
  check(`${q} never yes`, !say(b, q).t.startsWith("Yes"));
}
is(b, "Is a city a place?", "Yes. A city is a place."); // the not did not spread
is(b, "Is a cup an object?", "Yes. A cup is an object."); // lines that worked before read the same

writeFileSync(new URL("./not-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} not checks pass`);
if (fail > 0) process.exit(1);
