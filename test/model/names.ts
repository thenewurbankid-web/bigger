/** "Is Rex a dog?": a yes/no question with a name as its subject reads like one with "a" or "the". The name is one thing
 * told by name ("Rex is a dog."), its kinds are looked up the same way, and it is said as it was written.
 * A name never told about gives "I don't know"; a new chat doesn't know the name. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const before = b.model.links.length;
const say = (c: Chat, l: string) => { const r = c.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${l}`, `  ${t}`); return t; };
const is = (c: Chat, l: string, want: string) => { const t = say(c, l); check(l, t === want, t); };
const an = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");
for (const [n, k] of [["Rex", "dog"], ["Luna", "cat"], ["Pip", "bird"]] as const) {
  log.push(`== ${n}, ${k}`);
  const c = new Chat(b);
  is(c, `${n} is ${an(k)} ${k}.`, `OK. What does ${k} mean?`);
  is(c, `Is ${n} ${an(k)} ${k}?`, `Yes. ${n} is ${an(k)} ${k}.`);
  // a kind above it not taught yet: what it knows, never a guess
  is(c, `Is ${n} an animal?`, `I don't know. I know that ${n} is ${an(k)} ${k}.`);
  is(c, `${an(k) === "a" ? "A" : "An"} ${k} is an animal.`, "OK.");
  is(c, `Is ${n} an animal?`, `Yes. ${n} is ${an(k)} ${k}, and ${an(k)} ${k} is an animal.`);
  // a name told with a known kind
  is(c, `Tom is an animal.`, "OK.");
  is(c, `Is Tom an animal?`, "Yes. Tom is an animal.");
  // a name never told: I don't know, with a kind just kept and with a known kind
  is(c, `Is Max ${an(k)} ${k}?`, "I don't know.");
  is(c, "Is Max an animal?", "I don't know.");
  check(`a new chat doesn't know ${n}`, say(new Chat(b), `Is ${n} an animal?`) === "I don't know.");
}
// the lines read before still read the same
const c = new Chat(b);
is(c, "Is a cup an object?", "Yes. A cup is an object.");
is(c, "Is Bigger your name?", "Yes. My name is Bigger.");
is(c, "Is ship a word?", "Yes, ship is a word. I learned it.");
check("the brain is unchanged by the chats", b.model.links.length === before);
writeFileSync(new URL("./names-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} name question checks pass`);
if (fail > 0) process.exit(1);
