/**
 * The new model, beside the old code: kinds are real classes extending their parent kind, one particular
 * thing is an object of its kind, and every fact is a link that keeps the exact sentence it came from.
 *
 * - A line is read as a chain of word steps (generators). Each step gets the payload, never changes it, and hands a new
 *   one on. What a step does comes from what the word is linked to (opens a place, is used like another word, means one),
 *   never from its spelling. Only the last step stores, and only learn() runs it: asking never stores.
 * - A guess about one thing ("Name is Bigger's property.") is asked in the exact words that will be stored; yes stores that
 *   sentence, no asks the negative the same way, no to both leaves it unsure.
 */
import { Bus } from "./bus";
import type { ShapeWait } from "./shapes";
import { questionOf, type StepError } from "./errors";
import { ASKING_SHAPE, ERROR_SAY, MISSING, type Missing } from "./words";
import { describe, isAsked, ofAsked, ofFilled, pathTo, readThingsLine } from "./things";
import { newWordQuestion, readQaLine } from "./questions";
import { readMeaningLine } from "./means";
import { eachOf, firstDoubt, keepGiven, phraseGoesOn, phraseOf, readGivesLine } from "./all";
import { readNestedRule, readStateLine, readThingList } from "./rules";
import { step } from "./steps";
import { SAY_STEP, STEP_FN } from "./words";
import { learnSentenceLine, readSentenceLine, type PlaceRules } from "./places";
import { NO_SIGNS, type Signs } from "../plain/intent";
import { NO_USAGE, type Usage } from "../plain/usage";
import { learnKindLine, NO_KIND_FACTS, readKindLine, type KindFacts, type KindLine } from "../plain/kindcheck";
import { NAME, PEOPLE, PLACES, ROOT, SAY, SHAPES, SLOT_OF, ASK, WORD_KIND, ATOMS, EQUALS_SAY, MEANING, MEANS, THING_SHAPE, GIVES, type Place } from "./words";

/** The root kind. No methods: what a thing has and can do are links. */
export class Thing { readonly name: string | undefined; constructor(has: { readonly name?: string } = {}) { this.name = has.name; } }
type Kind = new (has?: { readonly name?: string }) => Thing;

/** One fact. from -rel-> to, with the sentence it came from. rel: extends | has | can | value | opens | like | means | plural. */
export interface Link {
  readonly from: string; readonly rel: string; readonly to: string; readonly sentence: string;
  readonly not?: boolean; readonly optional?: boolean; readonly many?: boolean;
  readonly prop?: string; // rel "value": the property it is the value of ("sh" -value-> "/sh/", prop sound)
  readonly kindLine?: KindLine; // rel "rule": a taught rule of a kind, kept as read
  readonly frozen?: boolean; // part of the frozen brain (frozen.ts): ordinary teaching can't go against it
}

/** A question waiting for the person: the exact sentence a yes stores. */
export interface Question { readonly kind: "property" | "value"; readonly of: string; readonly prop: string; readonly value: string; readonly negative: boolean; readonly why: readonly string[] }

export interface Model {
  readonly kinds: Map<string, Kind>; // kind word -> class (real classes, made while it runs)
  readonly objects: Map<string, Thing>; // particular things ("you" -> the robot)
  readonly links: Link[];
  readonly told: { readonly of: string; readonly prop: string; readonly value: string; readonly sentence: string }[]; // "Your name is Bigger.", kept as told
  readonly waiting: Question[];
  readonly unsure: Set<string>; // sentences said no to, both ways: not asked again
  readonly bus: Bus; // every store is sent here
  readonly byFrom: Map<string, Link[]>; // index of links by where they start
  readonly ofKind: Map<string, string[]>; // the learned things of each kind, as written
  rules: KindFacts; // the taught rules of kinds, built from the "rule" links
  readonly values: Map<string, Thing>; // values told in words ("Bigger"): objects of the Word class
  readonly doubts: Map<string, { readonly kind: string; readonly thing: string; readonly text: string; readonly line: string }>;
  readonly plurals: Map<string, string>; // index: "letters" -> "letter", kept by store
  readonly properties: Set<string>; // index: what a "has" line put on a kind, kept by store
  readonly pairs: Map<string, Map<string, number>>; // index: "word|start|/sh/" -> the values that came next, and how often
  pairMode: "edges" | "any";
  readonly places: Map<string, PlaceRules>; // index: where a kind sits in a sentence ("verb"), from the "place" links
  signs: Signs; usage: Usage; readonly naming: Set<string>;
  shapeWait: ShapeWait | null; // a shape question waiting for yes or no (shapes.ts)
  hasFrozen?: boolean; // a frozen brain was loaded: learn checks each line against it first (trial copies don't carry it) // indexes: helping words, question words, words left out; "he" stands for ... // edges: the first two and the last two must have come at the start and the end of a learned thing
}

/** The starting set: the root kind and the kinds of the places. Everything else comes from lessons. */
export function startModel(): Model {
  const kinds = new Map<string, Kind>([[ROOT, Thing]]);
  for (const place of [PLACES.property, PLACES.action]) kinds.set(place, makeKind(place, Thing));
  kinds.set(WORD_KIND, makeKind(WORD_KIND, Thing)); // a value said in words; "A word is a list of letters." later says what it is made of
  return { kinds, objects: new Map(), links: [], told: [], waiting: [], unsure: new Set(), bus: new Bus(), byFrom: new Map(), ofKind: new Map(), rules: NO_KIND_FACTS, values: new Map(), doubts: new Map(), plurals: new Map(), properties: new Set([PLACES.property]), pairs: new Map(), pairMode: "edges", places: new Map(), signs: NO_SIGNS, usage: NO_USAGE, naming: new Set(), shapeWait: null };
}
/** A trial copy: the same knowledge, a silent bus. What a branch does to it is thrown away. */
export const trialOf = (m: Model): Model => ({ kinds: new Map(m.kinds), objects: new Map(m.objects), links: [...m.links], told: [...m.told], waiting: [...m.waiting], unsure: new Set(m.unsure), bus: new Bus(true),
  byFrom: new Map([...m.byFrom].map(([k, v]) => [k, [...v]])), ofKind: new Map([...m.ofKind].map(([k, v]) => [k, [...v]])), rules: m.rules, values: new Map(m.values), doubts: new Map(m.doubts), plurals: new Map(m.plurals), properties: new Set(m.properties), pairs: new Map([...m.pairs].map(([k, v]) => [k, new Map(v)])), pairMode: m.pairMode, places: new Map(m.places), signs: m.signs, usage: m.usage, naming: new Set(m.naming), shapeWait: m.shapeWait });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export function makeKind(name: string, parent: Kind): Kind { const C = { [cap(name)]: class extends parent {} }[cap(name)]!; return C; }

