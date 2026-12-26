/** Little words (BIGA-117): not (first, BIGA-133), of (kinds), of (parts), from, in, who and and, each a taught line in the lessons, linked to
 * an engine atom. For each row the example is read and stored as the meaning shown; other words read the same way; at
 * least two lines per word are asked about and not stored (a meaning that isn't taught, or two possible meanings).
 * Lines that worked before read the same, and "part of" stays as it is. Written before the words are built, so it fails
 * until then. Each part runs in its own chat, and the words it needs are said in that chat first. Last, "only", "but" and
 * "until" stop a sentence from being used (S2a, BIGA-130). little-words-run.txt. */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loadFrozen } from "../../src/model/frozen";
import { PAGE_LESSONS } from "../../src/model/lessons";
import { Chat } from "../../src/model/chat";
let pass = 0, fail = 0; const log: string[] = [];
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const b = loadFrozen(); for (const l of PAGE_LESSONS) b.run(l);
let c = new Chat(b);
const said = (r: ReturnType<Chat["run"]>) => [...r.learned, ...r.couldNot, ...r.says, ...(r.asks ? [r.asks] : [])].join(" ");
const say = (l: string) => { const t = said(c.run(l)); log.push(`> ${l}\n  ${t}`); return t; };
const has = (t: string, p: string) => new RegExp(`(^|[^\\w-])${p}($|[^\\w-])`, "i").test(t);
/** The reply starts with this. */
const ask = (l: string, a: string) => { const t = say(l); check(l, t.startsWith(a), t); };
/** An answer, not "I don't know": it says every word in want and none in not. */
const answers = (l: string, want: string[], not: string[] = []) => {
  const t = say(l); check(l, !t.startsWith("I don't know") && want.every((p) => has(t, p)) && !not.some((p) => has(t, p)), t);
};
/** "I don't know" first, and nothing made up: none of the words in not. */
const unknown = (l: string, ...not: string[]) => { const t = say(l); check(l, t.startsWith("I don't know") && !not.some((p) => has(t, p)), t); };
/** Not stored: one question back (naming the word, when given), never "OK.". */
const asksAbout = (l: string, word?: string) => {
  const r = c.run(l), t = said(r); log.push(`> ${l}\n  ${t}`);
  check(l, r.asks !== null && (word === undefined || has(r.asks, word)) && !t.startsWith("OK."), t);
};
/** A new chat, with the words this part needs said first. Each is kept without a question. */
const chat = (name: string, words: string[]) => { log.push(`== ${name}`); c = new Chat(b); for (const w of words) ask(w, "OK."); };
const PEOPLE = ["A person is a thing."];
const MUSIC = ["Music is a thing.", "A genre is a kind."];
const GROUPS = ["A group is a thing.", "A band is a thing."];
const CITIES = ["A city is a place.", "New York is a city.", "Madrid is a city."];

// 0 each little word is a taught line in the lessons (not the frozen part); "of" has one line per meaning
/** Lines that start with a little word but were taught before this release, for other things: not counted. */
const OLDER = new Set(["In a question, what comes first."]);
const starts = (w: string) => PAGE_LESSONS.filter((l) => l.startsWith(`${w} `) && !OLDER.has(l));
for (const w of ["Not", "Of", "From", "In", "Who", "And", "Only", "But", "Until"]) check(`a taught line for ${w.toLowerCase()}`, starts(w).length > 0, starts(w).join(" / "));
check("two taught lines for of, one per meaning", starts("Of").length >= 2, starts("Of").join(" / "));

