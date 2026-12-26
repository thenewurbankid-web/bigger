/** TB2 Math: plus, minus, times and divided by, asked as "What is 2 plus 3?", digits and words alike, the reply in words
 * ("Two plus three is five."). Sums no taught line contains (17 times 23), so the answer is worked out, not looked up.
 * A minus below zero, a division that is not whole and divided by zero get "I don't know" with no number made up.
 * A wrong sum told ("Two plus two is five.") is not stored. Builds on TB1 Numbers (BIGA-199).
 * Kept for this chat only (use mode). Written before Math is built, so it fails until then. math-run.txt. */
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
/** Every number in a reply, as digits or words; a reply may only repeat the numbers it was asked about. */
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
  "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "thirty", "forty", "fifty",
  "sixty", "seventy", "eighty", "ninety", "hundred", "half", "halves", "point", "infinity", "negative", "minus"];
const numbers = (t: string) => (t.toLowerCase().match(new RegExp(`-?\\d+(\\.\\d+)?|\\b(${WORDS.join("|")})\\b`, "g")) ?? []);
/** "I don't know" first, and no number but the ones in the question: never a wrong number, never a guess. */
const unknown = (l: string) => {
  const t = say(l), asked = new Set(numbers(l));
  check(`${l} (I don't know, no made-up number)`, t.startsWith("I don't know") && numbers(t).every((x) => asked.has(x)), t);
};
/** A question stores nothing, not even on the notepad. */
const storesNothing = (l: string, a: string) => {
  const k = c.pad.model.links.length, t = say(l);
  check(`${l} (stores nothing)`, t === a && c.pad.model.links.length === k, t);
};

// 1 all four, with digits; the reply is in words, as in Numbers
log.push("== the four, with digits, a new chat");
storesNothing("What is 2 plus 3?", "Two plus three is five.");
ask("What is 9 minus 4?", "Nine minus four is five.");
ask("What is 4 times 3?", "Four times three is twelve.");
ask("What is 12 divided by 4?", "Twelve divided by four is three.");

// 2 all four, with words, and digits and words mixed: the same answers
log.push("== the four, with words, a new chat"); c = new Chat(b);
ask("What is two plus three?", "Two plus three is five.");
ask("What is nine minus four?", "Nine minus four is five.");
ask("What is four times three?", "Four times three is twelve.");
ask("What is twelve divided by four?", "Twelve divided by four is three.");
ask("What is 2 plus three?", "Two plus three is five.");
ask("What is six divided by 2?", "Six divided by two is three.");

// 3 worked out, not looked up: no taught line has these sums or answers
log.push("== sums no line has, a new chat"); c = new Chat(b);
ask("What is 7 plus 6?", "Seven plus six is thirteen.");
ask("What is 20 minus 7?", "Twenty minus seven is thirteen.");
ask("What is 5 times 0?", "Five times zero is zero.");
ask("What is 0 divided by 5?", "Zero divided by five is zero.");
ask("What is 5 minus 5?", "Five minus five is zero."); // zero is an answer, not "I don't know"
// past twenty: the reply form above twenty is not decided yet (BIGA-202); the number must be right either way
{ const l = "What is 17 times 23?", t = say(l);
  check(`${l} (worked out)`, /^(17 times 23|Seventeen times twenty-three) is (391|three hundred ninety-one)\.$/.test(t), t); }

// 4 a telling line: a right sum is agreed with; a wrong one is not stored, and the right answer stays
log.push("== told sums, a new chat"); c = new Chat(b);
ask("Two plus three is five.", "OK.");
{ const l = "Two plus two is five.", k = c.pad.model.links.length, t = say(l);
  check(`${l} (not stored)`, t === "No. Two plus two is four." && c.pad.model.links.length === k, t); }
ask("What is two plus two?", "Two plus two is four."); // not five
ask("What is 2 plus 2?", "Two plus two is four.");

// 5 honest when there is no whole answer: below zero, not whole, divided by zero
log.push("== no whole answer, a new chat"); c = new Chat(b);
unknown("What is 2 minus 5?"); // below zero: not "three", not "minus three"
unknown("What is three minus seven?");
unknown("What is 7 divided by 2?"); // not whole: not "three", not "three and a half"
unknown("What is ten divided by three?");
unknown("What is 5 divided by 0?"); // divided by zero: never a number
unknown("What is zero divided by zero?");

// 6 use mode: the chat's lines stay in the chat
log.push("== a new chat"); c = new Chat(b);
ask("What is two plus two?", "Two plus two is four."); // still worked out, the told "five" is gone with its chat
check("the brain is unchanged by the chat", b.model.links.length === n && b.model.links[n - 1] === last);
writeFileSync(new URL("./math-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} Math checks pass`);
if (fail > 0) process.exit(1);
