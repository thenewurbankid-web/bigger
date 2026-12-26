/** Feelings lesson: "Is happy a thing?". Each lesson has its own small test. The linked lines (Adjective, Person) come
 * first, as Basics 1 teaches them. A question about a word with no "a" before it ("Is happy a thing?", "Is happiness a
 * feeling?") waits on the reader: it is answered right or not at all, never with a yes or a no it can't back. Loaded on
 * the frozen part and the page lessons. Writes feelings-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { FEELINGS_1, PAGE_LESSONS } from "../../src/model/lessons";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const say = (b: Bigger, line: string) => {
  const n = b.model.links.length, r = b.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
  const stored = b.model.links.slice(n).map((l) => `${l.from} -${l.rel}${l.not ? " (not)" : ""}-> ${l.to}`);
  log.push(`> ${line}\n  ${t}\n  stored: ${stored.length ? stored.join("; ") : "nothing"}`);
  return { t, stored };
};
const lesson = (name: string) => FEELINGS_1.find((c) => c.name === name)!;
const is = (b: Bigger, line: string, want: string) => { const { t } = say(b, line); check(line, t === want, t); };
const yesOrWaits = (b: Bigger, q: string, want: string) => { const { t } = say(b, q); check(`${q} is answered, or waits`, t === want || !/^(Yes|No)\b/.test(t), t); };

const b = loadFrozen();
for (const l of PAGE_LESSONS) b.run(l);
for (const l of ["An adjective is a word.", "A living thing is a thing.", "A person is a living thing."]) b.run(l);

log.push("== Feeling");
for (const l of lesson("Feeling").lines) { const { t } = say(b, l); check(`"${l}" is learned`, t.startsWith(`Learned: ${l}`), t); }
is(b, "Is a feeling a thing?", "Yes. A feeling is a thing.");
check("Is a thing a feeling? never yes", !say(b, "Is a thing a feeling?").t.startsWith("Yes"));
yesOrWaits(b, "Is happiness a feeling?", "Yes. Happiness is a feeling.");

log.push("== Happy");
const word = say(b, lesson("Happy").lines[0]!);
check("the word \"happy\" is kept as the word, as an adjective", word.stored.includes("\"happy\" -extends-> adjective") && word.stored.every((s) => !s.startsWith("happy ")), word.stored.join("; "));
for (const l of lesson("Happy").lines.slice(1)) { const { t } = say(b, l); check(`"${l}" is learned`, t.startsWith(`Learned: ${l}`), t); }
is(b, "Is a happy person a person?", "Yes. A happy person is a person.");
// "has" stays on a happy person: a person is never said to have happiness
check("happiness is had by a happy person only", b.model.links.filter((l) => l.rel === "has" && l.to === "happiness").every((l) => l.from === "happy person"));
check("Is a person a happy person? never yes", !say(b, "Is a person a happy person?").t.startsWith("Yes"));

log.push("== Is happy a thing?");
// the word is an adjective, not a thing: no yes through "a word is a thing", and no no without a taught not line
const want = "\"Happy\" is an adjective. A happy person has happiness, and happiness is a feeling.";
yesOrWaits(b, "Is happy a thing?", want);
check("Is happy a feeling? never yes (happiness is the feeling)", !say(b, "Is happy a feeling?").t.startsWith("Yes"));
check("Is happiness an adjective? never yes", !say(b, "Is happiness an adjective?").t.startsWith("Yes"));
check("Is red a thing? never yes", !say(b, "Is red a thing?").t.startsWith("Yes"));

writeFileSync(new URL("./feelings-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} feelings checks pass`);
if (fail > 0) process.exit(1);