// 1 not (first): "America is not a place" is stored with not; a "not" says nothing about other kinds
const NOT_SETUP = ["A city is a place.", "Madrid is a city."];
chat("not", NOT_SETUP);
/** An answer that is "No", or says "not" with the kind; never "Yes", and never a reply that could not read the question. */
const no = (l: string, kind: string) => {
  const t = say(l);
  check(`${l} (no, or said with not; never yes)`, !/^(Yes|I could not|I don't know)\b/.test(t) && (/^No\b/.test(t) || (has(t, "not") && has(t, kind))), t);
};
ask("America is not a place.", "OK.");
no("Is America a place?", "place");
ask("Spain is not a city.", "OK."); // other words
no("Is Spain a city?", "city");
unknown("Is Spain a place?", "yes", "no"); // not a city says nothing about a place
ask("Is Madrid a city?", "Yes."); // the not did not spread to Madrid
chat("not, not stored", NOT_SETUP);
asksAbout("America is not a blorp.", "blorp"); // blorp has no taught meaning
unknown("Is America a blorp?", "yes", "no");
asksAbout("America is not."); // what America is not is missing
unknown("Is America a place?", "yes", "no");
asksAbout("Not America is a place."); // not where it can't be read
unknown("Is America a place?", "yes", "no");

// 2 of (kinds): "a genre of music" is a kind of music (is-a)
chat("of (kinds)", MUSIC);
ask("Rap is a genre of music.", "OK.");
ask("Is rap music?", "Yes.");
unknown("Is music rap?"); // not turned round
answers("What is rap?", ["music"]);
ask("Jazz is a genre of music.", "OK."); // other words
ask("Is jazz music?", "Yes.");
unknown("Is jazz rap?"); // not copied from rap
chat("of (kinds), not stored", MUSIC);
asksAbout("Rap is a blorp of music.", "blorp"); // blorp has no taught meaning
unknown("Is rap music?", "yes");
asksAbout("Rap is a genre of."); // what it is a genre of is missing
unknown("Is rap music?", "yes");
asksAbout("Rap is a genre of blorp.", "blorp"); // a kind of a thing that isn't taught
unknown("Is rap blorp?", "yes");

// 3 of (parts): "the name of the group" is the group's name (a property)
chat("of (parts)", GROUPS);
ask("The name of the group is Wu-Tang Clan.", "OK.");
answers("What is the name of the group?", ["Wu-Tang Clan"]);
unknown("What is the name of the band?", "Wu-Tang Clan"); // not copied to the band
ask("The name of the band is Zed.", "OK."); // other words
answers("What is the name of the band?", ["Zed"], ["Wu-Tang Clan"]);
answers("What is the name of the group?", ["Wu-Tang Clan"], ["Zed"]); // the band's name changed nothing
chat("of (parts), not stored", GROUPS);
asksAbout("The blorp of the group is Zed.", "blorp"); // not a taught property
unknown("What is the name of the group?", "Zed");
asksAbout("The name of the blorp is Zed.", "blorp"); // not a taught thing
unknown("What is the name of the group?", "Zed");
asksAbout("The name of the group is."); // the name is missing
unknown("What is the name of the group?");

// 4 from: "a group from America" keeps the group's origin, with its source; "America is a place" is only a guess, and
// its reason is "from". A guess is never said as a fact. "From" can also be a time or a person, and a year is never
// guessed as a place.
chat("from", GROUPS);
ask("Wu-Tang Clan is a group from America.", "OK.");
answers("Where is Wu-Tang Clan from?", ["America"]); // the owner's test
ask("Is Wu-Tang Clan a group?", "Yes.");
{ const t = say("Is America a place?"); check("Is America a place? (a guess, said with its reason, never a plain yes)", !/^Yes\b/.test(t) && has(t, "America") && has(t, "from"), t); }
unknown("Where is the band from?", "America"); // not copied to the band
ask("Zed is a band from Spain.", "OK."); // other words
answers("Where is Zed from?", ["Spain"], ["America"]);
answers("Where is Wu-Tang Clan from?", ["America"], ["Spain"]);
chat("from, a time and a person", [...GROUPS, ...PEOPLE, "Anna is a person."]);
ask("Zed is a band from 1994.", "OK.");
{ const t = say("Is 1994 a place?"); check("Is 1994 a place? (a year: never guessed as a place)", /^(I don't know|No)\b/.test(t) && !has(t, "from"), t); }
unknown("Where is Zed from?", "1994"); // 1994 is a time, not a place
ask("The band is from Anna.", "OK.");
{ const t = say("Is Anna a place?"); check("Is Anna a place? (a told person: never guessed as a place)", /^(I don't know|No)\b/.test(t) && !has(t, "from"), t); }
chat("from, not stored", GROUPS);
asksAbout("Wu-Tang Clan is a group from."); // where it is from is missing
unknown("Where is Wu-Tang Clan from?");
asksAbout("Wu-Tang Clan is a blorp from America.", "blorp"); // blorp has no taught meaning
unknown("Where is Wu-Tang Clan from?", "America");
unknown("Is America a place?", "from"); // nothing kept, so no guess either

// 5 in: "formed in New York" is a place, "formed in 1993" a time; a word that could be either is asked about
chat("in", [...GROUPS, ...CITIES, "Form is an action."]);
ask("Wu-Tang Clan was formed in New York.", "OK.");
answers("Where was Wu-Tang Clan formed?", ["New York"]);
ask("Wu-Tang Clan was formed in 1993.", "OK.");
answers("When was Wu-Tang Clan formed?", ["1993"], ["New York"]);
answers("Where was Wu-Tang Clan formed?", ["New York"], ["1993"]); // the time did not move the place
ask("Zed was formed in Madrid.", "OK."); // other words
answers("Where was Zed formed?", ["Madrid"], ["New York"]);
unknown("When was Zed formed?", "1993"); // not copied from Wu-Tang Clan
chat("in, not stored", [...GROUPS, ...CITIES, "Form is an action."]);
asksAbout("Wu-Tang Clan was formed in May.", "May"); // a place or a time: not taught which, so asked
unknown("Where was Wu-Tang Clan formed?", "May");
unknown("When was Wu-Tang Clan formed?", "May");
asksAbout("Wu-Tang Clan was formed in."); // where or when is missing
unknown("Where was Wu-Tang Clan formed?");
asksAbout("Wu-Tang Clan was blorped in New York.", "blorped"); // not a taught action
unknown("Where was Wu-Tang Clan formed?", "New York");

// 6 who: "someone who raps" is the one that does it (find the one who raps)
chat("who", [...PEOPLE, "Rap is an action.", "Sing is an action.", "GZA is a person.", "RZA is a person.", "Kai is a person."]);
ask("GZA is someone who raps.", "OK.");
answers("Who raps?", ["GZA"], ["RZA", "Kai"]);
unknown("Who sings?", "GZA"); // not copied to another action
ask("Kai is someone who sings.", "OK."); // other words
answers("Who sings?", ["Kai"], ["GZA", "RZA"]);
answers("Who raps?", ["GZA"], ["Kai"]);
chat("who, not stored", [...PEOPLE, "Rap is an action.", "GZA is a person.", "RZA is a person."]);
asksAbout("RZA is someone who blorps.", "blorps"); // not a taught action
unknown("Who blorps?", "RZA");
asksAbout("RZA is someone who."); // what RZA does is missing
unknown("Who raps?", "RZA");

// 7 and: "GZA and RZA" is both of them, or a list (1.4: both parts are kept, or neither)
const RAPPERS = [...PEOPLE, "A rapper is a person.", "Rappers means more than one rapper.", "GZA is a person.", "RZA is a person."];
chat("and", RAPPERS);
ask("GZA and RZA are rappers.", "OK.");
ask("Is GZA a rapper?", "Yes.");
ask("Is RZA a rapper?", "Yes.");
ask("Kai and Zed are rappers.", "OK."); // other words, names said here for the first time
ask("Is Zed a rapper?", "Yes.");
chat("and, a list", RAPPERS);
ask("RZA and GZA.", "OK.");
ask("What is first?", "RZA is first.");
ask("What is last?", "GZA is last.");
chat("and, not stored", RAPPERS);
asksAbout("GZA and blorp are rappers.", "blorp"); // one part can't be read, so neither is kept
unknown("Is GZA a rapper?", "yes");
asksAbout("GZA and are rappers."); // a part is missing
unknown("Is GZA a rapper?", "yes");
asksAbout("GZA and RZA are blorps.", "blorps"); // not a taught kind
unknown("Is RZA a rapper?", "yes");

// 8 only, but, until: a sentence with one of them is not used, so it is not kept as a plain fact. The same line without
// the word is kept first (in its own chat), so "Is Zed a band?" can say yes, and a "no yes" below is not luck.
// No web reader is on main yet: a told line is read the same way, and the web checks point here when S2a adds one.
const BANDS = [...GROUPS, "Zed is a band."];
chat("only, but, until: the plain line is kept", GROUPS);
ask("Zed is a band.", "OK.");
ask("Is Zed a band?", "Yes.");
for (const [w, l] of [
  ["only", "Only Zed is a band."],
  ["only", "Zed is only a band in Spain."],
  ["but", "Zed is a band, but not now."],
  ["but", "Zed is a band but Kai is not."],
  ["until", "Zed is a band until 1994."],
  ["until", "Zed was a band until May."],
] as const) {
  chat(`${w}, not used: ${l}`, GROUPS);
  { const t = say(l); check(`${l} (not used: never "OK.")`, !t.startsWith("OK."), t); }
  unknown("Is Zed a band?", "yes");
}
chat("only, but, until: a kept line stays kept", BANDS);
asksAbout("Zed is a band until 1994.", "until"); // not used, and it does not undo what was kept
ask("Is Zed a band?", "Yes.");

// 9 lines that worked before read the same; "part of" stays as it is
chat("before", []);
for (const [l, a] of [
  ["Is a cup an object?", "Yes. A cup is an object."],
  ["What is a cup?", "A cup is an object. It is in space. It has a place, and it can have a name, a color, a size and a shape."],
  ["What is a place?", "I don't know what a place is."], // "A place is a part of space." is read as before
  ["What is your name?", "My name is Bigger."],
  ["Is a towel a thing?", "Yes. A towel is an object, and an object is a thing."],
  ["A cup, a jug, a plate.", "OK."],
  ["What is first?", "The cup is first."],
  ["Is the jug first?", "No. The cup is first."],
  ["A bowl is an object.", "OK."],
  ["Is a bowl an object?", "Yes. A bowl is an object."],
] as const) { const t = say(l); check(`before: ${l}`, t === a, t); }

// 10 no little word in the engine's logic: no file outside the word files gains quoted text or a pattern with one
const WORD_FILES = new Set(["src/lessons.ts", "src/model/lessons.ts", "src/model/words.ts", "src/plain/lessons.ts", "src/plain/words.ts"]);
const LITTLE = /(^|[^A-Za-z])(not|of|from|in|who|and|only|but|until)([^A-Za-z]|$)/i;
/** Quoted text and patterns that hold a little word, per engine file, on main before this release (mostly messages). */
const BEFORE: Record<string, number> = {
  "src/model/bus.ts": 3, "src/model/find.ts": 1, "src/model/frozen.ts": 2, "src/model/model.ts": 7, "src/model/places.ts": 1,
  "src/model/questions.ts": 6, "src/model/rules.ts": 1, "src/model/things.ts": 14, "src/plain/concepts.ts": 1,
  "src/plain/intent.ts": 2, "src/plain/kindcheck.ts": 5, "src/plain/usage.ts": 2, "src/types.ts": 1,
};
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith(".ts") ? [join(d, e.name)] : []);
const littleIn = (f: string) => readFileSync(f, "utf8").split("\n")
  .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l) && !/^\s*import\b|\bfrom\s+["']/.test(l))
  .flatMap((l) => l.replace(/\/\/ .*$/, "").match(/"[^"]*"|'[^']*'|`[^`]*`|\/[^/ ][^/]*\/[gimsuy]*/g) ?? [])
  .filter((s) => LITTLE.test(s)).length;
const over = walk("src").filter((f) => !WORD_FILES.has(f)).map((f) => [f, littleIn(f)] as const).filter(([f, n]) => n > (BEFORE[f] ?? 0));
check("no little word added to the engine's logic", over.length === 0, over.map(([f, n]) => `${f}: ${n}, before ${BEFORE[f] ?? 0}`).join(", "));

writeFileSync(new URL("./little-words-run.txt", import.meta.url), log.join("\n") + "\n");
console.log(`${pass} of ${pass + fail} little words checks pass`);
if (fail > 0) process.exit(1);
