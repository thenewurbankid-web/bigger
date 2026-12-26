/** The Who lesson (BIGA-123): its lines are learned, and the reader uses the find atom (BIGA-313): "GZA is someone who
 * raps." keeps that GZA raps, and "Who raps?" names GZA. An action that isn't taught is asked about, never kept, and is
 * never answered with a name. The full checks for "who" are the little words checks (BIGA-118). Loaded on the frozen part
 * and the page lessons. Writes who-run.txt. */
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

log.push("== Who: the find atom, and nothing kept or made up for an action that isn't taught");
b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
for (const l of ["A person is a thing.", "Rap is an action.", "GZA is a person."]) is(b, l, `Learned: ${l}`);
{ const r = say(b, "GZA is someone who raps."); check(`"GZA is someone who raps." is kept`, r.stored.join() === "gza -does-> rap", r.stored.join("; ")); }
{ const r = say(b, "GZA is someone who blorps."); check(`"GZA is someone who blorps." is not kept`, r.stored.length === 0 && /blorps/.test(r.t) && !r.t.startsWith("Learned"), r.t); }
is(b, "Who raps?", "GZA is someone who raps.");
{ const { t } = say(b, "Who blorps?"); check("Who blorps? names nobody", t.startsWith("I don't know") && !/\bGZA\b/.test(t), t); }

log.push("== Action ending: an action said about one named thing");
for (const [l, want] of [["GZA raps.", "gza -does-> rap"], ["GZA can rap.", "gza -can-> rap"]] as const) { const r = say(b, l); check(`"${l}" is kept`, r.stored.join() === want, r.stored.join("; ")); }
for (const l of ["GZA blorps.", "GZA can blorp."]) { const r = say(b, l); check(`"${l}" is asked about`, r.stored.length === 0 && /blorp/.test(r.t) && /\?$/.test(r.t), r.t); }
is(b, "Is a cup an object?", "Yes. A cup is an object."); // lines that worked before read the same

writeFileSync(new URL("./who-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} who checks pass`);
if (fail > 0) process.exit(1);
