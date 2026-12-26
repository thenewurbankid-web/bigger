/**
 * The question and answer seed: reading its lines, and answering in five steps: 1 is it a question, 2 what does it ask for, 3 about what, 4 look it up, 5 answer. Each step is in the
 * trace; a step that fails asks about that step only. A question never stores anything. Every word used to decide is
 * a taught link: the end mark, the asking words, the question shapes, the yes / no / "I don't know" words.
 */
import { ask, hasValues, knowsMeaning, linksFrom, propertiesOfValue, makeKind, opens, singular, store, valueOf, words, type Link, type Model, type Said, linksOfRel } from "./model";
import { describe, truthOf } from "./things";
import { listTruth, ruleTruth, positionInList, stateOf } from "./rules";
import { can } from "./abilities";
import { step } from "./steps";
import { comesAfterWord, holds, placeIn, positionAtom } from "./positions";
import { SAY_STEP, STEP_FN } from "./words";
import { an } from "../plain/intent";
import { PEOPLE, QA_SAY as Q, QA_SHAPES, QA_SLOT, ROOT, type QaShape } from "./words";

const QUESTION = "question", MISSING = "missing", TRUE = "true", NOT_TRUE = "not true";

/** Match one shape: literal tokens, {x} one word, {q} the quoted part. */
function matchShape(shape: string, toks: readonly string[], quote: string | null): string[] | null {
  const sh = shape.split(" ").map((w) => w.replace(/,$/, "")), caps: string[] = [];
  if (sh.length !== toks.length) return null;
  for (let i = 0; i < sh.length; i++) {
    if (sh[i] === "{x}") caps.push(toks[i]!);
    else if (sh[i] === "{q}") { if (toks[i] !== "{q}" || quote === null) return null; caps.push(quote); }
    else if (sh[i] !== toks[i]) return null;
  }
  return caps;
}
const tokens = (line: string) => {
  const qm = /"([^"]*)"/.exec(line), quote = qm ? qm[1]! : null;
  const body = (qm ? line.replace(qm[0], " {q} ") : line).trim().replace(/\.$/, "");
  return { toks: body.split(/\s+/).filter(Boolean).map((w) => w === "{q}" ? w : w.toLowerCase().replace(/,$/, "")), quote };
};
const kindOn = (m: Model, k: string) => { const base = m.kinds.get(ROOT); if (!m.kinds.has(k) && base !== undefined) m.kinds.set(k, makeKind(k, base)); };

/** A seed line, read into one link (null: not one of the seed's shapes). */
export function readQaLine(m: Model, line: string): Said | null {
  const { toks, quote } = tokens(line), s = line.trim();
  for (const [name, shape] of Object.entries(QA_SHAPES) as [QaShape, string][]) {
    const c = matchShape(shape, toks, quote);
    if (c === null) continue;
    // "Is means one thing.": only a word that opens a place is a number word ("Things means more than one thing." is a plural)
    if ((name === "meansOneThing" || name === "meansMore") && opens(m, c[0]!) === undefined) continue;
    const link: Omit<Link, "sentence"> | null = (() => {
      switch (name) {
        case "asksForMissing": kindOn(m, c[0]!); return { from: c[0]!, rel: "asksFor", to: MISSING };
        case "endsWith": return { from: c[0]!, rel: "endsWith", to: c[1]! };
        case "asksFor": return c[0] === c[1] ? null : { from: c[1]!, rel: "askWith", to: c[0]! };
        case "atStart": return { from: TRUE, rel: "askWith", to: c[0]! };
        case "shapeAsks": return { from: c[1]!, rel: "askShape", to: c[0]! };
        case "gives": kindOn(m, c[0]!); return { from: c[0]!, rel: "gives", to: MISSING };
        case "meansTrue": return { from: TRUE, rel: "sayWith", to: c[0]! };
        case "meansNotTrue": return { from: NOT_TRUE, rel: "sayWith", to: c[0]! };
        case "meansMissing": return { from: MISSING, rel: "sayWith", to: c[0]! };
        case "whenNew": return { from: "new word", rel: "when", to: "meaning" };
        case "whenAlike": return { from: "alike", rel: "when", to: "name" };
        case "whenMissing": return { from: "missing answer", rel: "when", to: c[0]! };
        case "nothingBefore": return { from: c[0]!, rel: "position", to: "nothingBefore" };
        case "nothingAfter": return { from: c[0]!, rel: "position", to: "nothingAfter" };
        case "comesIn": return positionAtom(m, c[2]!) === undefined ? null : { from: c[1]!, rel: "comesIn", to: c[0]!, prop: c[2]! };
        case "twoComeAfter": store(m, { from: c[0]!, rel: "comesAfter", to: c[2]!, sentence: s }); return { from: c[1]!, rel: "comesAfter", to: c[2]! };
        case "oneComesAfter": return { from: c[0]!, rel: "comesAfter", to: c[1]! };
        case "listIs": return { from: "list", rel: "is", to: "things one after another" };
        case "resolved": return { from: "nested", rel: "when", to: "resolved" };
        case "replaced": return { from: "resolved", rel: "when", to: "replaced" };
        case "restSays": return { from: "rest", rel: "says", to: "kind" };
        case "everyTime": return { from: c[0]!, rel: "always", to: "every time" };
        case "asksAboutOne": return { from: c[1]!, rel: "askWith", to: c[0]! };
        case "meansOneThing": return { from: c[0]!, rel: "number", to: "one" };
        case "meansMore": return { from: c[0]!, rel: "number", to: "more" };
        case "goesWith": return { from: c[0]!, rel: "goesWith", to: c[1]! };
        case "asksAbout": return { from: c[2]!, rel: "askPart", to: `${c[0]} ${c[1]}` };
        case "anyOne": return { from: c[0]!, rel: "article", to: "any" };
        case "oneKnown": return { from: c[0]!, rel: "article", to: "known" };
        case "isSays": return { from: c[0]!, rel: "says", to: "what a thing is" };
        case "isASays": return { from: `${c[0]} ${c[1]}`, rel: "says", to: "kind" };
      }
    })();
    if (link === null) return null;
    store(m, { ...link, sentence: s });
    return { learned: [`Learned: ${s}`], asks: null, says: [], couldNot: [], steps: 0 };
  }
  return null;
}

