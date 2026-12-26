/** The doubt list (BIGA-111): in a chat, a line the readers can't keep is kept as far as its shape reads, and what it left open
 * is listed, a whole phrase first. A doubt's answer can raise doubts under it, at any depth; an answered doubt hands its answer
 * up. Lines that read before read the same; nothing reaches the brain. Words here are not the example's. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
import { answerDoubt, openDoubts } from "../../src/model/doubtlist";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const before = b.model.links.length;
const say = (c: Chat, l: string) => { const r = c.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${l}`, `  ${t}`, ...r.doubts.map((d) => `  - ${d.ask}`)); return r; };
const is = (c: Chat, l: string, want: string, doubts: readonly string[]) => {
  const r = say(c, l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
  check(l, t === want && JSON.stringify(r.doubts.map((d) => d.ask)) === JSON.stringify(doubts), `${t} | ${r.doubts.map((d) => d.ask).join(" ")}`);
  return r;
};

log.push("== a name of several words, a phrase kind");
const c = new Chat(b);
is(c, "Marlow Tide is a sea shanty choir.", "OK. What is a sea shanty choir?", ["What is a sea shanty choir?"]);
is(c, "Sea shanty is a style of song.", "OK. What is a style of song?", ["What is a style of song?"]);
const rec = is(c, "Marlow Tide recorded a ballad.", "OK. What is recorded?", ["What is recorded?", "What is a ballad?"]);
check("the line is kept as what the shape says", c.kept.join(" | ") === "Marlow Tide is a sea shanty choir | Sea shanty is a style of song | Marlow Tide did something with a ballad", c.kept.join(" | "));
check("a phrase is looked up whole, then by parts, and with the name", JSON.stringify(rec.doubts[1]!.lookups) === JSON.stringify(["ballad", "Marlow Tide ballad"]), JSON.stringify(rec.doubts[1]!.lookups));
check("the thinking says the name was read by its capitals", rec.thinking.some((s) => s.say.includes("\"Marlow Tide\" starts with capital letters")), rec.thinking.map((s) => s.say).join(" / "));

log.push("== a question: the asking word counts only once taught");
const q = new Chat(b);
is(q, "Does Marlow Tide sing sea shanty?", "Are you asking me or telling me?", []);
is(q, "Does is used like do.", "OK.", []);
is(q, "Does Marlow Tide sing sea shanty?", "What is Marlow Tide?", ["What is Marlow Tide?", "What is sea shanty?", "What is sing?"]);

log.push("== a tree: an answer's doubts go under the doubt; done, it hands its answer up");
const m = q.pad.model;
let t = answerDoubt(m, q.doubts, "What is sea shanty?", "Sea shanty is a style of song.");
const sh = t.find((d) => d.about === "sea shanty")!;
check("the answer's doubt sits under the doubt that found it", sh.answer === null && sh.under.map((d) => d.ask).join() === "What is a style of song?", JSON.stringify(sh));
check("open doubts: the one under first, then the others", JSON.stringify(openDoubts(t).map((d) => d.ask)) === JSON.stringify(["What is Marlow Tide?", "What is a style of song?", "What is sing?"]), JSON.stringify(openDoubts(t).map((d) => d.ask)));
t = answerDoubt(m, t, "What is a style of song?", "A style of song is a thing.");
check("answered, it hands its answer up", t.find((d) => d.about === "sea shanty")!.answer === "Sea shanty is a style of song. A style of song is a thing.", JSON.stringify(t));
check("the other doubts are unchanged", JSON.stringify(openDoubts(t).map((d) => d.ask)) === JSON.stringify(["What is Marlow Tide?", "What is sing?"]), JSON.stringify(openDoubts(t).map((d) => d.ask)));

log.push("== lines that read before read the same");
const u = new Chat(b);
is(u, "A heron is a bird.", "OK. What does bird mean?", []);
is(u, "Is a heron a bird?", "Yes. A heron is a bird.", []);
is(u, "Pip recorded a ballad.", "I know recorded is a word, but not what it means here. What is recorded?", []);
check("nothing reaches the brain", b.model.links.length === before);
check("a new chat has no doubts", new Chat(b).doubts.length === 0);
writeFileSync(new URL("./doubt-list-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} doubt list checks pass`);
if (fail > 0) process.exit(1);
