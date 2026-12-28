/** The answer from the notepad in web search mode (WS5): yes with each step's source, maybe with what it learned, or
 * I don't know, and words not known yet passed on in the source's own words. Made-up notepads only, no page text. */
import { WEB_SAY } from "../../src/model/words";
import { answerFrom, type Fact, type Line, type Notepad, type Question } from "../../src/model/web-answer";
let pass = 0, fail = 0;
const check = (name: string, ok: boolean, got = "") => { if (ok) pass++; else fail++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : `\n     ${got}`}`); };
const done = (what: string) => { console.log(`${pass} of ${pass + fail} ${what} pass`); if (fail > 0) process.exit(1); };
const W = "Simple English Wikipedia", T = "Simple English Wiktionary";
const wp = (t: string) => `https://simple.wikipedia.org/wiki/${t}`, wt = (t: string) => `https://simple.wiktionary.org/wiki/${t}`;
const isKind = (link: string) => /^(is|are) (a|an)\b/.test(link); // the reader's call; here only for the made-up notepads
const fact = (subject: string, link: string, object: string, source: string, url: string): Fact => ({ subject, link, object, source, url });
const line = (about: string, l: string, source: string, url: string): Line => ({ about, line: l, source, url });
const pad = (facts: Fact[], lines: Line[], open: Notepad["open"] = []): Notepad => ({ facts, lines, open });

// sure: two kind-free steps prove it
{
  const q: Question = { subject: "Ivo Brannick", acts: ["paint", "paints", "painted"], object: "pictures", claim: "Ivo Brannick paints pictures" };
  const n = pad(
    [fact("Ivo Brannick", "is a", "painter", W, wp("Ivo_Brannick")), fact("painter", "is a person who paints", "pictures", T, wt("painter"))],
    [line("Ivo Brannick", "Ivo Brannick is a Welsh painter.", W, wp("Ivo_Brannick")), line("painter", "A painter is a person who paints pictures.", T, wt("painter"))],
  );
  const a = answerFrom(q, n, isKind);
  check("sure: yes, with each step's line and source", a.opens === WEB_SAY.yes && a.text === `Yes. ${W} says \"Ivo Brannick is a Welsh painter\". ${T} says \"A painter is a person who paints pictures\".`, a.text);
  check("sure: both pages are its sources", a.sources.length === 2, a.sources.join(" "));
}
// points that way: maybe, what it learned, and the word not known yet
{
  const q: Question = { subject: "Larkin Four", acts: ["play", "plays", "played"], object: "jazz", claim: "the Larkin Four plays jazz" };
  const n = pad([], [line("Larkin Four", "The Larkin Four is a jazz band from Leeds.", W, wp("Larkin_Four")), line("Larkin Four", "The band plays in clubs.", W, wp("Larkin_Four"))],
    [{ doubt: "jazz", line: "The Larkin Four is a jazz band from Leeds.", source: W }]);
  const a = answerFrom(q, n, isKind);
  check("points that way: maybe, then what it learned, then what it thinks", a.opens === WEB_SAY.maybe && a.text === `Maybe. I'm not sure, but this is what I learned: ${W} says \"The Larkin Four is a jazz band from Leeds\". ${W} says \"The band plays in clubs\". I don't know what jazz is yet. So I think the Larkin Four plays jazz.`, a.text);
  check("a maybe stores nothing", n.facts.length === 0);
  const b = answerFrom({ ...q, claim: undefined }, n, isKind);
  check("no told form from the reader: it says the answer, not a made-up sentence", b.text.endsWith("So I think the answer is yes."), b.text);
}
// the object is named but nothing says the action: I don't know, never maybe
{
  const q: Question = { subject: "Moonbell Records", acts: ["make", "makes", "made"], object: "music" };
  const n = pad([fact("Moonbell Records", "is a", "record label", W, wp("Moonbell_Records"))],
    [line("Moonbell Records", "Moonbell Records is a record label from Bristol.", W, wp("Moonbell_Records")), line("record label", "A record label is a company that sells and releases music.", T, wt("record_label"))]);
  const a = answerFrom(q, n, isKind);
  check("names the object but not the action: I don't know", a.opens === WEB_SAY.dontKnow && a.text === "I don't know.", a.text);
}
// someone else does it: the line is about her brother, not her
{
  const q: Question = { subject: "Nell Ashgrove", acts: ["make", "makes", "made"], object: "furniture" };
  const n = pad([], [line("Nell Ashgrove", "Nell Ashgrove is a teacher from Leeds.", W, wp("Nell_Ashgrove")), line("Her brother", "Her brother makes furniture in York.", W, wp("Nell_Ashgrove"))]);
  const a = answerFrom(q, n, isKind);
  check("someone else does it: I don't know", a.opens === WEB_SAY.dontKnow, a.text);
}
// nothing read: I don't know, and an unknown word is passed on in the source's own words
{
  const q: Question = { subject: "Quill Harbour", acts: ["sell", "sells"], object: "fish" };
  check("nothing read: I don't know.", answerFrom(q, pad([], []), isKind).text === "I don't know.");
  const a = answerFrom(q, pad([], [], [{ doubt: "a tidal port", line: "Quill Harbour is a tidal port.", source: W }]), isKind);
  check("an unknown word: the source's own words, then what it doesn't know yet", a.text === `I don't know. ${W} says \"Quill Harbour is a tidal port\". I don't know what a tidal port is yet.`, a.text);
}
// a circle proves nothing and doesn't loop
{
  const q: Question = { subject: "quorl", acts: ["eat", "eats"], object: "moss" };
  const a = answerFrom(q, pad([fact("quorl", "is a kind of", "vell", W, wp("Quorl")), fact("vell", "is a", "quorl", W, wp("Vell")), fact("quorl", "is a", "vell", W, wp("Quorl"))], []), isKind);
  check("a circle: ends, and no yes", a.opens === WEB_SAY.dontKnow, a.text);
}
done("web answer checks");
