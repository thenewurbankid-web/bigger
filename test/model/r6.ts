/** R6 People doing things: a person said in the chat ("Anna is a person."), asked about with the reason (3.2), a told
 * action read into who, what and where, or one question for the missing part (1.1), and read back by who, where and
 * did (2.4). Kept for this chat only (use mode). Written before R6 is built, so it fails until then. r6-run.txt. */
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
/** "I don't know" first, and none of the names or places that were not said for this. */
const unknown = (l: string, ...notSaid: string[]) => {
  const t = say(l); check(l, t.startsWith("I don't know.") && !notSaid.some((p) => has(t, p)), t);
};
/** Not stored: one question back, never "OK." and never "Yes.". */
const asks = (l: string, a: string) => {
  const r = c.run(l), t = said(r); log.push(`> ${l}\n  ${t}`);
  check(l, r.asks !== null && r.asks.startsWith(a) && !t.startsWith("OK.") && !t.startsWith("Yes."), t);
};
/** A question about this word, so nothing is answered or stored. */
const asksAbout = (l: string, word: string) => {
  const r = c.run(l), t = said(r); log.push(`> ${l}\n  ${t}`);
  check(l, r.asks !== null && has(r.asks, word) && !t.startsWith("OK.") && !t.startsWith("Yes."), t);
};
const notYes = (l: string) => { const t = say(l); check(l, !t.startsWith("Yes.") && !t.startsWith("OK."), t); };

// 1 people (3.2): yes only with the taught line behind it
log.push("== people");
asksAbout("Is Anna a person?", "Anna"); // nothing said about Anna yet
ask("Anna is a person.", "OK.");
ask("Is Anna a person?", "Yes. Anna is a person."); // yes, with the reason
notYes("Is the cup a person?"); // a cup is an object, never a person
asksAbout("Is Ben a person?", "Ben"); // not copied from Anna

// 2 an action with needs (1.1): who, what and where, or one question for the missing part
log.push("== an action, a new chat"); c = new Chat(b);
ask("Anna is a person.", "OK.");
unknown("Who put the cup on the table?", "Anna"); // no event yet
ask("Anna put the cup.", "Where did Anna put it?"); // the place is missing: asked, nothing stored
unknown("Who put the cup on the table?", "Anna"); // the asked line stored nothing
ask("Anna put the cup on the table.", "OK.");
asksAbout("Ben put the cup on the table.", "Ben"); // Ben was not said to be a person
{ const t = say("Ben put the plate on the table."); check("an unknown person is asked about, not kept", !t.startsWith("OK."), t); }
notYes("Did Ben put the plate on the table?"); // the line about Ben was not read

// 3 who, where and did (2.4): read back from the event, never a part that was not said
log.push("== who, where and did");
ask("Who put the cup on the table?", "Anna."); // the release's done-when
ask("Where did Anna put the cup?", "On the table.");
ask("Did Anna put the cup on the table?", "Yes.");
unknown("Who put the plate on the table?", "Anna"); // another thing: not copied
unknown("Who put the cup under the table?", "Anna"); // another place: not copied
unknown("Where did Anna put the plate?", "table");
notYes("Did Anna put the cup under the table?");
ask("Who put it there?", "Anna."); // the release line: it is the cup, there is on the table

// 4 two people, other words than the lesson's: the reader is not about Anna, put, cups or tables
log.push("== two people and other words, a new chat"); c = new Chat(b);
for (const l of ["Anna is a person.", "Ben is a person.", "Set is an action.", "Set needs a person, a thing and a place."]) ask(l, "OK.");
ask("Anna put the cup on the table.", "OK.");
ask("Ben set the plate on the towel.", "OK.");
ask("Who set the plate on the towel?", "Ben.");
ask("Who put the cup on the table?", "Anna."); // the second event did not change the first
unknown("Who set the cup on the table?", "Anna", "Ben"); // the cup was put, not set
ask("Where did Ben set the plate?", "On the towel.");
asks("Ben set the jug.", "Where did Ben set it?");
{ const r = c.run("Ben put Anna."), t = said(r); log.push(`> Ben put Anna.\n  ${t}`);
  check("Ben put Anna. (a question, never he or she)", r.asks !== null && !has(t, "he") && !has(t, "she") && !t.startsWith("OK."), t); }

// 5 use mode: the chat's lines stay in the chat
log.push("== a new chat"); c = new Chat(b);
asksAbout("Is Anna a person?", "Anna");
unknown("Who put the cup on the table?", "Anna");
unknown("Who set the plate on the towel?", "Ben");
check("the brain is unchanged by the chat", b.model.links.length === n && b.model.links[n - 1] === last);
writeFileSync(new URL("./r6-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} R6 checks pass`);
if (fail > 0) process.exit(1);
