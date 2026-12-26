// Only a whole reply answers a waiting question: "Right can be an adjective." must not be a yes.
// Run: npx tsx test/model/answers.ts
import { Bigger } from "../../src/model/bigger";
import { BASE_LESSON, WORD_LINES } from "../../src/model/lessons";
import { isAnswer } from "../../src/model/model";
let pass = 0, fail = 0;
const check = (name: string, ok: boolean) => { if (ok) pass++; else { fail++; console.log("FAIL", name); } };
for (const l of ["Yes.", "Yes", "yes!", "Right.", "Yeah.", "Yep.", "Yes, that's right.", "Yes, that is right.", "Yes, correct.", "No.", "Nope.", "No, that's not right.", "No, it is not."]) check(`whole reply: ${l}`, isAnswer(l));
for (const l of ["Right can be an adjective.", "Yes is a word.", "No dogs are cats.", "Right is a direction.", "Yes means yes.", "No one is here.", "Yeah you can learn."]) check(`not a reply: ${l}`, !isAnswer(l));
const b = new Bigger();
for (const l of [...WORD_LINES, ...BASE_LESSON]) b.run(l);
const waiting = b.model.waiting.length, links = b.model.links.length;
b.run("Right can be an adjective.");
check("a full line leaves the question waiting", b.model.waiting.length === waiting && waiting > 0);
check("a full line answers nothing", !b.model.links.slice(links).some((l) => l.sentence.includes("Bigger's property")));
const r = b.run("Yes.");
check("a whole yes still answers", r.learned.some((x) => x.includes("Bigger's property")));
console.log(`${pass} of ${pass + fail} answer checks pass`);
if (fail > 0) process.exit(1);
