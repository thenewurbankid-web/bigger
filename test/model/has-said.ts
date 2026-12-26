/** "What is X?" says each part as its line taught it: "a cell" after a word that means one, "cells" without one. The same part
 * taught once as one and once as more than one (joined by its taught plural) is said once, as more than one. In the chat only. */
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
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1), an = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");
const rest = "it can have a name, a color, a size and a shape.";
for (const [x, one, many] of [["animal", "cell", "cells"], ["bike", "wheel", "wheels"], ["tree", "leaf", "leaves"]] as const) {
  const X = `${an(x)} ${x}`, A = `${an(one)} ${one}`, plural = `${cap(many)} means more than one ${one}.`;
  log.push(`== ${x}, ${one}, ${many}`);
  // more than one: no "a"
  let c = new Chat(b);
  is(c, `${cap(X)} is a thing.`, "OK.");
  is(c, `${cap(X)} has ${many}.`, "OK.");
  is(c, `What is ${X}?`, `${cap(X)} is a thing. It has ${many}, and ${rest}`);
  // one, then more than one, with the plural taught: said once, as more than one (either order)
  for (const order of [[A, many], [many, A]]) {
    c = new Chat(b);
    is(c, plural, "OK.");
    is(c, `${cap(X)} is a thing.`, "OK.");
    for (const p of order) is(c, `${cap(X)} has ${p}.`, "OK.");
    is(c, `What is ${X}?`, `${cap(X)} is a thing. It has ${many}, and ${rest}`);
  }
  // without the plural, Bigger can't know they are the same part: each said as taught, never "a ${many}"
  c = new Chat(b);
  is(c, `${cap(X)} is a thing.`, "OK.");
  is(c, `${cap(X)} has ${many}.`, "OK.");
  is(c, `${cap(X)} has ${A}.`, "OK.");
  is(c, `What is ${X}?`, `${cap(X)} is a thing. It has ${many} and ${A}, and ${rest}`);
  check(`a new chat doesn't know what ${X} has`, !say(new Chat(b), `What is ${X}?`).includes(many));
}
// a kind already known: the taught part sits beside what its kinds have
const c = new Chat(b);
is(c, "A cup has wheels.", "OK.");
is(c, "What is a cup?", `A cup is an object. It is in space. It has wheels and a place, and ${rest}`);
check("the brain is unchanged by the chats", b.model.links.length === before);
writeFileSync(new URL("./has-said-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} has-said checks pass`);
if (fail > 0) process.exit(1);