const one = (m: Model, from: string, rel: string) => linksFrom(m, from).find((l) => l.rel === rel && l.not !== true)?.to;
const asking = (m: Model) => linksOfRel(m, "askWith").filter((l) => l.rel === "askWith" && l.not !== true);
/** A quoted shape ("What does a word mean?") as tokens with the slot marked, for matching and for asking. */
function shapeOf(q: string): { toks: string[]; slot: number } {
  const t = q.replace(/\?$/, "").split(/\s+/), lt = t.map((w) => w.toLowerCase());
  for (const sl of Object.values(QA_SLOT)) { const i = lt.findIndex((w, k) => w === sl[0] && lt[k + 1] === sl[1]); if (i >= 0) return { toks: [...t.slice(0, i), "{x}", ...t.slice(i + 2)], slot: i }; }
  return { toks: t, slot: -1 };
}
/** "What does mub mean?": a taught question shape with the word in its slot, or null when the shape is not taught. */
export function askWithShape(m: Model, asksFor: string, word: string): string | null {
  const q = one(m, asksFor, "askShape");
  if (q === undefined) return null;
  const { toks } = shapeOf(q);
  return `${toks.map((t) => (t === "{x}" ? word : t)).join(" ")}?`;
}
/** "When a word is new, ask what it means." taught? Then a new word is asked about with the meaning shape. */
export const newWordQuestion = (m: Model, word: string): string | null => (one(m, "new word", "when") === "meaning" ? askWithShape(m, "meaning", word) : null);

type Step = { readonly said: Said; readonly trace: readonly string[] };
const say = (trace: string[], text: string, ask = false): Step => ({ trace, said: { learned: [], asks: ask ? text : null, says: ask ? [] : [text], couldNot: [], steps: 0, trace } });
const notSure = (trace: string[], text: string): Said => ({ learned: [], asks: text, says: [], couldNot: [], steps: 0, trace, error: { _tag: "NotSureQuestion", kind: "input", line: text } });

/** The taught question parts: a word or words at the start, and what they ask for ("what is" -> thing, "is" -> true). */
/** Where the question part sits: "Is at the start ..." and "In a question, what comes first." say it comes first;
 * a part with no taught position may sit anywhere. Returns the longest part found and its index. */
export function findPart(m: Model, lw: readonly string[]) {
  const found = questionParts(m).flatMap((p) => lw.map((_, at) => at).filter((at) => p.toks.every((x, i) => lw[at + i] === x)).map((at) => ({ ...p, at })));
  const placed = found.filter((p) => { const where = p.asks === "true" ? "first" : placeIn(m, p.toks[0]!, QUESTION); return where === undefined || holds(m, where, lw, p.at) !== false; });
  return placed.sort((a, b) => a.at - b.at || b.toks.length - a.toks.length)[0];
}
const questionParts = (m: Model) => [...linksOfRel(m, "askWith"), ...linksOfRel(m, "askPart")].filter((l) => (l.rel === "askWith" || l.rel === "askPart") && l.not !== true).map((l) => ({ toks: l.to.split(" "), asks: l.from, unit: l.rel === "askPart" }));

