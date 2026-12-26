/** 5.2d All words A to Z: every word in the brain, each opening a card that holds only the brain's own links and the exact lines that taught them. */
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { linksFrom } from "../../src/model/model";
import { allWords, byFirstLetter, cardOf } from "../../page/words";
let pass = 0, fail = 0;
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const m = b.model, before = m.links.length, reply = b.run("What is a cup?").says.join(" ");
const words = allWords(m);
check("every word the brain holds is listed once", words.length === new Set(words).size && words.length >= 47418, String(words.length));
const az = byFirstLetter(words);
check("the words sit under their first letter, A to Z", [...az.keys()].join("") === "abcdefghijklmnopqrstuvwxyz" && [...az.values()].flat().length === words.length, [...az.keys()].join(""));
const cards = words.map((w) => cardOf(m, w));
const exact = cards.every((c) => {
  const facts = c.lines.flatMap((l) => l.facts.flatMap((f) => f.to.map((to) => [l.sentence, f.rel, f.not, f.prop ?? null, to].join("|"))));
  const links = linksFrom(m, c.word).map((l) => [l.sentence, l.rel, l.not === true, l.prop ?? null, l.to].join("|"));
  return facts.length === links.length && facts.every((f) => links.includes(f));
});
check("every card holds exactly the word's links: none added, none left out", exact);
check("every card line is a sentence the brain was taught, word for word", cards.every((c) => c.lines.every((l) => linksFrom(m, c.word).some((k) => k.sentence === l.sentence))));
const cup = cardOf(m, "cup");
check("a home thing's card says what it is and the line that taught it", cup.meaning && cup.kinds.includes("object") && cup.lines.some((l) => l.sentence === "A cup is an object."), JSON.stringify(cup.kinds));
const spelt = cards.find((c) => !c.meaning)!;
check("a spelling-only word's card says so, from its word-list line", spelt !== undefined && spelt.lines.length > 0 && spelt.lines.every((l) => l.frozen));
check("opening the cards teaches nothing and changes no reply", m.links.length === before && b.run("What is a cup?").says.join(" ") === reply);
console.log(`${pass} of ${pass + fail} word card checks pass`);
if (fail > 0) process.exit(1);
