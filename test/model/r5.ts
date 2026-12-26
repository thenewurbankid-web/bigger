/** R5 Places: a place said of a thing in the chat ("The cup is on the table."), with on, in and under (1.2), answered
 * ("Where is the cup?", part of 2.4), and moved ("Move the cup under the table."), where the last move wins (4.4). Kept
 * for this chat only (use mode). Written before R5 is built, so it fails until then. r5-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
let c = new Chat(b);
const said = (r: ReturnType<Chat["run"]>) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
const say = (l: string) => { const t = said(c.run(l)); log.push(`> ${l}\n  ${t}`); return t; };
const ask = (l: string, a: string) => { const t = say(l); check(l, t.startsWith(a), t); };
const has = (t: string, p: string) => new RegExp(`\\b${p}\\b`, "i").test(t);
/** "I don't know" first, about this thing, and no place made up for it. */
const unknown = (l: string, thing: string, ...notSaid: string[]) => {
  const t = say(l); check(l, t.startsWith("I don't know.") && has(t, thing) && !notSaid.some((p) => has(t, p)), t);
};
/** Not stored: one question back that names the word it could not read, never "OK.". */
const asksAbout = (l: string, word: string) => { const r = c.run(l), t = said(r); log.push(`> ${l}\n  ${t}`); check(l, r.asks !== null && has(r.asks, word) && !t.startsWith("OK."), t); };

// 1 the page brain: on, in and under (1.2) and where (2.4), with the release line
log.push("== the page brain");
unknown("Where is the cup?", "cup", "on the table"); // nothing said yet
ask("The cup is on the table.", "OK.");
ask("Where is the cup?", "The cup is on the table.");
unknown("Where is the plate?", "plate", "on the table"); // not copied from the cup
unknown("Where is the table?", "table", "under the cup"); // the table's place was not said, and is not turned round
ask("The plate is under the table.", "OK.");
ask("Where is the plate?", "The plate is under the table.");
ask("The towel is in the jug.", "OK.");
ask("Where is the towel?", "The towel is in the jug.");
ask("Where is the cup?", "The cup is on the table."); // the other places did not change it
asksAbout("The cup is near the table.", "near"); // not a taught place word: asked about, not stored
ask("Where is the cup?", "The cup is on the table."); // the unread line changed nothing

// 2 moves (4.4): the last place wins, and only the moved thing moves
log.push("== moves, a new chat"); c = new Chat(b);
ask("The cup is on the table.", "OK.");
ask("Move the cup.", "Where do I move the cup?"); // one short question for the missing place
ask("Where is the cup?", "The cup is on the table."); // the question moved nothing
ask("Move the cup under the table.", "OK.");
ask("Where is the cup?", "The cup is under the table.");
ask("Move the cup on the plate.", "OK.");
ask("Where is the cup?", "The cup is on the plate."); // after two moves, the last place
unknown("Where is the plate?", "plate", "under the table", "on the table"); // the plate did not move with it
ask("Move the towel in the jug.", "OK."); // a thing with no place yet can be moved
ask("Where is the towel?", "The towel is in the jug.");
ask("Where is the cup?", "The cup is on the plate.");

// 3 other words than the lesson's: things taught here, so the reader is not about cups or tables
{ const r = new Chat(b).run("The jug is in the box."), t = said(r); log.push(`> The jug is in the box. (new chat, before box is taught)\n  ${t}`);
  check("before box is taught: The jug is in the box.", r.asks !== null && has(r.asks, "box") && !t.startsWith("OK."), t); } // a question about box, not a quote of the line
for (const l of ["A box is an object.", "A shelf is an object."]) { const r = b.run(l); log.push(`> ${l} (taught)\n  ${said(r)}`); check(`taught without asking: ${l}`, r.asks === null && r.couldNot.length === 0, said(r)); }
const n = b.model.links.length, last = b.model.links[n - 1];
log.push("== a new chat, other words"); c = new Chat(b);
ask("The jug is in the box.", "OK.");
ask("Where is the jug?", "The jug is in the box.");
ask("Move the jug under the shelf.", "OK.");
ask("Move the jug on the shelf.", "OK.");
ask("Where is the jug?", "The jug is on the shelf.");
unknown("Where is the box?", "box", "shelf"); // not moved with the jug

// 4 use mode: the chat's lines stay in the chat
check("the brain is unchanged by the chat", b.model.links.length === n && b.model.links[n - 1] === last);
log.push("== a new chat"); c = new Chat(b);
unknown("Where is the jug?", "jug", "shelf", "box");
unknown("Where is the cup?", "cup", "table", "plate");
writeFileSync(new URL("./r5-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} R5 checks pass`);
if (fail > 0) process.exit(1);
