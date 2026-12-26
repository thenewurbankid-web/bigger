/** Basics 3 lesson: An, with its own small test (a telling line, a yes/no question, a "What is" question, and a line
 * that must not be stored wrongly). Loaded on the frozen part and the page lessons. Writes basics-3-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { BASICS_3, PAGE_LESSONS } from "../../src/model/lessons";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const say = (b: Bigger, line: string) => {
  const n = b.model.links.length, r = b.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
  const stored = b.model.links.slice(n).map((l) => `${l.from} -${l.rel}${l.not ? " (not)" : ""}-> ${l.to}`);
  log.push(`> ${line}\n  ${t}\n  stored: ${stored.length ? stored.join("; ") : "nothing"}`);
  return { t, stored };
};
const fresh = () => { const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l); return b; };
const lesson = (name: string) => BASICS_3.find((c) => c.name === name)!;
const is = (b: Bigger, line: string, want: string) => { const { t } = say(b, line); check(line, t === want, t); };

log.push("== An");
const b = fresh();
// "an" is taught as an article the same way "a" is: any one of a kind
const [means, article] = lesson("An").lines;
const m = say(b, means!);
check(means!, m.t === `Learned: ${means}` && m.stored.join("; ") === "an -article-> any", `${m.t} | ${m.stored.join("; ")}`);
const a = say(b, article!);
check(article!, a.t.startsWith(`Learned: ${article}`) && a.stored.includes("an -extends-> article"), `${a.t} | ${a.stored.join("; ")}`);
// telling line: "an" is read as the article, so only apple is stored, never "an" or "an apple"
const tell = say(b, "An apple is a red thing.");
check("An apple is a red thing.", tell.t.startsWith("Learned: An apple is a red thing."), tell.t);
check("\"An apple is a red thing.\" stores apple, never \"an\"", tell.stored.includes("apple -extends-> red thing") && !tell.stored.some((s) => /^an\b/.test(s) || / an\b/.test(s)), tell.stored.join("; "));
is(b, "Is an apple a red thing?", "Yes. An apple is a red thing.");
is(b, "What is an apple?", "An apple is a red thing. It can have a name, a color, a size and a shape.");
// must not: the line is never turned round
check("Is a red thing an apple? never yes", !say(b, "Is a red thing an apple?").t.startsWith("Yes"));
// "an" being an article does not stop it being read as one: a line after it still works
const egg = say(b, "An egg is an object.");
check("An egg is an object.", egg.t.startsWith("Learned: An egg is an object.") && egg.stored.includes("egg -extends-> object"), `${egg.t} | ${egg.stored.join("; ")}`);

writeFileSync(new URL("./basics-3-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} basics 3 checks pass`);
if (fail > 0) process.exit(1);
