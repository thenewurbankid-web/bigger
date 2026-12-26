/** Basics 1, nouns and adjectives: a phrase after "is a" read as one kind ("a living thing", "a red thing", "a big dog"),
 * linked to its last word only when the words before it describe; one question, only about the new word; yes with the
 * reason chain. Not stored wrongly: "a piece of cake", "a toy car", and "Is a tiger a noun?" (the word "tiger" is a noun;
 * a tiger is an animal). Never "I know every word" while a word has only a spelling. Written before it is built
 * (B1e), so it fails until then. The (E2) lines need "Is Rex a dog?" read too. basics1-run.txt. */
import { writeFileSync } from "node:fs";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [], replies: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
const n = b.model.links.length, last = b.model.links[n - 1]; // the brain before any chat
let c = new Chat(b);
const say = (l: string) => { const r = c.run(l), t = [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" "); log.push(`> ${l}`, `  ${t}`); replies.push(t); return t; };
const is = (l: string, want: string) => { const t = say(l); check(l, t === want, t); };
const starts = (l: string, a: string) => { const t = say(l); check(l, t.startsWith(a), t); };
/** Never a yes or an OK: that would be a line nobody taught. */
const notYes = (l: string) => { const t = say(l); check(`${l} (not yes)`, !t.startsWith("Yes.") && !t.startsWith("OK."), t); };
/** The reply must not say this (a wrong fact read back). */
const never = (l: string, wrong: string) => { const t = say(l); check(`${l} (never "${wrong}")`, !t.toLowerCase().includes(wrong.toLowerCase()), t); };

// 1 a living thing: the phrase is one kind, its last word known, so a living thing is a thing
log.push("== a living thing");
is("An animal is a living thing.", "OK. What does living mean?"); // asks only about the new word, not about animal
is("A tiger is an animal.", "OK.");
is("Is a tiger a living thing?", "Yes. A tiger is an animal, and an animal is a living thing.");
{ const t = say("Is a tiger a thing?"); // the whole chain, three steps
  check("Is a tiger a thing? (yes, with the chain)", t.startsWith("Yes. A tiger is an animal, ") && t.includes("an animal is a living thing") && t.endsWith("a living thing is a thing."), t); }
is("What is a tiger?", "A tiger is an animal.");
starts("What is an animal?", "An animal is a living thing.");
never("What is living?", "living is a"); // only a spelling: never a made-up meaning
notYes("Is a cup a living thing?"); // a cup is an object, not copied from the tiger
notYes("Is a thing a living thing?"); // the link goes one way only

// 2 an adjective: "red" between "a" and the kind describes the cup; the cup stays an object
log.push("== a red thing, a new chat"); c = new Chat(b);
is("A cup is a red thing.", "OK. What does red mean?");
is("Is a cup a red thing?", "Yes. A cup is a red thing.");
starts("Is a cup a thing?", "Yes.");
{ const t = say("What is a cup?"); check("What is a cup? (still an object)", t.startsWith("A cup is ") && t.includes("an object"), t); }
notYes("Is a plate a red thing?"); // not copied from the cup
notYes("A cup red is a thing."); // cup is a kind, so "cup red" is not one phrase
notYes("A cup is a blue cup."); // a blue cup is a cup: a cup under it would be a loop
notYes("Is a cup a blue cup?");

// 3 a name and an adjective: Rex is a dog, and big says what kind of dog
log.push("== a big dog, a new chat"); c = new Chat(b);
starts("A dog is an animal.", "OK.");
is("Rex is a big dog.", "OK. What does big mean?");
starts("Is Rex a dog?", "Yes. Rex is a big dog"); // (E2)
{ const t = say("Is Rex an animal?"); check("Is Rex an animal? (E2, yes with the chain)", t.startsWith("Yes. Rex is a big dog") && t.includes("a dog is an animal"), t); }
notYes("Is a dog a big dog?"); // one dog is big, not every dog
notYes("Is Rex a cup?");

// 4 not stored wrongly: "a piece of cake" is a piece, its last word is not the kind
log.push("== a piece of cake, a new chat"); c = new Chat(b);
starts("A cake is a food.", "OK.");
say("A slice is a piece of cake.");
notYes("Is a slice a cake?");
never("What is a slice?", "a slice is a cake");
notYes("Is a slice a food?");

// 5 not stored wrongly: a toy car is a toy, not a car, and a car is not a toy
log.push("== a toy car, a new chat"); c = new Chat(b);
starts("A toy is a thing.", "OK.");
say("A toy car is a toy.");
notYes("Is a toy car a car?");
notYes("Is a car a toy?");
never("What is a car?", "a car is a toy");

// 6 not stored wrongly: the word "tiger" is a noun, a tiger is an animal; a question stores nothing
log.push("== a noun, a new chat"); c = new Chat(b);
is("A tiger is an animal.", "OK. What does animal mean?");
notYes("Is a tiger a noun?");
is("What is a tiger?", "A tiger is an animal."); // no noun added as a kind
notYes("Is a tiger a noun?"); // still not, asked again
never("Is a tiger a thing?", "noun");

// 7 questions about a phrase kind (B1q): "What is a living thing?" reads the phrase as one name, for any taught phrase
log.push("== what is a phrase kind, a new chat"); c = new Chat(b);
starts("An animal is a living thing.", "OK."); // the page lessons may already teach it
is("A living thing is a thing.", "OK.");
starts("What is a living thing?", "A living thing is a thing.");
is("Is a living thing a thing?", "Yes. A living thing is a thing.");
notYes("Is a living thing an animal?"); // the link goes one way only
is("A crew is a rowing team.", "OK. What does rowing mean?");
is("What is a rowing team?", "What does rowing mean?"); // linked to nothing yet: only the word with no meaning is asked
is("A team is a thing.", "OK.");
is("A rowing team is a team.", "OK.");
starts("What is a rowing team?", "A rowing team is a team.");
is("Is a rowing team a team?", "Yes. A rowing team is a team.");
is("Is a crew a team?", "Yes. A crew is a rowing team, and a rowing team is a team.");
never("What is a rowing?", "a rowing is"); // only a spelling: never a made-up meaning

// 8 every line above has a word with only a spelling (living, red, big, of, car, noun...): never "I know every word"
check("never \"I know every word\" while a word has no meaning", !replies.some((t) => t.startsWith("I know every word")),
  replies.find((t) => t.startsWith("I know every word")));
check("the brain is unchanged by the chats", b.model.links.length === n && b.model.links[n - 1] === last);
writeFileSync(new URL("./basics1-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} Basics 1 checks pass`);
if (fail > 0) process.exit(1);