// ---- reading what a word does: links only ----
export const linksFrom = (m: Model, from: string): readonly Link[] => m.byFrom.get(from) ?? [];
const REL_KEY = "\u0001";
const INDEXED_RELS = new Set(["askWith", "item", "is", "askPart", "askShape", "then", "plural", "extends", "can", "state", "has", "partOf", "in", "sayWith", "when", "says", "always", "position", "comesIn", "comesAfter", "article", "number", "goesWith", "endsWith", "asksFor", "gives", "item", "means", "opens", MEANS.tells, GIVES.rel]);
/** Every link with this relation (only the indexed lesson relations). */
export const linksOfRel = (m: Model, rel: string): readonly Link[] => { if (!INDEXED_RELS.has(rel)) throw new Error(`not indexed: ${rel}`); return m.byFrom.get(REL_KEY + rel) ?? []; };
export const linked = (m: Model, from: string, rel: string) => linksFrom(m, from).find((l) => l.rel === rel && l.not !== true)?.to;
const canon = (m: Model, w: string) => linked(m, w, "like") ?? w;
export const opens = (m: Model, w: string): Place | undefined => linked(m, canon(m, w), "opens") as Place | undefined;
export const meansOne = (m: Model, w: string) => linked(m, w, "means") === SHAPES.one;
/** A kind kept before its meaning was taught: it has the "not known yet" link and nothing above it. */
export const meaningNotKnown = (m: Model, k: string) => ancestors(m, k).length === 0 && linksFrom(m, k).some((l) => l.rel === MEANING.rel && l.to === MEANING.notKnown);
export const singular = (m: Model, w: string) => linked(m, w, "plural") ?? w;
const isPlural = (m: Model, w: string) => linked(m, w, "plural") !== undefined;
export const words = (line: string) => line.trim().replace(/[.?!]$/, "").split(/\s+/).filter(Boolean);

/** The payload a line's chain carries. Each step returns a new one. */
interface Payload {
  readonly sentence: string;
  readonly about: { readonly word: string; readonly kind: boolean; readonly owner: boolean } | null; // owner: "your"
  readonly prop: string | null; // "your name": the property named after its owner
  readonly open: { readonly place: Place; readonly optional: boolean } | null;
  readonly one: boolean;
  readonly oneWord: string | null; // the word that said "one" ("a"), in case it is the thing itself ("a is a letter.")
  readonly filler: { readonly word: string; readonly many: boolean; readonly one: boolean } | null;
  readonly unknown: readonly string[];
  readonly opening: readonly string[]; // the opening word and the words of a taught phrase after it so far ("is called")
}

/** One word's step: a generator that takes the payload and yields the next one. */
function* wordStep(m: Model, w: string, p: Payload): Generator<Payload, Payload> {
  const low = w.toLowerCase();
  const place = opens(m, low);
  let next: Payload;
  if (place !== undefined && p.about === null && p.one && p.oneWord !== null) {
    // "a is a letter.": the word that would say "one" is the thing the line is about
    next = { ...p, about: { word: p.oneWord.toLowerCase(), kind: false, owner: false }, one: false, open: { place, optional: false } };
  } else if (place !== undefined) {
    // an opening word: after an open action ("can have"), the place is optional
    next = p.open !== null && p.open.place === PLACES.action && place !== PLACES.action ? { ...p, open: { place, optional: true } }
      : p.open !== null && p.open.place === place ? p : { ...p, open: { place, optional: false }, opening: [low] };
  } else if (meansOne(m, low)) next = { ...p, one: true, oneWord: w };
  // "Every name is a noun.": a word taught to mean each one (all.ts) makes the line about the kind, as "A name is a noun." does
  else if (p.about === null && eachOf(m, low)) next = { ...p, one: true, oneWord: null };
  // "is called": a word of a taught phrase after the opening word; the line is still a kind line, and keeps what the phrase gives
  else if (p.open !== null && p.filler === null && !p.one && phraseGoesOn(m, p.opening, low)) next = { ...p, opening: [...p.opening, low] };
  else if ((low === PEOPLE.you || low === PEOPLE.your) && p.about === null) next = { ...p, about: { word: PEOPLE.you, kind: false, owner: low === PEOPLE.your } };
  else if (p.about === null) next = { ...p, about: { word: singular(m, low), kind: p.one, owner: false }, one: false };
  else if (p.about.owner && p.open === null && p.prop === null) next = { ...p, prop: low };
  // "A living thing is ...": a known kind after one describing word (not a kind itself), before any opening word, makes one phrase
  else if (p.about.kind && !p.about.owner && p.open === null && p.prop === null && !p.one && !p.about.word.includes(" ") && !m.kinds.has(p.about.word) && m.kinds.has(singular(m, low)) && !meaningNotKnown(m, singular(m, low))) next = { ...p, about: { ...p.about, word: [p.about.word, singular(m, low)].join(" ") } };
  else if (p.open !== null && p.filler === null) next = { ...p, filler: { word: p.open.place === PLACES.kind && !p.one ? w : singular(m, low), many: isPlural(m, low), one: p.one }, one: false };
  // "a living thing": a word after the kind's filler, with no new opening or "one" word between, makes the kind one phrase
  else if (p.open !== null && p.open.place === PLACES.kind && p.filler !== null && p.filler.one && !p.one && p.prop === null) next = { ...p, filler: { ...p.filler, word: [p.filler.word, singular(m, low)].join(" "), many: isPlural(m, low) } };
  else next = { ...p, unknown: [...p.unknown, w] };
  yield next;
  return next;
}

/** The chain: every word in the order written, then the payload is what the line says. */
function* chain(m: Model, sentence: string): Generator<Payload, Payload> {
  let p: Payload = { sentence, about: null, prop: null, open: null, one: false, oneWord: null, filler: null, unknown: [], opening: [] };
  for (const w of words(sentence)) p = yield* wordStep(m, w, p);
  return p;
}
const runChain = (m: Model, sentence: string): { payload: Payload; steps: number } => {
  const g = chain(m, sentence); let steps = 0;
  for (;;) { const r = g.next(); if (r.done === true) return { payload: r.value, steps }; steps++; }
};

export interface Said { readonly learned: readonly string[]; readonly asks: string | null; readonly says: readonly string[]; readonly couldNot: readonly string[]; readonly steps: number; readonly error?: StepError; readonly trace?: readonly string[] }

