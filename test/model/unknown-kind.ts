/** "X is a Y." with a Y not known yet: Y is kept as a kind whose meaning is not known yet, X under it, in the chat only.
 * Questions answer from the line as taught, never from the empty kind; a later line about Y fills the same kind. */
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
for (const [x, y] of [["tiger", "animal"], ["sparrow", "bird"], ["rose", "flower"]] as const) {
  const an = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a"), X = `${an(x)} ${x}`, Y = `${an(y)} ${y}`, cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  log.push(`== ${x}, ${y}`);
  const c = new Chat(b);
  is(c, `${cap(X)} is ${Y}.`, `OK. What does ${y} mean?`);
  is(c, `Is ${X} ${Y}?`, `Yes. ${cap(X)} is ${Y}.`);
  is(c, `What is ${X}?`, `${cap(X)} is ${Y}.`);
  is(c, `What is ${Y}?`, `What does ${y} mean?`);
  // the meaning taught later fills the same kind
  is(c, `${cap(Y)} is a thing.`, "OK.");
  is(c, `Is ${X} a thing?`, `Yes. ${cap(X)} is ${Y}, and ${Y} is a thing.`);
  is(c, `What is ${Y}?`, `${cap(Y)} is a thing. It can have a name, a color, a size and a shape.`);
  check(`a new chat doesn't know ${x}`, say(new Chat(b), `Is ${X} ${Y}?`) !== `Yes. ${cap(X)} is ${Y}.`);
}
check("the brain is unchanged by the chats", b.model.links.length === before);
writeFileSync(new URL("./unknown-kind-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} unknown kind checks pass`);
if (fail > 0) process.exit(1);
