/** All, Every, Is called, Not and Nouns: small concept lessons, loaded on the page brain with Means (MN1). "All means each one,
 * with none left out." links all to the go-through-each step; "Every means all." reaches it through all; "Is called gives the
 * name of a thing." lets "Every name is called a noun." keep the name on the kind. Taught, not coded: without the Every line,
 * Bigger asks what every means. Everything is a word: "Street is a name." links the word street to name, and Bigger asks what it
 * is a name of only when it doesn't know what a street is. Test words are not the lessons' own. Writes nouns-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { generate } from "../../src/model/gen";
import { ALL_CONCEPT, CALLED_CONCEPT, EVERY_CONCEPT, LINE_ONE_LESSON, MEANS_CONCEPT, NOT_CONCEPT, NOUNS_CONCEPT, PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
import type { Bigger } from "../../src/model/bigger";

let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
let last = "";
const say = (b: { run: Bigger["run"] }, line: string, model: Bigger["model"]) => {
  const n = model.links.length, r = b.run(line), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
  const stored = model.links.slice(n).map((l) => `${l.from} -${l.rel}${l.not ? " (not)" : ""}-> ${l.to}`);
  log.push(`> ${line}\n  ${t}\n  stored: ${stored.length ? stored.join("; ") : "nothing"}`);
  last = stored.join("; ");
  return t;
};
const is = (b: { run: Bigger["run"] }, model: Bigger["model"], line: string, want: string) => { const t = say(b, line, model); check(`${line} -> ${want}`, t === want, t); };
const keeps = (b: { run: Bigger["run"] }, model: Bigger["model"], line: string, want: string) => { const n = model.links.length, t = say(b, line, model); check(`${line} -> ${want}, nothing kept`, t === want && model.links.length === n, `${t} | ${last}`); };
const page = (...lessons: (readonly string[])[]) => { const x = loadFrozen(); for (const l of [...PAGE_LESSONS, ...MEANS_CONCEPT.lines]) x.run(l); for (const ls of lessons) for (const l of ls) x.run(l); return x; };
const fresh = (x: Bigger) => { const c = new Chat(x); return { c, p: c.pad.model }; };

log.push("== the lessons, each its own concept: All, Every, Is called, Not, Nouns");
const b = page();
for (const k of [ALL_CONCEPT, EVERY_CONCEPT, CALLED_CONCEPT, NOT_CONCEPT, NOUNS_CONCEPT]) for (const l of k.lines) is(b, b.model, l, `Learned: ${l}`);
check("All: all means each one, with none left out", b.model.links.some((l) => l.from === "all" && l.rel === "means" && l.prop !== undefined));
check("Is called: the phrase gives a name", b.model.links.some((l) => l.from === "is called" && l.rel === "givesProperty" && l.to === "name"));
check("Every name is called a noun.: every name is a noun, and the name is kept on the kind", b.model.links.some((l) => l.from === "name" && l.rel === "extends" && l.to === "noun") && b.model.links.some((l) => l.from === "name" && l.rel === "givenToEach" && l.to === "a noun"));

log.push("== line one: its lessons in order, each after the ones it needs; Means first");
check("Means comes first", LINE_ONE_LESSON[0].name === MEANS_CONCEPT.name);
LINE_ONE_LESSON.forEach((k, i) => { const needs: readonly string[] = "needs" in k ? k.needs : []; check(`${k.name} comes after ${needs.join(", ") || "nothing"}`, needs.every((n) => LINE_ONE_LESSON.slice(0, i).some((x) => x.name === n))); });

log.push("== the proof talk: lessons, then one chat; then the same lessons in other orders");
const CHAT = ["Every name is called a noun.", "A noun is a word.", "Street is a name.", "A street is a place.", "Is street a noun?", "What is a street?"];
const WANT = ["OK. What does noun mean?", "OK.", "OK. What is street a name of?", "OK. Now I know what street is a name of: a place.", "Yes. Street is a name, and a name is called a noun.", "A street is a place. It is a part of space."];
const L5 = [MEANS_CONCEPT.lines[0], ALL_CONCEPT.lines[0], EVERY_CONCEPT.lines[0], CALLED_CONCEPT.lines[0], NOUNS_CONCEPT.lines[2]] as const;
const talk = (order: readonly string[], chat: readonly string[], want: readonly string[]) => {
  log.push(`-- lessons in this order: ${order.join(" / ")}`);
  const x = loadFrozen(); for (const l of PAGE_LESSONS) x.run(l);
  const learned = order.map((l) => say(x, l, x.model));
  const { c, p } = fresh(x); chat.forEach((l, i) => is(c, p, l, want[i]!));
  return learned;
};
check("in order: every lesson line is learned", talk(L5, CHAT, WANT).every((t, i) => t === `Learned: ${L5[i]}`));
// "A name is a name of a thing." first, before anything makes name a kind: read all the same, the same chat replies
check("of-line first: every lesson line is learned", talk([L5[4], L5[0], L5[3], L5[1], L5[2]], CHAT, WANT).every((t) => t.startsWith("Learned:")));
// All before Means: that line is not read, so the chat asks what all means; answered, the talk goes on as before
const early = talk([L5[3], L5[1], L5[0], L5[2], L5[4]], [CHAT[0]!, L5[1], ...CHAT], ["What does all mean?", "OK.", ...WANT]);
check("All before Means is not kept, and asks", early[1] === "What does all mean?");

log.push("== order-free with an unseen word: the of-line before the kind line");
{ const x = page(ALL_CONCEPT.lines, EVERY_CONCEPT.lines, CALLED_CONCEPT.lines);
  is(x, x.model, "A label is a label of a thing.", "Learned: A label is a label of a thing.");
  const { c, p } = fresh(x);
  is(c, p, "A noun is a word.", "OK.");
  is(c, p, "Every label is called a noun.", "OK.");
  is(c, p, "Spoon is a label.", "OK. What is spoon a label of?");
  is(c, p, "A spoon is an object.", "OK. Now I know what spoon is a label of: an object.");
  is(c, p, "Is spoon a noun?", "Yes. Spoon is a label, and a label is called a noun.");
  // a word Bigger never met is not made into a kind by this line
  keeps(x, x.model, "A glorbix is a glorbix of a thing.", "I could not read \"thing\" in \"A glorbix is a glorbix of a thing.\": after \"A glorbix is a glorbix of a\" I had no place for it. Can you say it another way?"); }

log.push("== the owner's line alone (with All, Every and Is called): doubts shown");
const o = page(ALL_CONCEPT.lines, EVERY_CONCEPT.lines, CALLED_CONCEPT.lines);
is(o, o.model, "Every name is called a noun.", "Learned: Every name is called a noun. What does noun mean?");
{ const { c, p } = fresh(o);
  is(c, p, "Is a name a noun?", "Yes. A name is called a noun.");
  is(c, p, "What is a name called?", "A name is called a noun.");
  is(c, p, "What is a noun called?", "I don't know."); }

log.push("== taught, not coded: without the Every line Bigger asks what every means; without the All line, what all means");
{ const x = page(ALL_CONCEPT.lines, CALLED_CONCEPT.lines);
  keeps(x, x.model, "Every name is called a noun.", "What does every mean?");
  keeps(x, x.model, "Every blip is a noun.", "What does every mean?");
  keeps(x, x.model, "Every name is a noun.", "What does every mean?"); }
{ const x = page(EVERY_CONCEPT.lines, CALLED_CONCEPT.lines);
  keeps(x, x.model, "Every name is called a noun.", "What does all mean?");
  keeps(x, x.model, "Every blip is a noun.", "What does all mean?"); }

log.push("== two unseen pairs: fruit / food, buccaneer / worker; one told after the rule is covered too (none left out)");
{ const { c, p } = fresh(page(ALL_CONCEPT.lines, EVERY_CONCEPT.lines, CALLED_CONCEPT.lines));
  is(c, p, "Every fruit is called food.", "OK. What does food mean?");
  is(c, p, "What is a fruit called?", "A fruit is called food.");
  is(c, p, "An apple is a fruit.", "OK.");
  is(c, p, "Is an apple food?", "Yes. An apple is a fruit, and a fruit is called food.");
  is(c, p, "A pear is a fruit.", "OK.");
  is(c, p, "Is a pear food?", "Yes. A pear is a fruit, and a fruit is called food.");
  is(c, p, "A buccaneer is a thing.", "OK.");
  keeps(c, p, "Every buccaneer is called a worker.", "What does worker mean?");
  is(c, p, "A worker is a thing.", "OK.");
  is(c, p, "Every buccaneer is called a worker.", "OK.");
  is(c, p, "What is a buccaneer called?", "A buccaneer is called a worker.");
  is(c, p, "Is a buccaneer a worker?", "Yes. A buccaneer is called a worker.");
  is(c, p, "A slacker is a buccaneer.", "OK.");
  is(c, p, "Is a slacker a worker?", "Yes. A slacker is a buccaneer, and a buccaneer is called a worker."); }

log.push("== must-not lines: none reaches the all step, nothing is kept");
{ const { c, p } = fresh(b);
  keeps(c, p, "Some names are nouns.", "What does some mean?");
  keeps(c, p, "No name is a verb.", "What does no mean?");
  keeps(c, p, "I read every day.", "I know read is a word, but not what it means here. What is read?");
  const n = p.links.length; say(c, "Everyone is here.", p);
  // "X is Y." with Y new is kept by the kind reader as before this change (it does not go through every); flagged, not fixed here
  check("Everyone is here. is not split into every + one, and keeps no rule on a kind", !p.links.slice(n).some((l) => l.from === "one" || l.rel === "givenToEach")); }

log.push("== street, in a chat (the brain never changes)");
const chat = new Chat(b), pad = chat.pad.model;
check("Street is a name. asks what it is a name of", say(chat, "Street is a name.", pad) === "OK. What is street a name of?");
check("A street is a place. answers it", say(chat, "A street is a place.", pad) === "OK. Now I know what street is a name of: a place.");
check("What is a street? what it is, not the name link", say(chat, "What is a street?", pad) === "A street is a place. It is a part of space.");
check("Is street a noun? yes, with the because", say(chat, "Is street a noun?", pad) === "Yes. Street is a name, and a name is called a noun.");
check("Street is a name. gives one word with a names link: street -names-> place", pad.links.some((l) => l.from === "street" && l.rel === "names" && l.to === "place"));
check("Is street a name? yes", say(chat, "Is street a name?", pad) === "Yes. Street is a name.");
check("about the thing, not the word: Is a street a noun? not known", say(chat, "Is a street a noun?", pad).startsWith("I don't know. I know that a street is a place."));

log.push("== the same lines with other words: field, fountain, town, and three drawn at random from the word list");
const an = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");
const words: [string, string][] = [["zog", "A zog is an object."], ["field", "A field is a place."], ["fountain", "A fountain is an object."], ["town", "A town is a place."], ["invasion", "An invasion is a thing."], ["tunnel", "A tunnel is a place."], ["musketry", "A musketry is a thing."], ["theodolite", "A theodolite is an object."], ["cannon", "A cannon is an object."], ["donkey", "A donkey is a thing."]];
for (const [w, answer] of words) {
  const c = new Chat(b), p = c.pad.model, W = w.charAt(0).toUpperCase() + w.slice(1);
  check(`${W} is a name. asks`, say(c, `${W} is a name.`, p) === `OK. What is ${w} a name of?`);
  const up = answer.slice(0, -1).split(" ").slice(-2).join(" ");
  check(`${answer} answers it`, say(c, answer, p) === `OK. Now I know what ${w} is a name of: ${up}.`);
  check(`What is ${an(w)} ${w}? what it is`, say(c, `What is ${an(w)} ${w}?`, p).startsWith(`${answer.slice(0, -1)}.`));
  check(`Is ${w} a noun? yes`, say(c, `Is ${w} a noun?`, p) === `Yes. ${W} is a name, and a name is called a noun.`);
}

log.push("== every new name is a noun, with no line about it; words drawn at random from the word list");
for (const w of ["campfire", "navigator", "caisson"]) {
  const c = new Chat(b), p = c.pad.model, W = w.charAt(0).toUpperCase() + w.slice(1);
  check(`${W} is a name. asks`, say(c, `${W} is a name.`, p) === `OK. What is ${w} a name of?`);
  check(`Is ${w} a noun? yes, from Every name is a noun.`, say(c, `Is ${w} a noun?`, p) === `Yes. ${W} is a name, and a name is called a noun.`);
  check(`Is ${w} a word? yes, all the way up`, say(c, `Is ${w} a word?`, p) === `Yes. ${W} is a name, and a name is called a noun, and a noun is a word.`);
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
check("Caisson is not a noun. disagrees with Every name is called a noun.", say(c4, "Caisson is not a noun.", p4) === "\"Caisson is not a noun.\" and \"Every name is called a noun.\" disagree. Caisson is a name. Which one is right?" && p4.links.length === n);
check("Caisson is not a name. disagrees with Caisson is a name.", say(c4, "Caisson is not a name.", p4) === "\"Caisson is not a name.\" and \"Caisson is a name.\" disagree. Which one is right?" && p4.links.length === n);
check("Is caisson a noun? still yes", say(c4, "Is caisson a noun?", p4) === "Yes. Caisson is a name, and a name is called a noun.");
check("a long chain names only the two lines that clash; the rest is the because", say(c4, "Caisson is not a word.", p4) === "\"Caisson is not a word.\" and \"A noun is a word.\" disagree. Caisson is a name, and a name is called a noun. Which one is right?" && p4.links.length === n);
n = p4.links.length;
check("a word never told: Campfire is not a noun. does not disagree", !say(c4, "Campfire is not a noun.", p4).includes("disagree") && p4.links.length === n);

log.push("== a word whose thing is known already: it does not ask");
const c2 = new Chat(b), p2 = c2.pad.model;
check("Cup is a name. no question (a cup is known)", say(c2, "Cup is a name.", p2) === "OK.");
check("Is cup a noun? yes", say(c2, "Is cup a noun?", p2) === "Yes. Cup is a name, and a name is called a noun.");
check("a word never told: Is jug a noun? not known", say(c2, "Is jug a noun?", p2).startsWith("I don't know."));
log.push("== the code each line gives");
const code = generate(c2.pad.model).split("\n"), gives = (s: string, start: string) => check(`"${s}" gives ${start}`, code.some((l) => l.trim().startsWith(start) && l.endsWith(s)));
gives("All means each one, with none left out.", "const each = <T>(kind: readonly T[]");
gives("Every means all.", "const meaningOfEvery = (): Word");
gives("Is called gives the name of a thing.", "type IsCalled = (t: Thing) => Word;");
gives("Every name is called a noun.", "class Name extends Noun {}");
gives("Every name is called a noun.", "const nameIsCalled: Word = new Word(\"a noun\");");
gives("A name is a name of a thing.", "readonly names?: typeof Thing;");
check("the brain kept none of the chat lines", !b.model.links.some((l) => l.from === "street" && l.sentence === "Street is a name."));
writeFileSync(new URL("./nouns-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} nouns checks pass`);
if (fail > 0) process.exit(1);