/** Does the line start with a taught question part ("what", "is")? Used to keep the shape guess off such lines. */
export const startsWithQuestionPart = (m: Model, line: string) => findPart(m, words(line).map((w) => w.toLowerCase()))?.at === 0;

/** The thing part, read by one reader: "a cup", "the cup", "a red cup", "your name", "Bigger". The article's meaning is
 * taught. A word between the article and the kind is read only as a taught value ("Red is a color."), kept in values. */
export type ThingRef =
  | { readonly k: "any"; readonly name: string; readonly said: string; readonly values?: readonly string[] }
  | { readonly k: "known"; readonly name: string; readonly said: string; readonly values?: readonly string[] }
  | { readonly k: "one"; readonly name: string; readonly said: string; readonly values?: readonly string[] }
  | { readonly k: "your"; readonly prop: string; readonly said: string }
  | { readonly k: "named"; readonly name: string; readonly said: string }
  // room for a question inside a sentence ("What is first is always better": is(whatIs(first), "always better")):
  // a thing part that is the result of a function. Not read yet; the nesting task fills it.
  | { readonly k: "answerOf"; readonly question: string; readonly said: string };
export function readThingPart(m: Model, toks: readonly string[]): { ref: ThingRef; rest: string[] } | null {
  const w = toks.map((t) => t.toLowerCase()), said = (n: number) => toks.slice(0, n).join(" ");
  if (w.length === 0) return null;
  const art = one(m, w[0]!, "article");
  if (art !== undefined || meansOneWord(m, w[0]!)) {
    if (w[1] === undefined) return null;
    const k = art === "any" ? "any" : art === "known" ? "known" : "one";
    // "a red cup": taught values, then the kind. A word after them that is known but is not a kind or a thing ("a red on
    // the table") means there is no kind after the value: read as before, so the value is the thing and is asked about
    let i = 1;
    while (w[i + 1] !== undefined && propertiesOfValue(m, w[i]!).length > 0) i++;
    const n = w[i]!;
    if (i > 1 && (m.kinds.has(n) || m.objects.has(n) || !knowsMeaning(m, n))) return { ref: { k, name: n, said: said(i + 1), values: w.slice(1, i) }, rest: toks.slice(i + 1) as string[] };
    return { ref: { k, name: w[1], said: said(2) }, rest: toks.slice(2) as string[] };
  }
  if (w[0] === PEOPLE.your) return w[1] === undefined ? null : { ref: { k: "your", prop: w[1], said: said(2) }, rest: toks.slice(2) as string[] };
  return { ref: { k: "named", name: toks[0]!, said: said(1) }, rest: toks.slice(1) as string[] };
}
const meansOneWord = (m: Model, w: string) => one(m, w, "means") === "one";

/** The functions a question part runs on the thing part: what is (find), is it true (check), what it means. */
function whatIs(m: Model, ref: ThingRef, t: string): string | null {
  switch (ref.k) {
    case "any": case "one": return m.kinds.has(ref.name) ? describe(m, ref.name) : null;
    case "known": return m.objects.has(ref.name) ? describe(m, ref.name) : Q.whichOne.replace("{x}", ref.name);
    case "your": { const v = valueOf(m, PEOPLE.you, ref.prop); return v === null ? null : Q.myValue.replace("{p}", ref.prop).replace("{v}", v.value); }
    case "named": {
      if (positionAtom(m, ref.name) !== undefined) return positionInList(m, ref.name); // "What is first?" on the list said last
      const props = propertiesOfValue(m, ref.name.toLowerCase()); // "What is red?": "Red is a color.", each property it is a value of
      if (props.length > 0) return props.map((p) => Q.valueIs.replace("{X}", cap(ref.name)).replace("{a}", an(p)).replace("{p}", p)).join(" ");
      const r = ask(m, t); return r.startsWith("I don't know") ? null : r;
    }
    case "answerOf": return null;
  }
}

