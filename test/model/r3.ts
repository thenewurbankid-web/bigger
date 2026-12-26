/** R3 Order: first and last of a list said in the chat, kept for this chat only (use mode). r3-run.txt. */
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
const want: [string, string][] = [
  ["What is first?", "I don't know. No list was said in this chat."],
  ["A cup, a jug, a plate.", "OK."],
  ["What is first?", "The cup is first."],
  ["What is last?", "The plate is last."],
  ["Is the cup first?", "Yes. The cup is first."],
  ["Is the jug first?", "No. The cup is first."],
  ["Is the towel first?", "I don't know. The towel is not in the list."],
  ["A towel, a table and a jug.", "OK."], // other words, and "and"
  ["What is first?", "The towel is first."],
  ["What is last?", "The jug is last."],
];
for (const [q, a] of want) { const t = say(q); check(q, t.startsWith(a), t); }
check("the brain is unchanged by the chat", b.model.links.length === n && b.model.links[n - 1] === last);
log.push("== a new chat"); c = new Chat(b);
check("a new chat doesn't know the list", say("What is first?").startsWith("I don't know. No list was said in this chat."));
writeFileSync(new URL("./r3-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} R3 checks pass`);
if (fail > 0) process.exit(1);
