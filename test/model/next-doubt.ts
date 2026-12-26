// WS4: which open doubt is looked up next, for any subject. All lines are made up or short, never copied page text.
// Run: npx tsx test/model/next-doubt.ts
import { type Knows, type Note, actionDoubts, holds, linksOf, nextDoubt } from "../../src/model/nextdoubt";
let pass = 0, fail = 0;
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else { fail++; console.log(`FAIL ${name}\n     ${got}`); } };
const note = (subject: string, link: string, object: string): Note => ({ subject, link, object });
const CAP = 20;

// the most linked doubt first: in the question and on the notepad beats only on the notepad, whatever order they were raised in
const goal = "Does Wu-Tang Clan make hip hop?";
const goalNotes = [note("Wu-Tang Clan", "is an", "American hip hop group from Staten Island")];
check("hip hop before staten island", nextDoubt(["staten island", "hip hop"], goalNotes, goal, 1, CAP) === "hip hop");
check("hip hop is linked twice, staten island once", linksOf("hip hop", goalNotes, goal) === 2 && linksOf("staten island", goalNotes, goal) === 1);
const band = "Does the Larkin Four play jazz?";
const bandNotes = [note("Larkin Four", "is a", "jazz band from Leeds"), note("Larkin Four", "plays in", "clubs in the north of England")];
check("unseen band: jazz before leeds", nextDoubt(["leeds", "jazz", "north of england"], bandNotes, band, 1, CAP) === "jazz");
// more lines on the notepad count too, not only the question
const moreNotes = [note("Quill Harbour", "is a", "town near Brenmoor"), note("Brenmoor", "has", "hills"), note("Brenmoor", "is in", "Ostland")];
check("unseen town: the doubt on most lines first", nextDoubt(["quill harbour", "brenmoor"], moreNotes, "Is Quill Harbour big?", 0, CAP) === "brenmoor", `${linksOf("quill harbour", moreNotes, "Is Quill Harbour big?")} / ${linksOf("brenmoor", moreNotes, "Is Quill Harbour big?")}`);
// a tie keeps the order the doubts were raised in
const painterNotes = [note("Ivo Brannick", "is a", "Welsh painter"), note("Ivo Brannick", "lives in", "Cardiff")];
check("a tie keeps the order raised", nextDoubt(["painter", "cardiff"], painterNotes, "Does Ivo Brannick paint pictures?", 1, CAP) === "painter");
check("a tie keeps the order raised, the other way", nextDoubt(["cardiff", "painter"], painterNotes, "Does Ivo Brannick paint pictures?", 1, CAP) === "cardiff");
// whole words only
check("hop is not found in shop", !holds("a shop in town", "hop") && holds("hip hop group", "hip hop"));
check("a part of a word links to nothing", linksOf("hop", [note("Ann", "has", "a shop")], "Is the shop open?") === 0);
// never twice, and the cap
check("a doubt already looked up is skipped", nextDoubt(["hip hop", "staten island"], goalNotes, goal, 2, CAP, ["Hip  Hop"]) === "staten island");
check("nothing open: none", nextDoubt([], goalNotes, goal, 1, CAP) === null);
check("all looked up: none", nextDoubt(["hip hop"], goalNotes, goal, 1, CAP, ["hip hop"]) === null);
check("at the cap: none", nextDoubt(["hip hop"], goalNotes, goal, CAP, CAP) === null);
check("past the cap: none", nextDoubt(["hip hop"], goalNotes, goal, CAP + 1, CAP) === null);
check("one under the cap: still one", nextDoubt(["hip hop"], goalNotes, goal, CAP - 1, CAP) === "hip hop");

// "make" is checked as doing something: the subject's other actions become doubts. What is an action, what is general and
// what is known come from the caller (the brain); these stand-ins are only for the check.
const knows = (general: string[], known: string[] = []): Knows => ({
  action: (l) => !/^(is|are)\b/.test(l), general: (a) => general.includes(a), known: (w) => known.includes(w),
});
const did = [note("Wu-Tang Clan", "is an", "American hip hop group"), note("Wu-Tang Clan", "released", "its first album"), note("Wu-Tang Clan", "perform", "on stage"), note("Wu-Tang Clan", "released", "a second album")];
const ad = actionDoubts("Wu-Tang Clan", "make", did, knows(["make"]));
check("a general act: released and perform become doubts, each once, in order", ad.join("|") === "released|perform", ad.join("|"));
check("a kind line is not an action", !ad.includes("is an"));
check("a known action is not a doubt", actionDoubts("Wu-Tang Clan", "make", did, knows(["make"], ["perform"])).join("|") === "released");
check("a specific act is checked as itself: no doubts", actionDoubts("Wu-Tang Clan", "make", did, knows([])).length === 0);
const label = [note("Moonbell Records", "is a", "record label from Bristol"), note("Moonbell Records", "releases", "albums by many bands")];
check("unseen label: releases becomes a doubt", actionDoubts("Moonbell Records", "make", label, knows(["make"])).join("|") === "releases");
const other = [note("Nell Ashgrove", "is a", "teacher from Leeds"), note("Her brother", "makes", "furniture in York")];
check("another person's action is not about the subject", actionDoubts("Nell Ashgrove", "make", other, knows(["make"])).length === 0);
check("the asked act itself is not a doubt", actionDoubts("Tam Ostrel", "make", [note("Tam Ostrel", "make", "bread")], knows(["make"])).length === 0);
const play = [note("Larkin Four", "plays in", "clubs"), note("Larkin Four", "tours", "the north")];
check("unseen band, specific play: no doubts from its other actions", actionDoubts("Larkin Four", "play", play, knows(["make"])).length === 0);

console.log(`${pass} of ${pass + fail} next doubt checks pass`);
if (fail > 0) process.exit(1);
