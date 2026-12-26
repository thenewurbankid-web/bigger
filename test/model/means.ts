/** Means (MEANS_CONCEPT): "X means Y." keeps a word's meaning, for any word, and "What does X mean?" says it back. The
 * meaning may be an action, a describing word or a thing; a word in it Bigger never met is asked about once, and the line is
 * kept. Test words are not the lesson's own. Replies go to test/model/means-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { generate } from "../../src/model/gen";
import { MEANS_CONCEPT, PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const say = (c: Chat, l: string) => { const r = c.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${l}`, `  ${t}`); return t; };
const is = (c: Chat, l: string, want: string) => { const t = say(c, l); check(l, t === want, t); };

const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
log.push("== before the lesson: not read, nothing kept");
const before = new Chat(b);
check("without the lesson a meaning line is not kept", say(before, "Tiny means small.") !== "OK.");
for (const l of MEANS_CONCEPT.lines) { const r = b.run(l); check(`lesson line: ${l}`, r.learned.length === 1, r.couldNot.join(" ")); }
const links = b.model.links.length;

log.push("== an action, a describing word, a thing");
const c = new Chat(b);
for (const [w, mean] of [["swimming", "to swim"], ["tiny", "small"], ["kitten", "a young cat"]] as const) {
  const cap = w.charAt(0).toUpperCase() + w.slice(1);
  is(c, `${cap} means ${mean}.`, "OK.");
  is(c, `What does ${w} mean?`, `${cap} means ${mean}.`);
}
is(c, "A puppy means a young dog.", "OK."); // with an article before the word
is(c, "What does puppy mean?", "Puppy means a young dog.");
is(c, "Tiny means very small.", "OK."); // a second meaning: both are said
is(c, "What does tiny mean?", "Tiny means small. Tiny means very small.");

log.push("== a word never met: asked once, the line kept");
is(c, "Sleepy means snoozly.", "OK. What does snoozly mean?");
is(c, "What does sleepy mean?", "Sleepy means snoozly.");
is(c, "Drowsy means snoozly.", "OK.");
is(c, "Snoozly means ready to sleep.", "OK.");
is(c, "What does snoozly mean?", "Snoozly means ready to sleep.");

log.push("== marks in the meaning: the word is asked without them, the meaning kept as said");
is(c, "Brisk means quick, glimmish and keen.", "OK. What does glimmish mean?");
is(c, "Grumpy means cross, tired; sulky.", "OK.");
is(c, "What does grumpy mean?", "Grumpy means cross, tired; sulky.");
check("a word with marks round it is not its own meaning", say(c, "Bold means brave, bold.") !== "OK.");

log.push("== the page's own question, answered as a child types it");
const d = new Chat(b);
is(d, "A fish is a swimming thing.", "OK. What does swimming mean?");
is(d, "swimming means to swim", "OK.");
is(d, "What does swimming mean?", "Swimming means to swim.");

log.push("== lines with their own reader keep it");
is(c, "Bowls means more than one bowl.", "OK.");
check("a plural line stays a plural", c.pad.model.links.some((l) => l.sentence === "Bowls means more than one bowl." && l.rel === "plural"));
check("a word is not its own meaning", say(c, "Tall means tall.") !== "OK.");

log.push("== the code each line gives");
const code = generate(c.pad.model);
check("the lesson line gives an atom", code.split("\n").some((l) => l.startsWith("const meaning = (") && l.endsWith(MEANS_CONCEPT.lines[0]!)));
for (const s of ["Swimming means to swim.", "Tiny means small.", "A puppy means a young dog."]) check(`"${s}" gives a function`, code.split("\n").some((l) => /^const meaningOf\w+ = \(\)/.test(l) && l.endsWith(`// ${s}`)));

check("a new chat doesn't know the meanings", say(new Chat(b), "What does kitten mean?") !== "Kitten means a young cat.");
check("the brain is unchanged by the chats", b.model.links.length === links);
writeFileSync(new URL("./means-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} means checks pass`);
if (fail > 0) process.exit(1);
