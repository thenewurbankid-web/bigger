// "Is" as equals for a property: one taught line, "Is, for a property, means equals.", on a copy of
// the frozen brain (the frozen part is not changed). Run: npx tsx test/model/equals.ts
import { seeded } from "./seed";
import { writeFileSync } from "node:fs";
import { Bigger } from "../../src/model/bigger";
import { BASE_LESSON, WORD_LINES } from "../../src/model/lessons";
import { loadFrozen } from "../../src/model/frozen";
import { generate } from "../../src/model/gen";
export const EQUALS_LINES: readonly string[] = ["Is, for a property, means equals."];
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean) => { if (ok) pass++; else fail++; log.push(`${ok ? "ok  " : "FAIL"} ${name}`); };
const run = (b: Bigger, line: string) => {
  const before = b.model.links.length, r = b.run(line);
  const out = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
  const stored = b.model.links.slice(before).map((l) => `${l.from} -${l.rel}${l.not ? " (not)" : ""}-> ${l.to} · "${l.sentence}"`);
  log.push(`> ${line}\n  ${out}\n  stored: ${stored.length ? stored.join("; ") : "nothing"}`);
  return { out, stored };
};
const b = seeded(loadFrozen());
for (const l of EQUALS_LINES) run(b, l);
let r = run(b, "Your name is Bigger.");
check("same value again: known, nothing stored", r.stored.length === 0 && r.out.startsWith("I know that"));
r = run(b, "Bigger is your name.");
check("the other order: the same answer, nothing stored", r.stored.length === 0 && r.out.startsWith("I know that"));
r = run(b, "Your name is Max.");
check("another value: a doubt naming the frozen line, nothing stored", r.stored.length === 0 && r.out.includes("that part is frozen"));
r = run(b, "Max is your name.");
check("the other order: the same doubt", r.stored.length === 0 && r.out.includes("that part is frozen"));
r = run(b, "Is your name Bigger?"); check("question: yes", r.out === "Yes. My name is Bigger."); // wording from the taught "Yes means it is true." (was "Yes, my name is Bigger.")
r = run(b, "Is Bigger your name?"); check("question, other order: yes", r.out === "Yes. My name is Bigger.");
r = run(b, "Is your name Max?"); check("question: no, with the known value", r.out === "No. My name is Bigger."); // was "No, my name is Bigger, not Max."
// a value not known yet: set after the yes, both orders make the same links
const c = seeded(loadFrozen()); for (const l of EQUALS_LINES) run(c, l); run(c, "A thing can have a color.");
const d = seeded(loadFrozen()); for (const l of EQUALS_LINES) run(d, l); run(d, "A thing can have a color.");
const c1 = run(c, "Your color is blue."), d1 = run(d, "Blue is your color.");
const same = (x: string) => x.replace(/"(Your color is blue|Blue is your color)\."/g, "<typed>");
check("a new value: the same question in both orders (each names its own sentence)", same(c1.out) === same(d1.out) && c1.stored.length === 0);
const c2 = run(c, "Yes."), d2 = run(d, "Yes.");
check("first yes: the same next question", same(c2.out) === same(d2.out));
const c3 = run(c, "Yes."), d3 = run(d, "Yes.");
c2.stored.push(...c3.stored); d2.stored.push(...d3.stored);
const strip = (xs: string[]) => xs.map((x) => x.replace(/ · ".*"$/, ""));
check("after the yeses: the same links in both orders (stored in the asked words), and each typed line kept as told", JSON.stringify(c2.stored) === JSON.stringify(d2.stored) && c.model.told.some((t) => t.sentence === "Your color is blue.") && d.model.told.some((t) => t.sentence === "Blue is your color."));
void strip;
r = run(c, "Your color is red.");
check("not frozen: another value asks which is right", r.out.includes("Which is right?") && r.stored.length === 0);
// kinds stay one way; a word that is not a property is not a value
const e = seeded(loadFrozen()); for (const l of EQUALS_LINES) run(e, l);
run(e, "An animal is a thing."); r = run(e, "A dog is an animal.");
run(e, "Is an animal a dog?");
check("A dog is an animal.: a kind, one way (an animal is not made a dog)", e.model.links.some((l) => l.from === "dog" && l.rel === "extends" && l.to === "animal") && !e.model.links.some((l) => l.from === "animal" && l.rel === "extends" && l.to === "dog"));
run(e, "A friend is a thing."); r = run(e, "Bigger is your friend.");
check("Bigger is your friend.: not stored as a name", r.stored.every((x) => !x.includes("-value->")) && !e.model.told.some((t) => t.prop === "friend"));
// without the line (a Bigger taught the base lesson less that one line): as before
const f = new Bigger(); for (const l of [...WORD_LINES, ...BASE_LESSON.filter((x) => !x.includes("means equals")), "Yes.", "Yes."]) f.run(l); seeded(f);
r = run(f, "Is your name Bigger?");
check("without the equals line nothing changes", !r.out.startsWith("Yes"));
log.push("", "generated code (with the equals line):", ...generate(b.model).split("\n").filter((x) => /equals|const you|Your name|name\?: |class Word|class You/.test(x)));
log.push(`\n${pass} of ${pass + fail} equals checks pass`);
console.log(log.join("\n")); writeFileSync(new URL("./equals-run.txt", import.meta.url), log.join("\n") + "\n");
if (fail > 0) process.exit(1);
