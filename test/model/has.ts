/** "X has Y." with X not taught yet: X is kept as a kind whose meaning is not known yet, with the "has" line, in the chat only.
 * "Does X have Y?" is a yes/no question ("Does at the start asks if something is true.", "Have goes with does."; concept: Yes or no, linking to Answer types);
 * yes comes from the line as taught, and with nothing known it is "I don't know". */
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
for (const [x, y, other] of [["bus", "wheels", "wings"], ["kite", "strings", "fins"], ["fish", "fins", "strings"]] as const) {
  log.push(`== ${x}, ${y}`);
  const c = new Chat(b);
  is(c, `A ${x} has ${y}.`, `OK. What does ${x} mean?`);
  is(c, `Does a ${x} have ${y}?`, `Yes. A ${x} has ${y}.`);
  is(c, `Does a ${x} have ${other}?`, "I don't know.");
  is(c, `What is a ${x}?`, `What does ${x} mean?`);
  // the meaning taught later fills the same kind, and the line stays
  is(c, `A ${x} is a thing.`, "OK.");
  is(c, `Does a ${x} have ${y}?`, `Yes. A ${x} has ${y}.`);
  check(`a new chat doesn't know a ${x}`, say(new Chat(b), `Does a ${x} have ${y}?`) === "I don't know.");
}
// nothing known at all, and a known kind answered through its kinds
is(new Chat(b), "Does a duck have wings?", "I don't know.");
is(new Chat(b), "Does a cup have a place?", "Yes. A cup is an object, and an object has a place.");
is(new Chat(b), "Does a cup have wings?", "I don't know. I know that a cup is an object, and an object is a thing.");
// the "is" questions read as before
is(new Chat(b), "Is a cup an object?", "Yes. A cup is an object.");
is(new Chat(b), "Is your name Bigger?", "Yes. My name is Bigger.");
// an asking word that doesn't fit the shape is never a yes: "is" asks with a kind, "does" with "have"
const notOne = (x: string) => `I could not read "${x}" as one thing, so I don't know what you are asking.`;
is(new Chat(b), "Does a cup an object?", notOne("a cup an object"));
is(new Chat(b), "Is a cup have a place?", notOne("a cup have a place"));
{ const c = new Chat(b); say(c, "A bus has wheels."); is(c, "Is a bus have wheels?", notOne("a bus have wheels")); is(c, "Does a bus has wheels?", notOne("a bus has wheels")); }
// animals: nothing about cells is taught, so it doesn't know; taught, the yes goes down the kinds
is(new Chat(b), "Does an animal have cells?", "I don't know.");
{ const c = new Chat(b); for (const l of ["An animal is a thing.", "An animal has cells.", "A dog is an animal."]) is(c, l, "OK.");
  is(c, "Does an animal have cells?", "Yes. An animal has cells.");
  is(c, "Does a dog have cells?", "Yes. A dog is an animal, and an animal has cells.");
  is(c, "Does a dog have wings?", "I don't know. I know that a dog is an animal, and an animal is a thing."); }
check("the brain is unchanged by the chats", b.model.links.length === before);
writeFileSync(new URL("./has-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} has checks pass`);
if (fail > 0) process.exit(1);
