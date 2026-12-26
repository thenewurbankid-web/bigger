/** Basics 1 lessons: Noun, Adjective and Reproduce, each with its own small test (a telling line, a yes/no question, a "What is"
 * question, and a line that must not be stored wrongly). Person, Animal and Living thing wait on the reader for
 * "a living thing"; until then their lines must store nothing. Loaded on the frozen part and the page lessons. Writes basics-1-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { BASICS_1, PAGE_LESSONS } from "../../src/model/lessons";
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
const lesson = (name: string) => BASICS_1.find((c) => c.name === name)!;
const is = (b: Bigger, line: string, want: string) => { const { t } = say(b, line); check(line, t === want, t); };

log.push("== Noun");
let b = fresh();
for (const l of lesson("Noun").lines) is(b, l, `Learned: ${l}`);
is(b, "Is a noun a word?", "Yes. A noun is a word.");
is(b, "What is a noun?", "A noun is a word.");
// the word and the thing stay apart: the word "tiger" is a noun, a tiger is an animal
const word = say(b, "\"Tiger\" is a noun.");
check("the word \"tiger\" is kept as the word, not the animal", word.stored.length > 0 && word.stored.every((s) => s.startsWith("\"tiger\"")), word.stored.join("; "));
say(b, "A tiger is an animal.");
check("Is a tiger a noun? never yes", !say(b, "Is a tiger a noun?").t.startsWith("Yes"));
check("Is a word a noun? never yes (a word can be a noun)", !say(b, "Is a word a noun?").t.startsWith("Yes"));

log.push("== Adjective");
b = fresh();
for (const l of lesson("Adjective").lines) is(b, l, `Learned: ${l}`);
is(b, "Is an adjective a word?", "Yes. An adjective is a word.");
is(b, "What is an adjective?", "An adjective is a word.");
check("Is an adjective a noun? never yes", !say(b, "Is an adjective a noun?").t.startsWith("Yes"));
// "red" in "a red thing" describes the cup; the cup is never stored as red's kind or as a kind "red"
say(b, "Red is a color.");
const red = say(b, "A cup is a red thing.");
check("\"A cup is a red thing.\" never stores the cup under red", !red.stored.some((s) => /^cup -extends-> red$/.test(s)), red.stored.join("; "));

log.push("== Reproduce");
b = fresh();
for (const l of lesson("Reproduce").lines) is(b, l, `Learned: ${l}`);
// a question about a word without "a" waits on E2 (a name in a question): the right answer, or no answer and nothing stored
const waits = (line: string, want: string) => { const r = say(b, line); check(`${line} is answered, or waits`, r.t === want || (r.stored.length === 0 && !r.t.startsWith("Yes") && !r.t.startsWith("Reproduce is")), r.t); };
waits("Is reproduce an action?", "Yes. Reproduce is an action.");
waits("What is reproduce?", "Reproduce is an action.");
check("Is an action reproduce? never yes", !say(b, "Is an action reproduce?").t.startsWith("Yes"));

log.push("== waiting on the reader for \"a living thing\"");
b = fresh();
for (const name of ["Living thing", "Person", "Animal"]) for (const l of lesson(name).lines) {
  const r = say(b, l);
  check(`"${l}" is learned, or stores nothing`, r.t.startsWith(`Learned: ${l}`) || r.stored.length === 0, r.stored.join("; "));
}
check("Is a person an animal? never yes", !say(b, "Is a person an animal?").t.startsWith("Yes"));
// the "can" lines are never turned round: a living thing is not stored as a person or an animal
check("Is a living thing a person? never yes", !say(b, "Is a living thing a person?").t.startsWith("Yes"));
check("Is a living thing an animal? never yes", !say(b, "Is a living thing an animal?").t.startsWith("Yes"));
// "can eat" stays on animal: once animal is a known kind, it is learned there and nowhere else
say(b, "A tiger is an animal.");
const eat = say(b, "An animal can eat.");
check("\"An animal can eat.\" is stored on animal only", eat.stored.length === 1 && eat.stored[0] === "animal -can-> eat", eat.stored.join("; "));

writeFileSync(new URL("./basics-1-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} basics 1 checks pass`);
if (fail > 0) process.exit(1);