// ---- the only way in: learn ----
export const store = (m: Model, l: Link) => {
  m.links.push(l);
  const at = m.byFrom.get(l.from); if (at === undefined) m.byFrom.set(l.from, [l]); else at.push(l);
  // the small lesson relations are also kept by relation, so a lookup doesn't scan every link (a million in the frozen part)
  if (INDEXED_RELS.has(l.rel)) { const k = REL_KEY + l.rel, r = m.byFrom.get(k); if (r === undefined) m.byFrom.set(k, [l]); else r.push(l); }
  if (l.kindLine !== undefined) m.rules = learnKindLine(m.rules, l.kindLine);
  if (l.rel === "plural" && l.not !== true) m.plurals.set(l.from, l.to);
  if (l.rel === "has" && l.not !== true) m.properties.add(l.to);
  if (l.rel === "extends" && l.not !== true && l.to === PLACES.property) m.properties.add(l.from); // "Color is a property."
  m.bus.emit({ type: "linked", link: l });
};
/** The plural words taught so far: "letters" -> "letter". */
export const pluralsOf = (m: Model): ReadonlyMap<string, string> => m.plurals;
/** A property: what a "has" line put on a kind ("A phonic has a sound."). */
export const isProperty = (m: Model, w: string) => m.properties.has(w);

/** Teach one line (or answer the waiting question). The only function that stores.
 * With a frozen brain, the line is first tried on a trial copy: if it would store a link that says the opposite of a
 * frozen one (same from, rel and to; "not" differs), nothing is stored and Bigger asks, naming the frozen line. */
