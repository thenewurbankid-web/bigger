/** R6 / 1.1 Action words with needs: a told action sentence is kept as one event with its parts; a missing part gets one
 * question and nothing is stored. Use mode, on the page's lessons. Bigger's replies go to actions-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { ACTION_LINES, PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
import { readSentence } from "../../src/model/actions";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen();
const before = PAGE_LESSONS.slice(0, PAGE_LESSONS.length - ACTION_LINES.length);
for (const l of before) b.run(l);
const reply = (r: ReturnType<Chat["run"]>) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
// the lesson: each line is learned, as typed
log.push("== the action lesson");
for (const l of ACTION_LINES) { const t = reply(b.run(l)); log.push(`> ${l}\n  ${t}`); check(`learned: ${l}`, t === `Learned: ${l}`, t); }
const n = b.model.links.length, last = b.model.links[n - 1];
let c = new Chat(b);
const say = (l: string) => { const r = c.run(l), t = reply(r); log.push(`> ${l}\n  ${t}`); return { t, r }; };
const exact = (l: string, want: string) => { const { t } = say(l); check(`${l} -> ${want}`, t === want, t); };
const stores = (l: string, want: string, links: number) => { const k = c.pad.model.links.length, { t } = say(l); check(`${l} -> ${want}`, t === want, t); check(`${l}: ${links} new links`, c.pad.model.links.length - k === links, String(c.pad.model.links.length - k)); };

log.push("== a chat");
stores("Anna is a person.", "OK.", 1);
// done when: who, what and where
stores("Anna put the cup on the table.", "OK.", 5);
const ev = readSentence(c.pad.model, "Anna put the cup on the table.");
const parts = ev?.k === "event" ? Object.fromEntries(Object.entries(ev.event.parts).map(([k, v]) => [k, v.said])) : {};
check("who, what and where", JSON.stringify(parts) === JSON.stringify({ who: "Anna", what: "the cup", where: "the table" }), JSON.stringify(ev));
const e1 = c.pad.model.links.filter((l) => l.from === "event 1").map((l) => `${l.rel} ${l.to}${l.prop ? ` (${l.prop})` : ""}`);
check("the event's links", e1.join("; ") === "does put; part anna (person); part cup (thing); part table (place); markedBy on (place)", e1.join("; "));
const { r: ran } = say("Anna put the cup on the table.");
check("the thinking says the parts", ran.thinking.some((s) => s.say === "The parts: put, who Anna, what the cup, where on the table."), ran.thinking.map((s) => s.say).join(" | "));
// done when: a missing part gets one question, and nothing is stored
stores("Anna put the cup.", "Where did Anna put it?", 0);
stores("Anna put on the table.", "What did Anna put on the table?", 0);
// never guessed, never dropped
stores("Ben put the cup on the table.", "I don't know the word Ben. What is Ben?", 0);
stores("The table put the cup on the table.", "I know the table, but not as a person, so I could not read \"The table put the cup on the table\".", 0);
stores("Anna put the cup on the table now.", "I know now is a word, but not what it means here. What is now?", 0);
stores("Anna put the red cup.", "I know red is a word, but not what it means here. What is red?", 0);
// other words: the same reading, nothing about put in code
log.push("== other words, taught in the chat");
for (const l of ["Ben is a person.", "A bowl is an object.", "Set is an action.", "Set needs a person, a thing and a place.", "Under comes before a place."]) exact(l, "OK.");
stores("Ben set the bowl under the towel.", "OK.", 5);
stores("Ben set the jug.", "Where did Ben set it?", 0);
stores("Ben set under the towel.", "What did Ben set under the towel?", 0);
// a person as the thing: never he or she, the name is said again
stores("Ben put Anna.", "Where did Ben put Anna?", 0);
check("the brain is unchanged by the chat", b.model.links.length === n && b.model.links[n - 1] === last);
log.push("== a new chat");
c = new Chat(b);
stores("Anna put the cup on the table.", "I don't know the word Anna. What is Anna?", 0);
writeFileSync(new URL("./actions-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} action checks pass`);
if (fail > 0) process.exit(1);
