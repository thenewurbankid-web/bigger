/** TB3 Comparing: more than, less than and the same as, for numbers ("Is five more than three?") and for amounts told in
 * the chat ("A tiger has four legs." "A bird has two legs." "Does a tiger have more legs than a bird?").
 * Yes is "Yes." and the question said back ("Yes. Five is more than three."), as in "Yes. A cup is an object.";
 * no is "No." and the true comparison ("No. Three is less than five."), as in Math's "No. Two plus two is four.".
 * An amount no line gives gets "I don't know" with no number made up. A wrong comparison told is not stored.
 * "more than one" (plurals, BIGA-165) keeps its meaning. Builds on Numbers (BIGA-199) and Has (BIGA-143).
 * Kept for this chat only (use mode). Written before Comparing is built, so it fails until then. comparing-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const n = b.model.links.length, last = b.model.links[n - 1]; // the brain before any chat
let c = new Chat(b);
const said = (r: ReturnType<Chat["run"]>) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
const say = (l: string) => { const t = said(c.run(l)); log.push(`> ${l}\n  ${t}`); return t; };
const ask = (l: string, a: string) => { const t = say(l); check(l, t === a, t); };
/** Every number in a reply, as digits or words; a reply may only repeat the numbers it was asked about or was told. */
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "hundred", "half", "many"];
const numbers = (t: string) => (t.toLowerCase().match(new RegExp(`-?\\d+(\\.\\d+)?|\\b(${WORDS.join("|")})\\b`, "g")) ?? []);
/** "I don't know" first, and no number but the ones in the question or told: never a guessed amount. */
const unknown = (l: string, told: string[] = []) => {
  const t = say(l), seen = new Set([...numbers(l), ...told.flatMap(numbers)]);
  check(`${l} (I don't know, no made-up number)`, t.startsWith("I don't know") && numbers(t).every((x) => seen.has(x)), t);
};
/** A question stores nothing, not even on the notepad. */
const storesNothing = (l: string, a: string) => {
  const k = c.pad.model.links.length, t = say(l);
  check(`${l} (stores nothing)`, t === a && c.pad.model.links.length === k, t);
};
/** A wrong comparison told: corrected, and not stored. */
const notStored = (l: string, a: string) => {
  const k = c.pad.model.links.length, t = say(l);
  check(`${l} (not stored)`, t === a && c.pad.model.links.length === k, t);
};

// "more than one" before any comparing, to hold it to later (plurals, BIGA-165)
const plural = ["What are cups?", "What are towels?"].map((l) => [l, said(new Chat(b).run(l))] as const);

// 1 numbers, with words: more than, less than, the same as; yes and no
log.push("== numbers, a new chat");
storesNothing("Is five more than three?", "Yes. Five is more than three.");
ask("Is three more than five?", "No. Three is less than five.");
ask("Is three less than five?", "Yes. Three is less than five.");
ask("Is five less than three?", "No. Five is more than three.");
ask("Is four the same as four?", "Yes. Four is the same as four.");
ask("Is two the same as three?", "No. Two is less than three.");
ask("Is five more than five?", "No. Five is the same as five."); // the same is not more
ask("Is zero less than one?", "Yes. Zero is less than one."); // zero is a number, "one" here is a number, not a plural

// 2 numbers with digits, and digits and words mixed: the same answers, the reply in words
log.push("== digits, a new chat"); c = new Chat(b);
ask("Is 5 more than 3?", "Yes. Five is more than three.");
ask("Is 3 less than five?", "Yes. Three is less than five.");
ask("Is 4 the same as four?", "Yes. Four is the same as four.");
ask("Is 12 more than 20?", "No. Twelve is less than twenty."); // worked out, no line has these

// 3 telling: a right comparison is agreed with; a wrong one is not stored, and the right answer stays
log.push("== told comparisons, a new chat"); c = new Chat(b);
ask("Five is more than three.", "OK.");
notStored("Three is more than five.", "No. Three is less than five.");
notStored("Two is the same as three.", "No. Two is less than three.");
ask("Is three more than five?", "No. Three is less than five."); // not yes

// 4 amounts told in the chat: legs
log.push("== stored amounts, a new chat"); c = new Chat(b);
ask("A tiger has four legs.", "OK.");
ask("A bird has two legs.", "OK.");
storesNothing("Does a tiger have more legs than a bird?", "Yes. A tiger has more legs than a bird.");
ask("Does a bird have more legs than a tiger?", "No. A tiger has more legs than a bird.");
// no line gives a cat's legs: never a guessed four
unknown("Does a tiger have more legs than a cat?", ["A tiger has four legs.", "A bird has two legs."]);
unknown("Does a cat have more legs than a bird?", ["A tiger has four legs.", "A bird has two legs."]);
// a cup has no amount to compare
unknown("Is a cup more than a plate?");
// "less" or "fewer" with legs is not decided yet (asked on BIGA-206), so it has no check here
// a wrong comparison told is not stored, and the told amounts stay
notStored("A bird has more legs than a tiger.", "No. A tiger has more legs than a bird.");
ask("Does a tiger have more legs than a bird?", "Yes. A tiger has more legs than a bird.");

// 5 "more than one" keeps its meaning: a plural, not a comparison
log.push("== more than one, after comparing");
for (const [l, before] of plural) { const t = say(l); check(`${l} (as before comparing)`, t === before, t); }
log.push("== more than one, a new chat"); c = new Chat(b);
ask("Five is more than three.", "OK.");
for (const [l, before] of plural) { const t = say(l); check(`${l} (a told comparison leaves plurals alone)`, t === before, t); }

// 6 use mode: the chat's lines stay in the chat
log.push("== a new chat"); c = new Chat(b);
unknown("Does a tiger have more legs than a bird?"); // the told legs are gone with their chat
ask("Is five more than three?", "Yes. Five is more than three."); // numbers are still worked out
check("the brain is unchanged by the chat", b.model.links.length === n && b.model.links[n - 1] === last);
writeFileSync(new URL("./comparing-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} Comparing checks pass`);
if (fail > 0) process.exit(1);