export function learn(m: Model, line: string): Said {
  if (m.hasFrozen !== true) return learnLine(m, line);
  const trial = trialOf(m), from = m.links.length;
  learnLine(trial, line);
  for (const l of trial.links.slice(from)) {
    const f = linksFrom(m, l.from).find((x) => x.frozen === true && x.rel === l.rel && x.to === l.to && (x.not === true) !== (l.not === true));
    if (f !== undefined) return { learned: [], asks: SAY.frozenClash.replace("{s}", line.trim()).replace("{f}", f.sentence), says: [], couldNot: [], steps: 0 };
  }
  return learnLine(m, line);
}
/** Does this word mean equals after a property ("Is, for a property, means equals.")? */
export const equalsFor = (m: Model, w: string) => linked(m, canon(m, w), `${SHAPES.forPlace} ${PLACES.property}`) === ATOMS.equals;
/** "Bigger is your name.": with is as equals, the two sides can swap; read as "Your name is Bigger.", kept as typed. */
function equalsTurned(m: Model, ws: readonly string[], raw: readonly string[]): string | null {
  const n = ws.length;
  if (n < 4 || !(ws[n - 2] === PEOPLE.your || ws[n - 2] === PEOPLE.my) || !isProperty(m, ws[n - 1]!) || ws[n - 1] === PLACES.property || !equalsFor(m, ws[n - 3]!)) return null;
  const value = raw.slice(0, n - 3);
  if (value.length !== 1 || meansOne(m, ws[0]!) || ws[0] === ASK.what) return null; // "a dog is ..." is a kind line; "what is your name" asks
  const v = value[0]!, low = v.toLowerCase(); // at the start a capital is only the start, unless it is a told value ("Bigger")
  return `${cap(ws[n - 2]!)} ${ws[n - 1]} ${ws[n - 3]} ${m.values.has(v) || !m.objects.has(`word ${low}`) ? v : low}.`;
}
function learnLine(m: Model, line: string, typed: string = line): Said {
  if (m.waiting.length > 0 && isAnswer(line)) return answer(m, line);
  const ws = words(line).map((w) => w.toLowerCase());
  const turned = typed === line ? equalsTurned(m, ws, words(line)) : null;
  if (turned !== null) return learnLine(m, turned, line);
  // the question lesson: "A question ends with "?".", "What asks about a thing.", "Is means one thing." ...
  const qa = readQaLine(m, line);
  if (qa !== null) { step(SAY_STEP.reader.replace("{w}", SAY_STEP.readers.qa), STEP_FN.qa); return qa; }
  // the word lines: what a word does (the starting set reads these four shapes)
  const word = readWordLine(ws, line);
  if (word !== null) { step(SAY_STEP.reader.replace("{w}", SAY_STEP.readers.word), STEP_FN.word); store(m, word); return { learned: [SAY.learned.replace("{s}", line.trim())], asks: null, says: [], couldNot: [], steps: 0 }; }
  // "To ask for a thing, use what.", "To ask if something is true, put is first and end with ?.": the asking lessons
  const asking = readAskingLine(ws, line);
  if (asking !== null) { step(SAY_STEP.reader.replace("{w}", SAY_STEP.readers.asking), STEP_FN.asking); store(m, asking); return { learned: [SAY.learned.replace("{s}", line.trim())], asks: null, says: [], couldNot: [], steps: 0 }; }
  // a question inside a sentence: kept as a rule ("What is first is always better."); a state the rule looks up
  const nested = readNestedRule(m, typed) ?? readStateLine(m, typed) ?? readThingList(m, typed);
  if (nested !== null) { step(SAY_STEP.reader.replace("{w}", SAY_STEP.readers.rule), STEP_FN.rule); return nested; }
  // "Big means large.": a word and its meaning, by the telling shape the Means lesson teaches; a rule of a kind is left to its reader
  // "Is called gives the name of a thing.": a phrase that gives a property (all.ts)
  const gives = readGivesLine(m, ws, line);
  if (gives !== null) return gives;
  const meant = linksOfRel(m, MEANS.tells).length > 0 && readKindLine(line, pluralsOf(m), (w) => isProperty(m, w)) === null ? readMeaningLine(m, typed) : null;
  if (meant !== null) return meant;
  // a line that starts like a question ("Is a cup an object", no "?") is never stored: the ask branch reads it
  if (opens(m, ws[0] ?? "") !== undefined || ws[0] === ASK.what || linksOfRel(m, "askWith").some((l) => l.to === ws[0]))
    return { learned: [], asks: null, says: [], couldNot: [ERROR_SAY.looksLikeQuestion.replace("{l}", line.trim())], steps: 0, error: { _tag: "LooksLikeQuestion", kind: "input", line: typed } };
  // the things lesson: "Every object is in space.", "A place is a part of space.", "Color, size and shape are properties."
  const thing = readThingsLine(m, ws, words(line), line, (l) => learnLine(m, l, line));
  if (thing !== null) { step(SAY_STEP.reader.replace("{w}", SAY_STEP.readers.things), STEP_FN.things); return thing; }
  // "A word is a list of letters.": what a kind is made of; the kind's class stays, and things made before are re-read (bus)
  const made = readListLine(m, ws, line) ?? readCanBeInLine(m, ws, line);
  if (made !== null) { step(SAY_STEP.reader.replace("{w}", SAY_STEP.readers.madeOf), STEP_FN.madeOf); return made; }
  // "The verb comes after the naming part.", "\"Is\", \"can\" ... are helping words.": lines about where words sit in a sentence
  const sl = readSentenceLine(line);
  if (sl !== null) { learnSentenceLine(m, sl); store(m, { from: sl.k === "place" ? sl.place.kind : sl.k, rel: "sentenceRule", to: sl.k, sentence: line.trim() }); return { learned: [SAY.learned.replace("{s}", line.trim())], asks: null, says: [], couldNot: [], steps: 0 }; }
  // a rule of a kind ("A word has at least one vowel sound."): read by the concept reader, kept as a link
  const kl = readKindLine(line, pluralsOf(m), (w) => isProperty(m, w));
  const ruled = kl !== null ? (store(m, { from: kl.k === "rule" ? kl.rule.kind : kl.k === "asks" ? kl.kind : kl.valueKind, rel: "rule", to: kl.k, sentence: line.trim(), kindLine: kl }), true) : false;
  const { payload: p, steps } = runChain(m, line.trim());
  step(SAY_STEP.chain.replace("{a}", p.about?.word ?? SAY_STEP.nothing).replace("{o}", p.open?.place ?? SAY_STEP.none).replace("{f}", p.filler?.word ?? SAY_STEP.nothing), STEP_FN.chain);
  const done = (learned: string[], extra: Partial<Said> = {}): Said => ({ learned, asks: null, says: [], couldNot: [], steps, ...extra });
  if (ruled && (p.unknown.length > 0 || p.about === null || p.open === null || p.filler === null)) return done([SAY.learned.replace("{s}", line.trim())]);
  // a step that can't run: a typed error, made into a question by one path (errors.ts); nothing is stored
  const failed = (e: StepError, fallback: string, ask = false): Said => { step(SAY_STEP.failed.replace("{e}", e._tag), STEP_FN.failed); const q = questionOf(m, e, fallback); return done([], ask || q !== fallback ? { asks: q, error: e } : { couldNot: [q], error: e }); };
  // "Every blip is a noun." with no line for every: the first word is the doubt, asked by its meaning (all.ts)
  const doubt = (p.unknown.length > 0 || p.open === null || p.filler === null) && p.about !== null && !p.about.owner && p.about.word === ws[0] && p.about.word !== PEOPLE.you ? firstDoubt(m, ws) : null;
  if (doubt !== null) { const q = newWordQuestion(m, doubt), e: StepError = { _tag: "UnknownMeaning", kind: "input", word: doubt }; step(SAY_STEP.failed.replace("{e}", e._tag), STEP_FN.doubt); return done([], q === null ? { couldNot: [SAY.dontKnow.replace("{w}", doubt)], error: e } : { asks: q, error: e }); }
  if (p.unknown.length > 0) {
    const w = p.unknown[0]!, low = w.toLowerCase(), old = SAY.dontKnow.replace("{w}", p.unknown.join(` ${SAY.and} `));
    if (!knowsMeaning(m, low)) return failed({ _tag: isWord(m, low) ? "UnknownMeaning" : "UnknownWord", kind: "input", word: w }, old);
    const raw = words(line), at = raw.findIndex((x) => x === w);
    return done([], { couldNot: [questionOf(m, { _tag: "UnclearInput", kind: "input", word: w, line: typed, after: raw.slice(0, at).join(" ") }, old)], error: { _tag: "UnclearInput", kind: "input", word: w, line: typed, after: raw.slice(0, at).join(" ") } });
  }
  if (p.open === null) return failed({ _tag: "NoOpening", kind: "input", line: typed }, SAY.dontKnow.replace("{w}", words(line).join(" ")));
  if (p.about === null) return failed({ _tag: "MissingInput", kind: "input", line: typed, missing: "thing", where: "before" }, SAY.dontKnow.replace("{w}", words(line).join(" ")), true);
  if (p.filler === null) return failed({ _tag: "MissingInput", kind: "input", line: typed, missing: "thing", where: "after" }, SAY.openPlace.replace("{s}", line.trim().replace(/[.?!]$/, "")), true); // "You are a" -> "You are a what?"
  const s = typed.trim();
  const slot = SLOT_OF[p.open.place];
  // "Your name is Bigger.": a value told about one thing
  if (p.about.owner && p.prop !== null && slot === "extends" && !p.filler.one) {
    // with is as equals: a property has one value; the same one is known already, another one is a doubt
    const isWord = ws.find((w) => opens(m, w) === PLACES.kind);
    if (isWord !== undefined && equalsFor(m, isWord)) {
      const known = valueOf(m, p.about.word, p.prop);
      if (known !== null && known.value.toLowerCase() === p.filler.word.toLowerCase()) return done([], { says: [EQUALS_SAY.knowIt.replace("{a}", known.sentence)] });
      if (known !== null) return done([], { asks: known.frozen ? SAY.frozenClash.replace("{s}", s).replace("{f}", known.sentence) : EQUALS_SAY.notEqual.replace(/\{a\}/g, known.sentence).replace("{b}", s).replace(/\{p\}/g, p.prop).replace("{v}", known.value) });
    }
    const told = { of: p.about.word, prop: p.prop, value: p.filler.word, sentence: s };
    m.told.push(told);
    if (!m.values.has(told.value)) m.values.set(told.value, new (m.kinds.get(WORD_KIND)!)({ name: told.value }));
    m.bus.emit({ type: "told", ...told });
    const not = m.links.find((l) => l.from === p.about!.word && l.rel === "has" && l.to === p.prop && l.not === true);
    if (not !== undefined) return done([], { couldNot: [SAY.clash.replace("{a}", not.sentence).replace("{b}", s)] });
    const q = nextQuestion(m, p.about.word, p.prop, p.filler.word);
    if (q === null) { storeValue(m, p.about.word, p.prop, p.filler.word, s); return done([SAY.learned.replace("{s}", s)]); }
    m.waiting.push(q);
    return done([], { asks: askText(m, q) });
  }
  // "Your place is the kitchen.": a property told a thing, not a word value; it can't be placed, so it asks and stores nothing
  if (p.about.owner && p.prop !== null) return failed({ _tag: "CannotPlace", kind: "input", line: typed, what: words(line).slice(-2).join(" ") }, "", true);
  if (slot === "extends") {
    // "You are a thing." / "A robot is a thing.": a kind, made as a class extending the parent
    const name = p.about.word, k = p.filler.word;
    // a kind named before its meaning is taught: kept as a kind under the root, its meaning not known yet; the doubt is asked.
    // Only for a thing with nothing above it yet: a second kind above it would not be read by the lookups, so that still only asks
    // a phrase ("living thing") is one kind: under its last word when that is a known kind and the one word before it is not a
    // kind (it describes); else kept like a new kind. Only a word in it with no meaning yet is asked about
    const ph = k.split(" "), last = ph[ph.length - 1]!, under = ph.length === 2 && m.kinds.has(last) && !meaningNotKnown(m, last) && !m.kinds.has(ph[0]!) ? last : null;
    const asked = ph.length === 1 ? k : ph.find((x) => !knowsMeaning(m, x));
    // the phrase it is about ("A living thing is a thing."): its word with no meaning is asked, unless the kind was kept before
    const named = m.kinds.has(name) ? undefined : name.split(" ").find((x) => name.includes(" ") && !knowsMeaning(m, x));
    const base = m.kinds.get(ROOT), q = m.kinds.has(k) || asked === undefined ? null : newWordQuestion(m, asked);
    // a second kind above a thing is kept only for a phrase kind: the is-it-true lookup reads every kind above (things.ts)
    if (!m.kinds.has(k) && under === null && (q === null || base === undefined || (ph.length === 1 && ancestors(m, name).length > 0))) return done([], q === null ? { couldNot: [SAY.dontKnow.replace("{w}", k)], error: { _tag: "UnknownMeaning", kind: "input", word: k } } : { asks: q, error: { _tag: "UnknownMeaning", kind: "input", word: k } });
    // "A cup is a blue cup.": the phrase would sit under the thing it describes, a loop, so nothing is stored
    if (!m.kinds.has(k) && under !== null && pathTo(m, under, name) !== null) return done([], { couldNot: [ERROR_SAY.makesLoop.replace("{l}", typed.trim()).replace("{x}", name)] });
    if (!m.kinds.has(k) && under !== null) { m.kinds.set(k, makeKind(k, m.kinds.get(under)!)); store(m, { from: k, rel: SLOT_OF.kind, to: under, sentence: s }); }
    else if (!m.kinds.has(k)) { m.kinds.set(k, makeKind(k, base!)); store(m, { from: k, rel: MEANING.rel, to: MEANING.notKnown, sentence: s }); }
    const parent = m.kinds.get(k)!;
    // a kind gets its class; a particular thing is an object of its kind's class. You (Bigger) also gets a class of its own,
    // since what you are taught you can do goes on it. A kind whose meaning was not known yet is filled: the same class, now under its parent
    if ((p.about.kind || name === PEOPLE.you) && m.kinds.has(name) && meaningNotKnown(m, name)) { const C = m.kinds.get(name)!; if (parent === C || parent.prototype instanceof C) return done([], { couldNot: [SAY.dontKnow.replace("{w}", s)] }); Object.setPrototypeOf(C, parent); Object.setPrototypeOf(C.prototype, parent.prototype); }
    if (p.about.kind || name === PEOPLE.you) { if (!m.kinds.has(name)) m.kinds.set(name, makeKind(name, parent)); }
    if (!p.about.kind) { const o = new (m.kinds.get(name === PEOPLE.you ? name : p.filler.word)!)(); m.objects.set(name, o); const at = m.ofKind.get(p.filler.word); if (at === undefined) m.ofKind.set(p.filler.word, [name]); else at.push(name); }
    store(m, { from: name, rel: "extends", to: p.filler.word, sentence: s });
    // "Every name is called a noun.": the phrase gives the kind its name, kept on the kind for "What is a name called?"
    const phrase = phraseOf(m, p.opening);
    if (phrase !== null && p.about.kind) keepGiven(m, name, phrase.said, ws, s);
    // "Street is a name.": one word, linked to its kind of word; its "of" place ("A name is a name of a thing.") is filled
    // when the thing it names is known, else asked. "A street is a place." fills a place that waited for it
    const q2 = q ?? (!p.about.kind ? ofAsked(m, name) : null) ?? (named === undefined ? null : newWordQuestion(m, named));
    const now = p.about.kind ? ofFilled(m, name, p.filler.word, s) : [];
    return done([SAY.learned.replace("{s}", s)], { ...(q2 === null ? {} : { asks: q2 }), ...(now.length > 0 ? { says: now } : {}) });
  }
  // "A thing has properties." / "A thing can do actions." / "A thing can have a name.": a place on every thing of the kind
  if (!m.kinds.has(p.about.word)) return done([], { couldNot: [SAY.dontKnow.replace("{w}", p.about.word)] });
  store(m, { from: p.about.word, rel: slot === "properties" ? "has" : "can", to: p.filler.word, sentence: s, many: p.filler.many, optional: p.open.optional });
  return done([SAY.learned.replace("{s}", s)]);
}

