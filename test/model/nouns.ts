/** Every, Not and Nouns, small concept lessons: "Every means all, with none left out.", "Every name is a noun." Loaded on the page brain. Everything is a word: "Street is a name."
 * links the word street to name, and Bigger asks what it is a name of only when it doesn't know what a street is. Writes nouns-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { EVERY_LESSON, NOT_LESSON, NOUNS_LESSON, PAGE_LESSONS } from "../../src/model/lessons";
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
const page = () => { const x = loadFrozen(); for (const l of PAGE_LESSONS) x.run(l); return x; };
const linkOf = (x: ReturnType<typeof loadFrozen>, from: string, to: string) => x.model.links.some((l) => l.from === from && l.rel === "extends" && l.to === to && l.not !== true);

log.push("== before the lesson Every: an \"every\" line is not read, since every is only a word");
const b0 = page();
check("Every blip is a noun. not learned without Every", !say(b0, "Every blip is a noun.", b0.model).startsWith("Learned:") && !linkOf(b0, "blip", "noun"));
check("\"A name is a noun.\" gives the link name -> noun, the same as \"Every name is a noun.\"", say(b0, "A noun is a word.", b0.model) === "Learned: A noun is a word." && say(b0, "A name is a noun.", b0.model) === "Learned: A name is a noun." && linkOf(b0, "name", "noun"));

const b = page();
log.push("== the lesson: Every");
for (const l of EVERY_LESSON) check(`learns "${l}"`, say(b, l, b.model) === `Learned: ${l}`);
log.push("== the lesson: Not");
for (const l of NOT_LESSON) check(`learns "${l}"`, say(b, l, b.model) === `Learned: ${l}`);
log.push("== the lesson: Nouns");
for (const l of NOUNS_LESSON) check(`learns "${l}"`, say(b, l, b.model) === `Learned: ${l}`);
check("Every name is a noun. is one link, name -> noun", linkOf(b, "name", "noun"));
check("Is a name a noun? yes", say(b, "Is a name a noun?", b.model) === "Yes. A name is a noun.");

log.push("== street, in a chat (the brain never changes)");
const chat = new Chat(b), pad = chat.pad.model;
check("Street is a name. asks what it is a name of", say(chat, "Street is a name.", pad) === "OK. What is street a name of?");
check("A street is a place. answers it", say(chat, "A street is a place.", pad) === "OK. Now I know what street is a name of: a place.");
check("What is a street? what it is, not the name link", say(chat, "What is a street?", pad) === "A street is a place. It is a part of space.");
check("Is street a noun? yes, with the because", say(chat, "Is street a noun?", pad) === "Yes. Street is a name, and a name is a noun.");
check("Is street a name? yes", say(chat, "Is street a name?", pad) === "Yes. Street is a name.");
check("about the thing, not the word: Is a street a noun? not known", say(chat, "Is a street a noun?", pad).startsWith("I don't know. I know that a street is a place."));

log.push("== the same lines with other words: field, fountain, town, and three drawn at random from the word list");
const an = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");
const words: [string, string][] = [["zog", "A zog is an object."], ["field", "A field is a place."], ["fountain", "A fountain is an object."], ["town", "A town is a place."], ["invasion", "An invasion is a thing."], ["tunnel", "A tunnel is a place."], ["musketry", "A musketry is a thing."]];
for (const [w, answer] of words) {
  const c = new Chat(b), p = c.pad.model, W = w.charAt(0).toUpperCase() + w.slice(1);
  check(`${W} is a name. asks`, say(c, `${W} is a name.`, p) === `OK. What is ${w} a name of?`);
  const up = answer.slice(0, -1).split(" ").slice(-2).join(" ");
  check(`${answer} answers it`, say(c, answer, p) === `OK. Now I know what ${w} is a name of: ${up}.`);
  check(`What is ${an(w)} ${w}? what it is`, say(c, `What is ${an(w)} ${w}?`, p).startsWith(`${answer.slice(0, -1)}.`));
  check(`Is ${w} a noun? yes`, say(c, `Is ${w} a noun?`, p) === `Yes. ${W} is a name, and a name is a noun.`);
}

log.push("== every new name is a noun, with no line about it; words drawn at random from the word list");
for (const w of ["campfire", "navigator", "caisson"]) {
  const c = new Chat(b), p = c.pad.model, W = w.charAt(0).toUpperCase() + w.slice(1);
  check(`${W} is a name. asks`, say(c, `${W} is a name.`, p) === `OK. What is ${w} a name of?`);
  check(`Is ${w} a noun? yes, from Every name is a noun.`, say(c, `Is ${w} a noun?`, p) === `Yes. ${W} is a name, and a name is a noun.`);
  check(`Is ${w} a word? yes, all the way up`, say(c, `Is ${w} a word?`, p) === `Yes. ${W} is a name, and a name is a noun, and a noun is a word.`);
}

log.push("== \"some\" is never passed on to a new name (BS, BIGA-251, owns some)");
const c3 = new Chat(b), p3 = c3.pad.model;
const some = say(c3, "Some names are short.", p3);
check("Some names are short. is not learned as a line about every name", !some.startsWith("Learned:") && !p3.links.some((l) => l.sentence === "Some names are short."));
say(c3, "Navigator is a name.", p3);
check("a new name gets nothing from it", !p3.links.some((l) => l.from === "navigator" && l.sentence === "Some names are short."));
check("Is navigator short? never yes", !say(c3, "Is navigator short?", p3).startsWith("Yes"));

log.push("== a line that disagrees: Bigger says which lines disagree and asks, and stores nothing");
const c4 = new Chat(b), p4 = c4.pad.model;
say(c4, "Caisson is a name.", p4);
let n = p4.links.length;
check("Caisson is not a noun. disagrees with Every name is a noun.", say(c4, "Caisson is not a noun.", p4) === "\"Caisson is not a noun.\" and \"Every name is a noun.\" disagree. Caisson is a name. Which one is right?" && p4.links.length === n);
check("Caisson is not a name. disagrees with Caisson is a name.", say(c4, "Caisson is not a name.", p4) === "\"Caisson is not a name.\" and \"Caisson is a name.\" disagree. Which one is right?" && p4.links.length === n);
check("Is caisson a noun? still yes", say(c4, "Is caisson a noun?", p4) === "Yes. Caisson is a name, and a name is a noun.");
n = p4.links.length;
check("a word never told: Campfire is not a noun. does not disagree", !say(c4, "Campfire is not a noun.", p4).includes("disagree") && p4.links.length === n);

log.push("== a word whose thing is known already: it does not ask");
const c2 = new Chat(b), p2 = c2.pad.model;
check("Cup is a name. no question (a cup is known)", say(c2, "Cup is a name.", p2) === "OK.");
check("Is cup a noun? yes", say(c2, "Is cup a noun?", p2) === "Yes. Cup is a name, and a name is a noun.");
check("a word never told: Is jug a noun? not known", say(c2, "Is jug a noun?", p2).startsWith("I don't know."));
check("the brain kept none of the chat lines", !b.model.links.some((l) => l.from === "street" && l.sentence === "Street is a name."));
writeFileSync(new URL("./nouns-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} nouns checks pass`);
if (fail > 0) process.exit(1);