/** The five steps: 1 is it a question, 2 the question part, 3 the thing part, 4 look it up, 5 answer. */
export function answerQuestion(m: Model, line: string): Said {
  const trace: string[] = [], put = (k: keyof typeof Q.step, v: string) => { trace.push(Q.step[k].replace("{v}", v)); step(SAY_STEP.question[k].replace("{v}", v.replace(/\.$/, "")), STEP_FN.question[k]); };
  const mark = one(m, QUESTION, "endsWith");
  if (!can(m, "answer")) { put("question", "I can't answer yet: \"You can answer.\" is not taught"); return { learned: [], asks: null, says: [], couldNot: [Q.cantAnswer.replace("{l}", line.trim())], steps: 0, trace }; }
  if (mark === undefined || one(m, QUESTION, "asksFor") === undefined) { put("question", "I don't know what a question is"); return { learned: [], asks: null, says: [], couldNot: [Q.noQuestion.replace("{l}", line.trim())], steps: 0, trace }; }
  const t = line.trim(), ends = t.endsWith(mark), ws = words(t), lw = ws.map((w) => w.toLowerCase());
  // the question part: a taught quoted shape, else the longest taught part at the start
  const shapes = linksOfRel(m, "askShape").filter((l) => l.rel === "askShape" && l.not !== true).map((l) => ({ asks: l.from, ...shapeOf(l.to) }));
  const shaped = shapes.map((sh) => ({ sh, c: matchShape(sh.toks.join(" ").toLowerCase(), lw, null) })).find((x) => x.c !== null);
  const part = findPart(m, lw);
  const noMark = !/[.!?]$/.test(t);
  if (shaped === undefined && part === undefined) {
    if (!ends) { put("question", "no (no question part, no " + mark + ")"); return { learned: [], asks: null, says: [], couldNot: [Q.notQuestion.replace("{l}", t)], steps: 0, trace }; }
    // "A cup?": a thing part alone asks what they want to know; "A cup is an object?": asking or telling
    const alone = readThingPart(m, ws);
    put("question", `not sure (ends with ${mark}, no question part)`);
    return notSure(trace, alone !== null && alone.rest.length === 0 ? Q.whatAbout.replace("{x}", alone.ref.said.charAt(0).toLowerCase() + alone.ref.said.slice(1)) : Q.askOrTell);
  }
  if (!ends && !noMark) { put("question", `not sure (starts with a question part, ends with no ${mark})`); return notSure(trace, Q.askOrTell); }
  put("question", `yes (${ends ? `ends with ${mark}` : "no end mark"}, starts with ${shaped ? "a question shape" : `"${part!.toks.join(" ")}"`})`);
  const asksFor = shaped !== undefined ? shaped.sh.asks : part!.asks;
  put("asks", asksFor);
  const yes = one(m, TRUE, "sayWith"), no = one(m, NOT_TRUE, "sayWith"), dont = one(m, "missing answer", "when");
  /** what was found, then the answer given (by default the same words) */
  const given = (found: string, answer = found): Said => { put("found", found); put("answer", SAY_STEP.answer.given); return say(trace, answer).said; };
  const missing = (know: string | null): Said => { put("found", SAY_STEP.nothing); put("answer", SAY_STEP.answer.missing); return { ...say(trace, dont === undefined ? Q.noAnswerWord : `${dont}.${know ? ` ${know}` : ""}`).said, error: { _tag: "AnswerMissing", kind: "input", line: t } }; };
  if (shaped !== undefined) {
    const about = shaped.c![0]!; put("about", about);
    const d = describe(m, about.toLowerCase());
    if (d.startsWith("I don't know")) return missing(null);
    return given(d);
  }
  // the number word after the asking word ("what is" one thing, "what are" more than one), taught; then the thing part
  // the number word counts only where it is taught to sit: "Is and are come after what."
  const end = part!.at + part!.toks.length, nw0 = asksFor === "thing" ? lw[end] : undefined;
  const nw = nw0 !== undefined && comesAfterWord(m, nw0, part!.toks[part!.toks.length - 1]!) ? nw0 : undefined, number = nw === undefined ? undefined : one(m, nw, "number");
  const skip = end + (number !== undefined ? 1 : 0);
  if (number !== undefined) put("asks", `${asksFor}, ${number === "one" ? "one" : "more than one"} ("${nw}")`);
  const rest = ws.slice(skip), thing = readThingPart(m, rest);
  if (thing === null) { put("about", "nothing"); return notSure(trace, Q.whichThing); }
  put("about", thing.ref.said + (thing.rest.length ? ` + "${thing.rest.join(" ")}"` : ""));
  if (asksFor === TRUE) {
    const tr = truthOf(m, ["is", ...rest.map((w) => w.toLowerCase())]);
    if (tr === null) {
      // "Is the cup better?": a rule whose condition is looked up now
      const byList = listTruth(m, ["is", ...rest.map((w) => w.toLowerCase())], yes ?? "", no ?? "", dont ?? Q.noAnswerWord);
      if (byList !== null) { put("found", SAY_STEP.found.lastList.replace("{v}", byList)); put("answer", byList.startsWith(dont ?? "\u0000") ? SAY_STEP.answer.missing : SAY_STEP.answer.given); return say(trace, byList).said; }
      const byRule = ruleTruth(m, ["is", ...rest.map((w) => w.toLowerCase())], yes ?? "", dont ?? Q.noAnswerWord);
      if (byRule !== null) { put("found", SAY_STEP.found.rule.replace("{v}", byRule)); put("answer", byRule.startsWith(dont ?? "\u0000") ? SAY_STEP.answer.missing : TRUE); return say(trace, byRule).said; }
      // "Is ship a word?": the engine's identify lookup, said in the trace
      const r = ask(m, t);
      if (!r.startsWith("I don't know")) return given(SAY_STEP.found.older.replace("{v}", r), r);
      put("found", "the rest is not one thing"); return notSure(trace, Q.notOneThing.replace("{x}", rest.join(" ")));
    }
    if (tr.truth === null) return missing(tr.know);
    put("found", tr.why); put("answer", tr.truth ? TRUE : NOT_TRUE);
    const w = tr.truth ? yes : no;
    return say(trace, w === undefined ? `${tr.why}.` : `${cap(w)}. ${tr.why}.`).said;
  }
  if (asksFor === "thing" && number !== undefined && thing.rest.length === 0) {
    // the number has to agree with the thing part: "What is cups?" asks; "You goes with are." is taught
    const name = thing.ref.k === "your" ? thing.ref.prop : thing.ref.k === "answerOf" ? thing.ref.said : thing.ref.name, low = name.toLowerCase(), sing = singular(m, low), plural = sing !== low;
    const goes = one(m, low, "goesWith") === nw;
    // a word it doesn't know, as one thing or as a plural ("What are cups?" with no plural line): its own question
    if (!plural && !goes && !m.kinds.has(low) && thing.ref.k !== "your" && positionAtom(m, low) === undefined && propertiesOfValue(m, low).length === 0) { const q = newWordQuestion(m, name); if (q !== null) { put("found", `"${name}" is a new word`); return notSure(trace, q); } }
    if (!goes && ((number === "one") === plural)) { put("found", "the number does not agree"); return notSure(trace, Q.oneOrMore.replace("{x}", sing)); }
    if (plural && number === "more" && m.kinds.has(sing)) { const d = describe(m, sing, name); return given(d); }
  }
  // "What color is the cup?": a property with values, an opening word, then one thing; answered from its state
  if (asksFor === "thing" && thing.ref.k === "named" && thing.rest.length === 3 && hasValues(m, thing.ref.name.toLowerCase()) && opens(m, thing.rest[0]!.toLowerCase()) !== undefined) {
    const prop = thing.ref.name.toLowerCase(), of = readThingPart(m, thing.rest.slice(1));
    if (of !== null && of.rest.length === 0 && "name" in of.ref) {
      const x = of.ref.name.toLowerCase(), said = of.ref.said.charAt(0).toLowerCase() + of.ref.said.slice(1);
      put("asks", prop); put("about", said);
      // a state is said of one thing you know about ("the cup"), never of any one of a kind ("a cup")
      const st = of.ref.k === "known" ? stateOf(m, x, prop) : null;
      const is = thing.rest[0]!.toLowerCase();
      if (st === null) return missing(Q.notToldValue.replace("{p}", prop).replace("{x}", said).replace("{i}", is));
      return given(SAY_STEP.found.state.replace("{p}", prop).replace("{x}", said).replace("{v}", st.sentence), Q.thingValue.replace("{X}", cap(said)).replace("{i}", is).replace("{v}", st.to));
    }
  }
  if (asksFor === "thing") {
    // a thing part the reader can't take whole ("can you do"): the older lookup, said in the trace
    // words left after the thing part: a question only if the older lookup reads the whole line; else it is not one
    // ("What is first is always better", "What you say is right"): nothing is stored, the telling reading is tried
    if (thing.rest.length > 0) {
      const r = ask(m, t);
      if (r.startsWith("I don't know")) {
        put("question", `no: "${thing.rest.join(" ")}" is left after the thing part`);
        const text = ends ? Q.notOneThing.replace("{x}", rest.join(" ")) : Q.notQuestionLeft.replace("{l}", t).replace("{r}", thing.rest.join(" ")).replace("{x}", thing.ref.said);
        return { learned: [], asks: null, says: [], couldNot: [text], steps: 0, trace, error: { _tag: "NotAQuestion", kind: "input", line: t } };
      }
      return given(SAY_STEP.found.older.replace("{v}", r), r);
    }
    const d = whatIs(m, thing.ref, t);
    if (d === null) return missing(null);
    return given(d);
  }
  return missing(null);
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