/** "A word is a list of letters.": the kind (kept, or made) is made of parts of the other kind. Things of the kind made
 * before the line are re-read with it: a told value "Bigger" is now a list of letters, or says which part is not one. */
/** "An apostrophe can be in a word.": a thing of that kind may be a part of the kind too, beside what the kind is a list of. */
function readCanBeInLine(m: Model, ws: readonly string[], line: string): Said | null {
  if (ws.length !== 7 || !SHAPES.canBeIn.every((x, k) => ws[2 + k] === x) || !meansOne(m, ws[0]!) || !meansOne(m, ws[5]!)) return null;
  const part = ws[1]!, kind = ws[6]!;
  const said = (learned: string[], couldNot: string[] = []): Said => ({ learned, asks: null, says: [], couldNot, steps: 0 });
  const unknown = [part, kind].filter((k) => !m.kinds.has(k));
  if (unknown.length > 0) return said([], [SAY.dontKnow.replace("{w}", unknown.join(` ${SAY.and} `))]);
  store(m, { from: kind, rel: "canHold", to: part, sentence: line.trim(), many: true });
  return said([SAY.learned.replace("{s}", line.trim())]);
}
/** Can c be a part of a thing of the kind: it is the kind's part, or a kind a line said can be in it. */
export const fitsPart = (m: Model, kind: string, part: string, c: string): boolean => {
  const isOf = (k: string) => { const K = m.kinds.get(k); return K !== undefined && m.objects.get(c.toLowerCase()) instanceof K; };
  return isOf(part) || linksFrom(m, kind).some((l) => l.rel === "canHold" && isOf(l.to));
};

