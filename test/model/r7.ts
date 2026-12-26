/** R7 Counting: "and" joins the things of a list ("A cup and two plates.") and two sentences on one line (1.4), and
 * "How many people?" counts what the chat said, with the names ("Two: Anna and Ben.") (2.5). Kept for this chat only
 * (use mode). Builds on R6 ("Anna is a person."). Written before R7 is built, so it fails until then. r7-run.txt. */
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
const ask = (l: string, a: string) => { const t = say(l); check(l, t.startsWith(a), t); };
const has = (t: string, p: string) => new RegExp(`\\b${p}\\b`, "i").test(t);
const COUNTS = ["none", "no", "zero", "one", "two", "three", "four", "\\d+"];
/** "I don't know" first, with no count and none of the names that were not said for this. */
const unknown = (l: string, ...notSaid: string[]) => {
  const t = say(l); check(l, t.startsWith("I don't know.") && ![...COUNTS, ...notSaid].some((p) => has(t, p)), t);
};
const notYes = (l: string) => { const t = say(l); check(l, !t.startsWith("Yes.") && !t.startsWith("OK."), t); };
/** A question stores nothing, not even on the notepad. */
const storesNothing = (l: string, a: string) => {
  const k = c.pad.model.links.length, t = say(l);
  check(`${l} (stores nothing)`, t.startsWith(a) && c.pad.model.links.length === k, t);
};

// 1 "and" in a list (1.4): the release's done-when, a count inside the list
log.push("== a list with and");
ask("A cup and two plates.", "OK.");
ask("What is first?", "The cup is first.");
ask("Is the cup first?", "Yes. The cup is first.");
ask("Is the jug first?", "I don't know. The jug is not in the list."); // never no, never yes
ask("How many plates are there?", "Two."); // the two of "two plates"
ask("How many cups are there?", "One.");
unknown("How many jugs are there?"); // no jug was said: not zero, not a guess
ask("A spoon and a bowl and a jug.", "OK."); // "and" twice, no commas
ask("What is first?", "The spoon is first.");
ask("What is last?", "The jug is last.");

// 2 two sentences joined by "and" (1.4): both are kept, or neither
log.push("== two sentences, a new chat"); c = new Chat(b);
ask("A bowl is an object and a spoon is an object.", "OK.");
ask("Is a bowl an object?", "Yes. A bowl is an object.");
ask("Is a spoon an object?", "Yes. A spoon is an object."); // the second half was read too
{ const t = say("A mug is an object and a fork is the."); // the second half has a part missing
  check("a joined line with one wrong half is not kept", !t.startsWith("OK."), t); }
notYes("Is a mug an object?"); // the good half was not kept on its own
ask("Anna is a person and Ben is a person.", "OK.");
ask("Is Ben a person?", "Yes. Ben is a person.");

// 3 how many (2.5): counted from what the chat said, with the names, never from a guess
log.push("== how many, a new chat"); c = new Chat(b);
unknown("How many people?", "Anna", "Ben"); // nobody said yet
ask("Anna is a person.", "OK.");
ask("Ben is a person.", "OK.");
storesNothing("How many people?", "Two: Anna and Ben."); // the release's done-when
ask("How many people are there?", "Two: Anna and Ben.");
ask("A cup and two plates.", "OK.");
ask("How many people?", "Two: Anna and Ben."); // the cup and the plates are not people
ask("Cara is a person.", "OK.");
ask("How many people?", "Three: Anna, Ben and Cara."); // not a fixed two
ask("How many plates are there?", "Two.");
unknown("How many towels are there?"); // a known kind, but no towel said in this chat

// 4 other names and the joined forms: the count is of people said, in any shape
log.push("== joined names, a new chat"); c = new Chat(b);
ask("Dev is a person and Eli is a person.", "OK.");
ask("How many people?", "Two: Dev and Eli.");
unknown("How many cups are there?", "Dev", "Eli"); // the brain knows what a cup is, but no cup was said

// 5 use mode: the chat's lines stay in the chat
log.push("== a new chat"); c = new Chat(b);
unknown("How many people?", "Anna", "Ben", "Cara", "Dev", "Eli");
unknown("How many plates are there?");
check("the brain is unchanged by the chat", b.model.links.length === n && b.model.links[n - 1] === last);
writeFileSync(new URL("./r7-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} R7 checks pass`);
if (fail > 0) process.exit(1);
