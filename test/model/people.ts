/** 3.2 People: a person said by name in a chat ("Mia is a person."), then asked about with the reason. Names other than
 * the lesson's example, so the reader is not about one name. Yes only from a told line; a name never told is asked about;
 * nothing is copied from one person to another, or kept after the chat. Writes people-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const n = b.model.links.length;
let c = new Chat(b);
const run = (l: string) => { const r = c.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${l}\n  ${t}`); return { r, t }; };
const is = (l: string, a: string) => { const { t } = run(l); check(l, t === a, t); };
const asks = (l: string, a: string) => { const { r, t } = run(l); check(`${l} (asks)`, r.asks === a && r.learned.length === 0, t); };

log.push("== a person by name");
asks("Is Mia a person?", "What does Mia mean?"); // never told: one question, no yes
is("Mia is a person.", "OK.");
is("Is Mia a person?", "Yes. Mia is a person."); // the done-when: yes, with the told line as the reason
is("Is Mia a thing?", "Yes. Mia is a person, and a person is a thing."); // the chain, from the told line up
is("Is Mia a cup?", "I don't know. I know that Mia is a person, and a person is a thing."); // never no without a not line
check("Is the cup a person? never yes", !run("Is the cup a person?").t.startsWith("Yes."));
asks("Is Tom a person?", "What does Tom mean?"); // not copied from Mia
is("Tom is a person.", "OK.");
is("Is Tom a person?", "Yes. Tom is a person.");
log.push("== the lesson's kind");
is("Is a person a thing?", "Yes. A person is a thing.");
is("What are people?", "People are each a thing. They can have a name, a color, a size and a shape.");
log.push("== what it knew before stays the same");
asks("Is Bigger a person?", "I could not read \"Bigger a person\" as one thing, so I don't know what you are asking."); // its own name is held, so not asked about
is("Is ship a word?", "Yes, ship is a word. I learned it.");
is("Is a cup an object?", "Yes. A cup is an object.");
log.push("== a new chat: nothing kept");
c = new Chat(b);
asks("Is Mia a person?", "What does Mia mean?");
check("the brain is unchanged by the chats", b.model.links.length === n);
writeFileSync(new URL("./people-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} people checks pass`);
if (fail > 0) process.exit(1);
