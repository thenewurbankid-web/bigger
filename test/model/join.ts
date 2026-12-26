/** 1.4 Joining words: "And joins things." and "And joins sentences." are taught lines, so lists and joined sentences
 * are read from them, not from a word in code. Other words than the lesson's. Use mode: kept for this chat only. join-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const n = b.model.links.length;
let c = new Chat(b);
const say = (l: string) => { const r = c.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${l}\n  ${t}`); return t; };
const run = (want: [string, string][]) => { for (const [q, a] of want) { const t = say(q); check(q, t === a, t); } };
log.push("== a list with a count");
run([
  ["A towel and three jugs.", "OK."],
  ["How many jugs are there?", "Three."], // the three of "three jugs", no names: only the number
  ["How many towels are there?", "One."],
  ["How many objects are there?", "Four."], // a towel and the jugs are objects
  ["How many tables are there?", "I don't know. The tables are not in the list."],
  ["What is last?", "The three jugs are last."], // more than one: said as the list said it, never "the jug"
  ["Is the jug last?", "I don't know. The three jugs are last."], // "the jug" is one, the list said three
  ["Is the towel first?", "Yes. The towel is first."],
  ["Kai is a person.", "OK."],
  ["How many people are there?", "One: Kai."], // named things, not from the list
]);
log.push("== a counted thing first, a new chat"); c = new Chat(b);
run([
  ["Two plates and a towel.", "OK."],
  ["What is first?", "The two plates are first."],
  ["Is the plate first?", "I don't know. The two plates are first."],
  ["Is the towel first?", "No. The two plates are first."],
  ["What is last?", "The towel is last."],
]);
log.push("== joined sentences, a new chat"); c = new Chat(b);
run([
  ["A table is an object and a lamp is a thing.", "OK."],
  ["Is a lamp a thing?", "Yes. A lamp is a thing."],
  ["Zed is a person and Kai is a person and Lu is a person.", "OK."], // three parts
  ["How many people?", "Three: Zed, Kai and Lu."],
  ["Is Lu a person?", "Yes. Lu is a person."],
  ["Is Lu a thing?", "Yes. Lu is a person, and a person is a thing."],
  ["Is Lu an object?", "I don't know. I know that Lu is a person, and a person is a thing."], // no "no" without a taught not
  ["A rug is an object and a rug is a blorp.", "What does blorp mean?"], // that part's one question
  ["Is a rug an object?", "I don't know."], // the good part was not kept on its own
]);
const think = c.run("A mat is an object and a cot is an object.").thinking.map((s) => s.say).join(" ");
check("the thinking says the parts were read on a copy first", think.includes("joins sentences, so I read each part on a copy first") && think.includes("Every part can be read"), think);
check("the brain is unchanged by the chat", b.model.links.length === n);
log.push("== no joining word taught: a list with and is not read as one");
const bare = loadFrozen(); for (const l of PAGE_LESSONS.filter((l) => !/ joins /.test(l))) bare.run(l);
c = new Chat(bare);
{ const t = say("A towel and a jug."); check("without \"And joins things.\" the list is not read", t !== "OK.", t); }
{ const t = say("A towel, a jug, a cup."); check("commas still make a list", t === "OK.", t); }
writeFileSync(new URL("./join-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} joining checks pass`);
if (fail > 0) process.exit(1);
