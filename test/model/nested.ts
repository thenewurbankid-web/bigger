/** The question lesson, part 4: a question inside a sentence is kept as a rule (condition -> result), never as its
 * answer; the answer is looked up each time. With and without the part 4 lines. Writes nested-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { QA_NESTED, QA_POSITIONS, QA_SEED, THINGS_PART_ONE } from "../../src/model/lessons";
import type { Bigger } from "../../src/model/bigger";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const brain = (nest: boolean) => { const b = loadFrozen(); for (const l of [...QA_SEED, ...QA_POSITIONS, ...(nest ? QA_NESTED : []), ...THINGS_PART_ONE, "A cup is an object.", "A table is an object."]) b.run(l); return b; };
const say = (b: Bigger, l: string) => { const n = b.model.links.length, r = b.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); const st = b.model.links.slice(n).map((k) => `${k.from} -${k.rel}-> ${k.to}`); log.push(`> ${l}\n  ${t}${st.length ? `\n  stored: ${st.join("; ")}` : ""}`); return { t, st }; };
const b = brain(true);
for (const l of QA_NESTED) check(`read: ${l}`, b.model.links.some((k) => k.sentence === l));
log.push("== with part 4");
const r1 = say(b, "What is first is always better.");
check("the rule is kept with the question in it, not an answer", r1.st.join() === "first -then-> better");
check("the cup is first: a state", say(b, "The cup is first.").st.join() === "cup -state-> first");
check("Is the cup better? yes with both reasons", say(b, "Is the cup better?").t === "Yes. The cup is first, and what is first is always better.");
check("Is the table better? I don't know, with the rule", say(b, "Is the table better?").t.startsWith("I don't know. I know that what is first is always better, but I don't know if the table is first."));
log.push("", "== without part 4");
const o = brain(false);
const r2 = say(o, "What is first is always better.");
check("without part 4 the line is not a question and nothing is stored", r2.st.length === 0 && r2.t.includes("is not a question to me"));
say(o, "The cup is first.");
check("without the rule, Is the cup better? has no yes", !say(o, "Is the cup better?").t.startsWith("Yes"));
writeFileSync(new URL("./nested-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} nested checks pass`);
if (fail > 0) process.exit(1);
