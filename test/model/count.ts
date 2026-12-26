/** R7 Counting, 2.5 How many: "How many people?" counts the people known in the chat and names them, from taught lines
 * only ("How many asks about a number.", the numbers in order). Use mode: kept for this chat only. count-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const n = b.model.links.length, last = b.model.links[n - 1];
let c = new Chat(b);
const say = (l: string) => { const r = c.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${l}\n  ${t}`); return t; };
const run = (want: [string, string][]) => { for (const [q, a] of want) { const t = say(q); check(q, t === a, t); } };
log.push("== a chat");
run([
  ["How many people?", "I don't know of any people."], // none told: never "zero" or a guess
  ["Anna is a person.", "OK."],
  ["Ben is a person.", "OK."],
  ["How many people?", "Two: Anna and Ben."], // the ticket's line
  ["Mia is a person.", "OK."],
  ["How many people?", "Three: Anna, Ben and Mia."],
  ["How many person?", "Do you mean people?"], // one of a kind: asks back, never counts it
  ["How many dogs?", "What does dogs mean?"], // a word it doesn't know
  ["How many people are there?", "Three: Anna, Ben and Mia."], // "Are there asks if things are." (BIGA-103)
  ["How many people are here?", "I could not read \"people are here\" as one thing, so I don't know what you are asking."], // not taught: asks
  ["How many cups?", "I don't know of any cups."], // a kind with nothing of it told
  ["How many letters?", "I don't know. I know more letters than I can count: I can count only up to ten."], // past the last taught number
]);
const think = c.run("How many people?").thinking.map((s) => s.say).join(" ");
check("the thinking says what it counted", think.includes("three people: Anna, Ben and Mia"), think);
check("the brain is unchanged by the chat", b.model.links.length === n && b.model.links[n - 1] === last);
log.push("== a new chat, other names and a kind under person");
c = new Chat(b);
run([
  ["How many people?", "I don't know of any people."], // a new chat doesn't know Anna or Ben
  ["A child is a person.", "OK."],
  ["Tom is a child.", "OK."],
  ["How many people?", "One: Tom."],
  ["Zoe is a person.", "OK."],
  ["How many people?", "Two: Tom and Zoe."],
]);
writeFileSync(new URL("./count-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} counting checks pass`);
if (fail > 0) process.exit(1);
