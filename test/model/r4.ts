/** R4 Colors: a value of a known property ("Red is a color."), said of a thing in the chat ("The cup is red."), kept for this chat
 * only (use mode), and answered ("What color is the cup?"). Written before R4 is built, so it fails until then. r4-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
let c = new Chat(b);
const said = (r: ReturnType<Chat["run"]>) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
const say = (l: string) => { const t = said(c.run(l)); log.push(`> ${l}\n  ${t}`); return t; };
const ask = (l: string, a: string) => { const t = say(l); check(l, t.startsWith(a), t); };
/** "I don't know" first, about this thing, and no value made up for it. */
const unknown = (l: string, thing: string, ...notSaid: string[]) => {
  const t = say(l); check(l, t.startsWith("I don't know.") && t.includes(thing) && !notSaid.some((v) => new RegExp(`\\b${v}\\b`, "i").test(t)), t);
};

// 1 the page brain: the release line, with the lesson's own words
log.push("== the page brain");
ask("The cup is red.", "OK."); // read without asking (3.3)
ask("What color is the cup?", "The cup is red.");
unknown("What size is the cup?", "cup", "red"); // only the color was said
unknown("What color is the plate?", "plate", "red"); // the plate's color was not said
ask("The cup is wet.", "What does wet mean?"); // a word that is not a taught value is asked about, not stored
ask("What color is the cup?", "The cup is red."); // the unread line changed nothing

// 2 other words than the lesson's: values taught here, so the reader is general and not about red or color
const fresh = (l: string) => { const t = said(new Chat(b).run(l)); log.push(`> ${l} (new chat)\n  ${t}`); return t; };
for (const [l, a] of [["The jug is teal.", "What does teal mean?"], ["The plate is round.", "What does round mean?"]]) { const t = fresh(l); check(`before it is taught: ${l}`, t.startsWith(a), t); }
for (const l of ["Teal is a color.", "Round is a shape."]) { const r = b.run(l); log.push(`> ${l} (taught)\n  ${said(r)}`); check(`taught without asking: ${l}`, r.asks === null && r.couldNot.length === 0, said(r)); }
const n = b.model.links.length, last = b.model.links[n - 1];
log.push("== a new chat, other words"); c = new Chat(b);
unknown("What color is the jug?", "jug", "teal", "red");
ask("The jug is teal.", "OK.");
ask("The plate is round.", "OK.");
ask("What color is the jug?", "The jug is teal.");
ask("What shape is the plate?", "The plate is round.");
unknown("What color is the plate?", "plate", "teal", "round"); // a shape is not a color
unknown("What shape is the jug?", "jug", "teal", "round");
unknown("What color is the towel?", "towel", "teal"); // not copied from the jug

// 3 use mode: the chat's lines stay in the chat
check("the brain is unchanged by the chat", b.model.links.length === n && b.model.links[n - 1] === last);
log.push("== a new chat"); c = new Chat(b);
unknown("What color is the jug?", "jug", "teal");
unknown("What color is the cup?", "cup", "red");
writeFileSync(new URL("./r4-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} R4 checks pass`);
if (fail > 0) process.exit(1);