function readListLine(m: Model, ws: readonly string[], line: string): Said | null {
  const at = SHAPES.listOf.every((x, k) => ws[2 + k] === x) ? 2 : -1;
  if (at < 0 || ws.length !== 7 || linked(m, ws[0]!, "means") !== SHAPES.one) return null;
  const kind = ws[1]!, part = singular(m, ws[6]!);
  const said = (learned: string[], couldNot: string[] = [], says: string[] = []): Said => ({ learned, asks: null, says, couldNot, steps: 0 });
  if (!m.kinds.has(part)) return said([], [SAY.dontKnow.replace("{w}", ws[6]!)]);
  if (!m.kinds.has(kind)) m.kinds.set(kind, makeKind(kind, Thing));
  const s = line.trim();
  store(m, { from: kind, rel: "madeOf", to: part, sentence: s, many: true });
  const kl = readKindLine(s, pluralsOf(m), (w) => isProperty(m, w));
  if (kl !== null) store(m, { from: kind, rel: "rule", to: kl.k, sentence: s, kindLine: kl });
  // things of the kind made before this line, read again with it
  const before = kind === WORD_KIND ? [...m.values.keys()] : [];
  const reread = before.map((v) => { const bad = [...v].find((c) => !fitsPart(m, kind, part, c)); return bad === undefined ? SAY.nowParts.replace("{x}", v).replace("{k}", kind).replace("{ps}", ws[6]!).replace("{l}", [...v.toLowerCase()].join(", ")) : SAY.notPart.replace("{c}", bad).replace("{p}", part).replace("{x}", v); });
  return said([SAY.learned.replace("{s}", s)], [], reread);
}

/** "Is opens a kind.", "Are is used like is.", "A means one.", "Properties means more than one property." */
function readWordLine(ws: readonly string[], line: string): Link | null {
  const s = line.trim();
  const at = (shape: readonly string[], i: number) => shape.every((x, k) => ws[i + k] === x);
  if (ws.length === 4 && at(SHAPES.opens, 1) && (ws[3]! in PLACES)) return { from: ws[0]!, rel: "opens", to: ws[3]!, sentence: s };
  if (ws.length === 5 && at(SHAPES.usedLike, 1)) return { from: ws[0]!, rel: "like", to: ws[4]!, sentence: s };
  // "Is, for a property, means equals.": what a word does when what it follows is of that place, linked to an atom
  if (ws.length === 6 && ws[0]!.endsWith(",") && ws[1] === SHAPES.forPlace && ws[3]!.endsWith(",") && (ws[3]!.slice(0, -1) in PLACES) && at(SHAPES.means, 4)) return { from: ws[0]!.slice(0, -1), rel: `${SHAPES.forPlace} ${ws[3]!.slice(0, -1)}`, to: ws[5]!, sentence: s };
  if (ws.length === 3 && at(SHAPES.means, 1) && ws[2] === SHAPES.one) return { from: ws[0]!, rel: "means", to: SHAPES.one, sentence: s };
  if (ws.length === 6 && at(SHAPES.means, 1) && at(SHAPES.more, 2)) return { from: ws[0]!, rel: "plural", to: ws[5]!, sentence: s };
  return null;
}

