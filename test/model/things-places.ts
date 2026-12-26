/** 1.2 Things with a property, and places: "a red cup" (a taught value before the kind) and "on the table" (a taught word
 * before a place), read as parts of an action sentence. Use mode, on the page's lessons with COLOR_LINES and
 * PLACE_WORD_LINES. Written before the thing part reads values, so it fails until then. things-places-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { COLOR_LINES, PAGE_LESSONS, PLACE_WORD_LINES } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
import { readSentence } from "../../src/model/actions";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const reply = (r: ReturnType<Chat["run"]>) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
// the lesson: each line is learned, as typed
log.push("== the lesson");
for (const l of [...COLOR_LINES, ...PLACE_WORD_LINES]) { const t = reply(b.run(l)); log.push(`> ${l}\n  ${t}`); check(`learned: ${l}`, t === `Learned: ${l}`, t); }
const n = b.model.links.length, last = b.model.links[n - 1];
let c = new Chat(b);
const say = (l: string) => { const r = c.run(l), t = reply(r); log.push(`> ${l}\n  ${t}`); return { t, r }; };
const exact = (l: string, want: string) => { const { t } = say(l); check(`${l} -> ${want}`, t === want, t); };
const stores = (l: string, want: string, none = false) => { const k = c.pad.model.links.length, { t } = say(l); check(`${l} -> ${want}`, t === want, t); if (none) check(`${l}: nothing stored`, c.pad.model.links.length === k, String(c.pad.model.links.length - k)); };
const partsOf = (l: string) => { const ev = readSentence(c.pad.model, l); return ev?.k === "event" ? JSON.stringify(Object.fromEntries(Object.entries(ev.event.parts).map(([k, v]) => [k, v.said]))) : JSON.stringify(ev); };

log.push("== a chat");
exact("Anna is a person.", "OK.");
// done when: "a red cup" and "on the table"
stores("Anna put a red cup on the table.", "OK.");
check("who, what and where", partsOf("Anna put a red cup on the table.") === JSON.stringify({ who: "Anna", what: "a red cup", where: "the table" }), partsOf("Anna put a red cup on the table."));
check("red is kept, not dropped", c.pad.model.links.some((l) => l.to === "red" && l.sentence === "Anna put a red cup on the table."), c.pad.model.links.filter((l) => l.sentence === "Anna put a red cup on the table.").map((l) => `${l.from} ${l.rel} ${l.to}`).join("; "));
{ const { r } = say("Anna put a red cup on the table.");
  check("the thinking says the parts", r.thinking.some((s) => s.say === "The parts: put, who Anna, what a red cup, where on the table."), r.thinking.map((s) => s.say).join(" | ")); }
stores("Anna put the blue cup under the table.", "OK.");
check("the blue cup, under the table", partsOf("Anna put the blue cup under the table.") === JSON.stringify({ who: "Anna", what: "the blue cup", where: "the table" }), partsOf("Anna put the blue cup under the table."));
stores("Anna put a white towel in the jug.", "OK.");
check("a white towel, in the jug", partsOf("Anna put a white towel in the jug.") === JSON.stringify({ who: "Anna", what: "a white towel", where: "the jug" }), partsOf("Anna put a white towel in the jug."));
// a missing part: one question, nothing stored
stores("Anna put a red cup.", "Where did Anna put it?", true);
stores("Anna put on the table.", "What did Anna put on the table?", true);
// never guessed: a word that is not a taught value is asked about
stores("Anna put a pink cup on the table.", "I know pink is a word, but not what it means here. What is pink?", true);
stores("Anna put a big red cup on the table.", "I know big is a word, but not what it means here. What is big?", true);
stores("Anna put a red cup near the table.", "I know near is a word, but not what it means here. What is near?", true);
// a value with no thing after it is not a thing: not stored, and red is named
{ const k = c.pad.model.links.length, { t } = say("Anna put a red on the table.");
  check("a red on the table: not read as a thing", !t.startsWith("OK.") && /\bred\b/.test(t) && c.pad.model.links.length === k, t); }
// older lines still read the same
stores("Anna put the cup on the table.", "OK.");

// other words than the lesson's: a value and an action taught in the chat, so nothing is about red, cups or put
log.push("== other words, taught in the chat");
for (const l of ["Ben is a person.", "Set is an action.", "Set needs a person, a thing and a place.", "Pink is a color."]) exact(l, "OK.");
stores("Ben set a pink plate in the jug.", "OK.");
check("a pink plate, in the jug", partsOf("Ben set a pink plate in the jug.") === JSON.stringify({ who: "Ben", what: "a pink plate", where: "the jug" }), partsOf("Ben set a pink plate in the jug."));
stores("Ben set a green jug under the towel.", "OK.");
stores("Ben set a green jug.", "Where did Ben set it?", true);

// use mode: the chat's lines stay in the chat
check("the brain is unchanged by the chat", b.model.links.length === n && b.model.links[n - 1] === last);
log.push("== a new chat"); c = new Chat(b);
exact("Ben is a person.", "OK.");
stores("Ben put a pink cup on the table.", "I know pink is a word, but not what it means here. What is pink?", true);
writeFileSync(new URL("./things-places-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} things-and-places checks pass`);
if (fail > 0) process.exit(1);
