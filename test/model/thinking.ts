/** T1: every reply carries the steps that really ran, as sentences, each with its function. thinking-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const c = new Chat(b);
const run = (l: string, learn = false) => { const r = learn ? b.run(l) : c.run(l); log.push(`> ${l}`, ...r.thinking.map((s) => `  - ${s.say}  [${s.fn}]`)); return r.thinking; };
const has = (t: readonly { say: string; fn: string }[], say: string, fn: string) => t.some((s) => s.say.includes(say) && s.fn.includes(fn));
// lesson lines (a word other than in the examples)
let t = run("A bowl is an object.", true);
check("a lesson line says how it was read", has(t, 'about "bowl"', "runChain"));
check("a lesson line says what it stored", has(t, "I stored 1 new link: bowl extends object", "store"));
// questions
t = run("What is a jug?");
check("a question says it is a question", has(t, "I checked if it is a question: yes", "findPart"));
check("a question says the thing part", has(t, "I read the thing part: a jug", "readThingPart"));
check("a question says what it looked up", has(t, "I looked it up: A jug is an object", "describe"));
check("a question stores nothing", has(t, "I stored nothing", ""));
// use mode: a list kept in the chat
t = run("A plate, a towel, a bowl.");
check("a chat line says it is kept in the chat only", has(t, "I kept it in this chat only, not in my brain: 3 new links", "Chat.run"));
// unread lines
t = run("Swim.");
check("an unread line says the step that could not run", has(t, "A step could not run: NoOpening", "questionOf"));
check("every step has a sentence and a function", [t, run("Is the bowl first?")].flat().every((s) => s.say.endsWith(".") && s.fn.length > 0));
check("no step is said twice in a row", log.every((l, i) => i === 0 || l !== log[i - 1]));
writeFileSync(new URL("./thinking-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} thinking checks pass`);
if (fail > 0) process.exit(1);
