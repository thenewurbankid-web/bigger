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
log.push("== a part asks yes or no: the question waits with the whole line, a new chat"); c = new Chat(b);
const color = "I'm not sure color is my property. I know: you told me \"Your color is Blue.\"; a thing has properties; I am a thing. Color is Bigger's property. Is that right?";
const blue = "I'm not sure Blue is the value of my color. I know: you told me \"Your color is Blue.\". Blue is the value of Bigger's color. Is that right?";
run([
  ["Your color is Blue and Mo is a person.", color],
  ["Is Mo a person?", "I could not read \"Mo a person\" as one thing, so I don't know what you are asking."], // nothing kept while it waits
  ["Yes.", blue], // no "OK." yet: the yes is kept only with the whole line
  ["Yes.", "OK."],
  ["Is Mo a person?", "Yes. Mo is a person."],
  ["What is your color?", "My color is Blue."],
]);
{ c = new Chat(b); say("Your color is Blue and Mo is a person."); const think = c.run("Yes.").thinking.map((s) => s.say).join(" ");
  check("the thinking says the yes reads the whole line again", think.includes("That yes is for a part of") && think.includes("every part or none"), think); }
log.push("== a yes for a part, and another part can't be read: none kept, a new chat"); c = new Chat(b);
run([
  ["Your color is Blue and Mo is a blorp.", color],
  ["Yes.", blue],
  ["Yes.", "What does blorp mean?"],
  ["What is your color?", "I don't know."], // the yeses were not kept on their own
]);
log.push("== no to both: unsure, the line is not kept, a new chat"); c = new Chat(b);
run([
  ["Your color is Blue and Mo is a person.", color],
  ["No.", "Color is not Bigger's property. Is that right?"],
  ["No.", "I will stay unsure about it, and not ask again unless you teach me something new about it."],
  ["Is Mo a person?", "I could not read \"Mo a person\" as one thing, so I don't know what you are asking."],
]);
log.push("== no, then yes to the not sentence: only that answer is kept, a new chat"); c = new Chat(b);
run([
  ["Your color is Blue and Mo is a person.", color],
  ["No.", "Color is not Bigger's property. Is that right?"],
]);
{ const r = c.run("Yes."), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "), think = r.thinking.map((s) => s.say).join(" ");
  log.push(`> Yes.\n  ${t}`); check("Yes. (to the not sentence)", t === "OK.", t);
  check("the thinking says only that answer is kept", think.includes("You said no to a part of") && !think.includes("can't be read"), think); }
run([["Is Mo a person?", "I could not read \"Mo a person\" as one thing, so I don't know what you are asking."]]);
check("the brain is unchanged by the waiting chats", b.model.links.length === n);
log.push("== no joining word taught: a list with and is not read as one");
const bare = loadFrozen(); for (const l of PAGE_LESSONS.filter((l) => !/ joins /.test(l))) bare.run(l);
c = new Chat(bare);
{ const t = say("A towel and a jug."); check("without \"And joins things.\" the list is not read", t !== "OK.", t); }
{ const t = say("A towel, a jug, a cup."); check("commas still make a list", t === "OK.", t); }
writeFileSync(new URL("./join-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} joining checks pass`);
if (fail > 0) process.exit(1);