// ---- guesses about one thing, asked in the words that will be stored ----
/** How a stored sentence names one thing: by its name once told ("Bigger's"), else as the person sees it ("your"). */
const nameOf = (m: Model, of: string) => m.told.find((t) => t.of === of && t.prop === NAME)?.value;
const whose = (m: Model, of: string) => { const n = nameOf(m, of); return n === undefined ? PEOPLE.your : cap(n) + PEOPLE.owns; };
/** The one sentence a question shows and a yes stores. */
export function sentenceOf(m: Model, q: Question): string {
  const t = whose(m, q.of);
  return q.kind === "property"
    ? (q.negative ? SAY.isNotProp : SAY.isProp).replace("{P}", cap(q.prop)).replace("{T}", t)
    : (q.negative ? SAY.isNotValue : SAY.isValue).replace("{V}", cap(q.value)).replace("{T}", t).replace("{p}", q.prop);
}
/** Everything it extends, nearest first. */
export const ancestors = (m: Model, w: string): string[] => { const out: string[] = []; let at = thingUp(m, w); while (at !== undefined && !out.includes(at)) { out.push(at); at = thingUp(m, at); } return out; };
/** The kind a thing is under, nearest first; a word's link to its kind of word is not one (Street is a name. A street is a place.). */
const thingUp = (m: Model, w: string) => linksFrom(m, w).find((l) => l.rel === SLOT_OF.kind && l.not !== true && !isWordLink(m, l))?.to;
/** "Street is a name.": told of a kind, with no "a": a particular one of it, not a kind line. */
export const toldOf = (m: Model, l: Link) => m.objects.has(l.from) && m.ofKind.get(l.to)?.includes(l.from) === true;
/** A kind of word: word, or a kind put under one by a kind line ("A noun is a word.", "A name is a noun."). */
export function isWordKind(m: Model, k: string, seen: readonly string[] = []): boolean {
  if (k === WORD_KIND) return true;
  if (seen.includes(k)) return false;
  return linksFrom(m, k).some((l) => l.rel === SLOT_OF.kind && l.not !== true && !toldOf(m, l) && isWordKind(m, l.to, [...seen, k]));
}
/** "Street is a name.": everything is a word; this links the word to its kind of word. Only questions about the word use it ("Is street a noun?"). */
export const isWordLink = (m: Model, l: Link) => l.rel === SLOT_OF.kind && l.not !== true && l.from !== PEOPLE.you && toldOf(m, l) && isWordKind(m, l.to);
/** The link a kind's "of" place is kept as: "A name is a name of a thing." gives name -names-> thing; a word of it then names its thing. */
export const ofRel = (k: string) => THING_SHAPE.ofLink.replace("{k}", k);
/** The "of" place a thing of this kind has, from the kind or a kind above it: the kind that has it, the link, what it is of. */
export function ofPlaceOf(m: Model, kind: string): { at: string; rel: string; of: string } | null {
  for (const at of [kind, ...ancestors(m, kind)]) { const l = linksFrom(m, at).find((x) => x.rel === ofRel(at) && x.not !== true); if (l !== undefined) return { at, rel: l.rel, of: l.to }; }
  return null;
}
/** What it knows that bears on "is P a property of X": the lines that say things of its kind have it, or have properties. */
function reasons(m: Model, of: string, prop: string): string[] {
  const up = ancestors(m, of);
  const direct = m.links.filter((l) => up.includes(l.from) && l.rel === "has" && l.to === prop).map((l) => l.sentence);
  const any = m.links.filter((l) => up.includes(l.from) && l.rel === "has" && l.to === PLACES.property).map((l) => l.sentence);
  const is = m.links.filter((l) => l.from === of && l.rel === "extends").map((l) => l.sentence);
  return [...(direct.length > 0 ? direct : any), ...is];
}
function nextQuestion(m: Model, of: string, prop: string, value: string): Question | null {
  const has = m.links.some((l) => l.from === of && l.rel === "has" && l.to === prop && l.not !== true);
  if (!has) { const q: Question = { kind: "property", of, prop, value, negative: false, why: reasons(m, of, prop) }; return m.unsure.has(sentenceOf(m, q)) ? null : q; }
  const valued = m.links.some((l) => l.from === of && l.rel === "value" && l.not !== true && l.sentence.includes(prop));
  if (valued) return null;
  return { kind: "value", of, prop, value, negative: false, why: [] };
}
function askText(m: Model, q: Question): string {
  const told = m.told.filter((t) => t.of === q.of && t.prop === q.prop).map((t) => SAY.knowTold.replace("{s}", t.sentence));
  const what = q.kind === "property" ? SAY.notSureProp.replace("{p}", q.prop) : SAY.notSureValue.replace("{v}", q.value).replace("{p}", q.prop);
  const known = [...told, ...q.why.map((r) => SAY.knowRule.replace("{r}", inFirstPerson(r.replace(/[.]$/, "")).replace(/^\w+/, (w) => (w === PEOPLE.i ? w : w.toLowerCase()))))];
  const ask = SAY.confirm.replace("{s}", sentenceOf(m, q));
  return q.negative ? ask : SAY.doubt.replace("{what}", what).replace("{known}", known.join("; ")).replace("{q}", ask);
}
/** Bigger speaks of itself as "I": the person's "you are" is its "I am", "your" its "my". */
const inFirstPerson = (s: string) => s.split(" ").map((w, i, all) => (w.toLowerCase() === PEOPLE.you && all[i + 1]?.toLowerCase() === ASK.are ? PEOPLE.i : w.toLowerCase() === ASK.are && all[i - 1]?.toLowerCase() === PEOPLE.you ? SAY.am : w.toLowerCase() === PEOPLE.your ? PEOPLE.my : w)).join(" ");
/** A whole yes or no reply ("Yes.", "Right.", "Yes, that's right."), never a full line that only starts with such a word ("Right can be an adjective."). */
export const isAnswer = (line: string) => {
  const ws = words(line).map((w) => w.toLowerCase().replace(/[,!.]+$/, ""));
  const first = ws[0] ?? "";
  return ((ASK.yes as readonly string[]).includes(first) || (ASK.no as readonly string[]).includes(first)) && ws.slice(1).every((w) => (ASK.rest as readonly string[]).includes(w));
};
/** "To ask for a place, use where." / "To ask if something is true, put is first and end with ?.": which word asks for what. */
function readAskingLine(ws: readonly string[], line: string): Link | null {
  const s = line.trim(), at = (shape: readonly string[], i: number) => shape.every((x, k) => ws[i + k] === x);
  if (ws.length === 7 && at(ASKING_SHAPE.forKind, 0) && ws[4]!.endsWith(",") && ws[5] === ASKING_SHAPE.use) {
    const kind = ws[4]!.slice(0, -1);
    if (kind in MISSING) return { from: MISSING[kind as Missing], rel: "askWith", to: ws[6]!.replace(/[.?!]$/, ""), sentence: s };
  }
  const tw = s.replace(/[.]$/, "").split(/\s+/).map((w) => w.toLowerCase());
  if (tw.length === ASKING_SHAPE.ifTrue.length + 1 + ASKING_SHAPE.first.length + 1 && at.call(null, ASKING_SHAPE.ifTrue, 0) && ASKING_SHAPE.first.every((x, k) => tw[ASKING_SHAPE.ifTrue.length + 1 + k] === x))
    return { from: MISSING.truth, rel: "askWith", to: tw[ASKING_SHAPE.ifTrue.length]!, sentence: s, prop: tw[tw.length - 1] };
  return null;
}
/** Does Bigger know what this word means (a kind, a property, a value, a link of its own), not only that it is a word? */
// an open question kept for a word ("the meaning of zorp is not known yet") is not a meaning
const WORD_RELS = new Set(["isA", "letter", "phonic", "vowel sound", "together", "cameFrom", MEANING.rel]);
/** Is this a word Bigger has met (the word list, or a word told before), whether or not it knows what it means? */
export const isWord = (m: Model, w: string) => m.objects.has(`word ${w}`);
export const knowsMeaning = (m: Model, w: string) => m.kinds.has(w) || m.properties.has(w) || m.values.has(w) || [...m.values.keys()].some((v) => v.toLowerCase() === w) || linksFrom(m, w).some((l) => !WORD_RELS.has(l.rel)) || m.objects.has(w);

/** The value a thing's property is known to have: told, and its value link kept (with whether it is frozen). */
export function valueOf(m: Model, of: string, prop: string): { value: string; sentence: string; frozen: boolean } | null {
  for (const t of [...m.told].reverse()) {
    if (t.of !== of || t.prop !== prop) continue;
    const l = linksFrom(m, of).find((x) => x.rel === "value" && x.to === t.value && x.not !== true);
    if (l !== undefined) return { value: t.value, sentence: l.sentence, frozen: l.frozen === true };
  }
  return null;
}
function storeValue(m: Model, of: string, prop: string, value: string, sentence: string) { store(m, { from: of, rel: "value", to: value, sentence }); }

