/** Nouns, a small concept lesson: "Every name is a noun." Loaded on the page brain. A word told as a name is kept
 * apart from the thing it names; Bigger asks what it is a name of only when it doesn't know that thing. Writes nouns-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { NOUNS_LESSON, PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const say = (b: { run: Bigger["run"] }, line: string, model: Bigger["model"]) => {
  const n = model.links.length, r = b.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
  const stored = model.links.slice(n).map((l) => `${l.from} -${l.rel}${l.not ? " (not)" : ""}-> ${l.to}`);
  log.push(`> ${line}\n  ${t}\n  stored: ${stored.length ? stored.join("; ") : "nothing"}`);
  return t;
};
const b = loadFrozen();
for (const l of PAGE_LESSONS) b.run(l);
log.push("== the lesson: Nouns");
for (const l of NOUNS_LESSON) check(`learns "${l}"`, say(b, l, b.model) === `Learned: ${l}`);
check("Is a name a noun? yes", say(b, "Is a name a noun?", b.model) === "Yes. A name is a noun.");

log.push("== street, in a chat (the brain never changes)");
const chat = new Chat(b), pad = chat.pad.model;
check("Street is a name. asks what it is a name of", say(chat, "Street is a name.", pad) === "OK. What is street a name of?");
check("A street is a place. answers it", say(chat, "A street is a place.", pad) === "OK. Now I know what street is a name of: a street.");
check("Is street a noun? yes, with the because", say(chat, "Is street a noun?", pad) === "Yes. Street is a name, and a name is a noun.");
check("the thing is not the word: Is a street a noun? not known", say(chat, "Is a street a noun?", pad).startsWith("I don't know. I know that a street is a place."));
check("What is a street? the thing", say(chat, "What is a street?", pad) === "A street is a place. It is a part of space.");

log.push("== the same lines with other words: field, fountain, town, and three drawn at random from the word list");
const words: [string, string][] = [["field", "A field is a place."], ["fountain", "A fountain is an object."], ["town", "A town is a place."], ["invasion", "An invasion is a thing."], ["tunnel", "A tunnel is a place."], ["musketry", "A musketry is a thing."]];
for (const [w, answer] of words) {
  const c = new Chat(b), p = c.pad.model, W = w.charAt(0).toUpperCase() + w.slice(1);
  check(`${W} is a name. asks`, say(c, `${W} is a name.`, p) === `OK. What is ${w} a name of?`);
  check(`${answer} answers it`, say(c, answer, p).endsWith(`Now I know what ${w} is a name of: ${answer.split(" ")[0]!.toLowerCase()} ${w}.`));
  check(`Is ${w} a noun? yes`, say(c, `Is ${w} a noun?`, p) === `Yes. ${W} is a name, and a name is a noun.`);
}

log.push("== a word whose thing is known already: it does not ask");
const c2 = new Chat(b), p2 = c2.pad.model;
check("Cup is a name. no question (a cup is known)", say(c2, "Cup is a name.", p2) === "OK.");
check("Is cup a noun? yes", say(c2, "Is cup a noun?", p2) === "Yes. Cup is a name, and a name is a noun.");
check("a word never told: Is jug a noun? not known", say(c2, "Is jug a noun?", p2).startsWith("I don't know."));
check("the brain kept none of the chat lines", !b.model.links.some((l) => l.from.endsWith(" street")));
writeFileSync(new URL("./nouns-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} nouns checks pass`);
if (fail > 0) process.exit(1);
