// bigger.run: query keys, branches, and the bus. Run: npx tsx test/model/run.ts
import { seeded } from "./seed";
import { Bigger, OFFERS, type Offer } from "../../src/model/bigger";
import { BASE_LESSON, WORD_LINES } from "../../src/model/lessons";
import { generate } from "../../src/model/gen";
let ok = 0, bad = 0;
const check = (label: string, good: boolean, detail = "") => { if (good) ok++; else bad++; console.log((good ? "ok   " : "FAIL ") + label + (good ? "" : "\n     " + detail)); };
const say = (b: Bigger, line: string) => { const r = b.run(line); const out = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks !== null ? [r.asks] : []), ...r.notes].join(" "); console.log(`  > ${line}\n    [${r.branches.map((x) => `${x.offer}${x.managed ? "+" : "-"}`).join(" ")} -> ${r.chose ?? "none"}] ${out}`); return { r, out }; };
const taught = () => { const b = new Bigger(); for (const l of [...WORD_LINES, ...BASE_LESSON.slice(0, -1)]) b.run(l); return seeded(b); };

console.log("== one way in");
const b = taught();
const q = say(b, "What is your name?");
check("a question matches only the ask offer, and waits on the bus when it can't answer", q.r.branches.length === 1 && (q.r.chose === null || q.r.chose === "ask") && q.out.includes("I will answer it when I learn it.") && b.model.bus.waiting.filter((n) => n.name.startsWith("waiting")).length === 1, q.out);
const n0 = b.model.links.length;
const t = say(b, "Your name is Bigger.");
check("a told line matches learn; the trial stores nothing, the real run asks", t.r.chose === "learn" && b.model.links.length === n0 && t.r.asks?.endsWith("Name is Bigger's property. Is that right?") === true, t.out);
check("the waiting question heard the told value on the bus and answered itself", t.r.notes[0] === "Now I can answer \"What is your name?\": My name is Bigger." && b.model.bus.waiting.filter((n) => n.name.startsWith("waiting")).length === 0, t.r.notes.join(" | "));
const y = say(b, "Yes");
check("\"Yes\" while a question waits: only learn's answer key matches (ask is for no answer)", y.r.chose === "learn" && y.r.branches.length === 1 && y.r.learned[0] === "Learned: Name is Bigger's property.", y.out);
say(b, "Yes");
const nm = say(b, "What is your name");
check("no end mark: learn and ask both branch, ask manages it", nm.r.branches.length === 2 && nm.r.chose === "ask" && nm.out === "My name is Bigger.", nm.out);

console.log("== an action by name only once taught");
const before = say(b, "Learn your color is blue.");
check("\"Learn ...\" before \"You can learn.\": learn is not an action yet, so the whole line is read and fails", before.r.query.action === null && before.r.chose === null, before.out);
say(b, "You can learn.");
const after = say(b, "Learn your color is blue.");
check("after \"You can learn.\" the action key matches and learn runs on the rest", after.r.query.action === "learn" && after.r.chose === "learn" && after.r.asks?.includes("Color is Bigger's property") === true, after.out);
say(b, "Yes"); say(b, "Yes");
const nw = say(b, "learn new words");
check("\"learn new words\" runs learn with \"new words\", which says what it could not read", nw.r.query.rest === "New words" && nw.out.startsWith("I don't know"), nw.out);
check("\"What can you do?\" now names the action", say(b, "What can you do?").out === "I can answer and learn."); // the seed teaches "You can answer."

console.log("== two ways");
const echo: Offer = { name: "say back", keys: [{ mark: "." }], go: (_m, q2) => ({ learned: [], asks: null, says: [q2.text], couldNot: [], steps: 0 }), managed: () => true };
const two = new Bigger(taught().model, [...OFFERS, echo]);
const n1 = two.model.links.length;
const w = say(two, "A thing can have a color.");
check("two offers manage it and say different things: it asks which, stores nothing", w.r.chose === null && w.r.asks?.startsWith("I can read this two ways") === true && two.model.links.length === n1, w.out);

console.log("== the bus");
const bus = taught();
say(bus, "What is your color?");
say(bus, "What is your name?");
check("two questions wait, each on its own keys", bus.model.bus.waiting.filter((n) => n.name.startsWith("waiting")).length === 2);
const c = say(bus, "Your color is blue.");
check("a change alerts only the node listening for it", c.r.notes.length === 1 && c.r.notes[0]!.includes("My color is blue.") && bus.model.bus.waiting.filter((n) => n.name.startsWith("waiting")).length === 1, c.r.notes.join(" | "));

console.log("== the code underneath");
const code = generate(b.model);
console.log(code.split("\n").map((l) => "    " + l).join("\n"));
check("the generated code shows the taught action on you", code.includes("readonly learn?: Action; // You can learn."));
console.log(`\n${ok} of ${ok + bad} run checks pass`);
if (bad > 0) process.exit(1);