/** Yes stores exactly the asked sentence; no asks the negative; no to both leaves it unsure. */
function answer(m: Model, line: string): Said {
  const q = m.waiting.shift()!;
  const yes = (ASK.yes as readonly string[]).includes(words(line)[0]!.toLowerCase().replace(/,$/, ""));
  const s = sentenceOf(m, q) + ".";
  const said = (learned: string[], asks: string | null, says: string[] = []): Said => ({ learned, asks, says, couldNot: [], steps: 0 });
  if (yes) {
    if (q.kind === "property") store(m, { from: q.of, rel: "has", to: q.prop, sentence: s, not: q.negative });
    else store(m, { from: q.of, rel: "value", to: q.value, sentence: s, not: q.negative });
    if (q.kind === "property" && !q.negative) { const n = nextQuestion(m, q.of, q.prop, q.value); if (n !== null) { m.waiting.push(n); return said([SAY.learned.replace("{s}", s)], askText(m, n)); } }
    return said([SAY.learned.replace("{s}", s)], null);
  }
  if (!q.negative) { const n = { ...q, negative: true }; m.waiting.push(n); return said([], askText(m, n)); }
  m.unsure.add(sentenceOf(m, { ...q, negative: false })); m.unsure.add(sentenceOf(m, q));
  return said([], null, [SAY.unsure]);
}

// ---- asking: reads only ----
/** "Is ship a word?" is answered by the identify step (learnword.ts), which plugs in here. */
let whatIs: ((m: Model, kind: string, text: string) => string) | null = null;
export const plugIdentify = (f: (m: Model, kind: string, text: string) => string) => { whatIs = f; };
/** "What are you?", "What is your name?", "What can you do?", "What is Bigger?", "What has a name?", "Is name your property?" */
export function ask(m: Model, line: string): string {
  const ws = words(line).map((w) => w.toLowerCase());
  const an = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");
  if (ws[0] !== ASK.what && ws[0] !== ASK.is) return SAY.dontKnow.replace("{w}", line.trim());
  if (ws[0] === ASK.what && ws[1] === ASK.are && ws[2] === PEOPLE.you) { const k = linked(m, PEOPLE.you, "extends"); return k === undefined ? SAY.dontKnow.replace("{w}", PEOPLE.you) : SAY.iAm.replace("{a}", an(k)).replace("{k}", k); }
  if (ws[0] === ASK.what && ws[1] === ASK.is && ws[2] === PEOPLE.your && ws[3] !== undefined) {
    const v = m.links.find((l) => l.from === PEOPLE.you && l.rel === "value" && l.not !== true && l.sentence.includes(ws[3]!))?.to ?? m.told.find((t) => t.of === PEOPLE.you && t.prop === ws[3])?.value;
    return v === undefined ? SAY.dontKnowMy.replace("{p}", ws[3]) : SAY.myName.replace("{p}", ws[3]).replace("{v}", v);
  }
  if (ws[0] === ASK.what && ws[1] === ASK.can && ws[2] === PEOPLE.you && ws[3] === ASK.do) {
    const acts = [PEOPLE.you, ...ancestors(m, PEOPLE.you)].flatMap((w) => m.links.filter((l) => l.from === w && l.rel === "can" && !l.many && l.to !== PLACES.action).map((l) => l.to));
    return acts.length === 0 ? SAY.cantDo : SAY.canDo.replace("{l}", acts.length === 1 ? acts[0]! : `${acts.slice(0, -1).join(", ")} ${SAY.and} ${acts[acts.length - 1]}`);
  }
  if (ws[0] === ASK.what && ws[1] === ASK.has && ws[3] !== undefined) {
    const p = ws[3];
    const ones = m.links.filter((l) => l.rel === "has" && l.to === p && l.not !== true).map((l) => (l.from === PEOPLE.you ? PEOPLE.i : `${an(l.from)} ${l.from}`));
    return ones.length === 0 ? SAY.nothingHas.replace("{a}", an(p)).replace("{p}", p) : SAY.hasIt.replace("{l}", cap(ones.join(` ${SAY.and} `))).replace("{have}", ones.length > 1 || ones[0] === PEOPLE.i ? "have" : "has").replace("{a}", an(p)).replace("{p}", p);
  }
  if (ws[0] === ASK.what && ws[1] === ASK.is && ws[2] !== undefined && ws.length === 3) {
    const of = m.links.find((l) => l.rel === "value" && l.not !== true && l.to.toLowerCase() === ws[2])?.from;
    const k = of === undefined ? undefined : linked(m, of, "extends");
    return of === undefined || k === undefined ? SAY.dontKnow.replace("{w}", ws[2]) : SAY.itIs.replace("{x}", cap(ws[2])).replace("{a}", an(k)).replace("{k}", k);
  }
  // "Is your name Bigger?" / "Is Bigger your name?": with is as equals, the known value is checked
  if (ws.length === 4 && equalsFor(m, ws[0]!)) {
    const at = ws[1] === PEOPLE.your ? 1 : ws[2] === PEOPLE.your ? 2 : -1;
    const prop = at < 0 ? undefined : ws[at + 1];
    if (prop !== undefined && isProperty(m, prop) && prop !== PLACES.property) {
      const x = at === 1 ? words(line)[3]! : words(line)[1]!, known = valueOf(m, PEOPLE.you, prop);
      if (known === null) return SAY.dontKnowMy.replace("{p}", prop);
      return (known.value.toLowerCase() === x.toLowerCase() ? EQUALS_SAY.yes : EQUALS_SAY.no).replace("{p}", prop).replace("{v}", known.value).replace("{x}", x);
    }
  }
  // "What is a cup?" / "Is a cup an object?": described and checked from the links, the chain as the reason
  if (ws[0] === ASK.what && ws[1] === ASK.is && ws.length === 4 && meansOne(m, ws[2]!)) return describe(m, singular(m, ws[3]!));
  if (ws[0] === ASK.is && ws.length === 5 && meansOne(m, ws[1]!) && meansOne(m, ws[3]!) && m.kinds.has(ws[2]!)) return isAsked(m, ws[2]!, ws[4]!);
  if (ws[0] === ASK.is && ws.length === 4 && meansOne(m, ws[2]!) && m.kinds.has(ws[3]!) && whatIs !== null) return whatIs(m, ws[3]!, ws[1]!);
  if (ws[0] === ASK.is && ws[2] === PEOPLE.your && ws[3] !== undefined) {
    const l = m.links.find((x) => x.from === PEOPLE.you && x.rel === "has" && x.to === ws[1]);
    return l === undefined ? SAY.dontKnow.replace("{w}", line.trim()) : (l.not === true ? SAY.noButNot : SAY.yesBecause).replace("{s}", l.sentence);
  }
  return SAY.dontKnow.replace("{w}", line.trim());
}

/** A line from a person: a question is asked (reads only), anything else goes to learn. */
export function run(m: Model, line: string): Said {
  const t = line.trim();
  if (t.endsWith("?") && !(m.waiting.length > 0 && isAnswer(t))) return { learned: [], asks: null, says: [ask(m, t)], couldNot: [], steps: 0 };
  return learn(m, t);
}
