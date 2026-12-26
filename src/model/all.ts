/**
 * All, Every and "is called": what a word is taught to mean, followed to the code's own steps. "All means each one, with none
 * left out." (kept by the Means reader) links all to the go-through-each step, ATOMS.each; "Every means all." reaches it through
 * all. A word with no such meaning is asked about. A phrase taught to give a property ("Is called gives the name of a thing.")
 * keeps what it gives on the kind, so every one of the kind has it, also one told later. No word is named here.
 */
import { ancestors, isProperty, isWord, knowsMeaning, linksFrom, linksOfRel, meansOne, opens, singular, store, type Model, type Said } from "./model";
import { an } from "./things";
import { ATOMS, GIVES, MEANS, PLACES, SAY, SAY_STEP, STEP_FN, THING_SAY } from "./words";
import { step } from "./steps";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// a meaning as plain words, without the marks round them ("each one, with none left out")
const bare = (s: string) => s.toLowerCase().split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, "")).filter(Boolean).join(" ");
/** The meaning a word was told with ("Every means all."): only links the Means reader kept carry what they give. */
const meantBy = (m: Model, w: string) => linksFrom(m, w).find((l) => l.rel === MEANS.rel && l.prop !== undefined && l.not !== true)?.to;

/** Follow what a word is taught to mean, one word at a time: whether it reaches the go-through-each step, and the last word reached. */
export function meaningEnd(m: Model, w: string): { readonly each: boolean; readonly word: string } {
  const seen = [w];
  for (let at = w; ;) {
    const to = meantBy(m, at);
    if (to === undefined) return { each: false, word: at };
    const b = bare(to);
    if (b === bare(ATOMS.each)) return { each: true, word: at };
    if (b.includes(" ") || seen.includes(b)) return { each: false, word: at };
    seen.push(b); at = b;
  }
}
/** "Every name ...": a word taught to mean each one of a kind, with none left out. */
export const eachOf = (m: Model, w: string) => meaningEnd(m, w).each;

/** A line that could not be read, whose first word Bigger has no meaning for (or whose meaning stops at a word it has none
 * for, "Every means all." with no line for all): that word, to ask about. null: the first word is not the doubt. */
export function firstDoubt(m: Model, ws: readonly string[]): string | null {
  const w = ws[0];
  if (w === undefined || ws.length < 2 || meansOne(m, w) || opens(m, w) !== undefined || m.kinds.has(w) || m.objects.has(w)) return null;
  const end = meaningEnd(m, w);
  if (end.each || meantBy(m, end.word) !== undefined || knowsMeaning(m, end.word) || !isWord(m, end.word)) return null;
  return end.word;
}

/** The phrases taught to give a property, as words ("is called" gives name). */
const phrases = (m: Model) => linksOfRel(m, GIVES.rel).filter((l) => l.not !== true).map((l) => ({ words: l.from.split(" "), said: l.from, prop: l.to }));
/** In a line's chain: the opening word and the words after it so far are the start of a taught phrase. */
export const phraseGoesOn = (m: Model, so: readonly string[], w: string) => so.length > 0 && phrases(m).some((p) => p.words.length > so.length && so.every((x, i) => p.words[i] === x) && p.words[so.length] === w);
/** The whole taught phrase these words are, or null. */
export const phraseOf = (m: Model, so: readonly string[]) => phrases(m).find((p) => p.words.length === so.length && so.every((x, i) => p.words[i] === x)) ?? null;

/** "Is called gives the name of a thing.": the phrase (it opens a kind, as "is" does), the property it gives, and the kind it
 * is said of; kept as phrase -givesProperty-> name. null: not that shape. */
export function readGivesLine(m: Model, ws: readonly string[], line: string): Said | null {
  const i = ws.findIndex((_, k) => k > 1 && GIVES.shape.every((x, j) => ws[k + j] === x));
  if (i < 2 || ws.length !== i + GIVES.shape.length + 4) return null;
  const phrase = ws.slice(0, i), prop = ws[i + 2]!, kind = ws[i + 5]!;
  if (opens(m, phrase[0]!) !== PLACES.kind || ws[i + 3] !== GIVES.of || !meansOne(m, ws[i + 4]!) || !m.kinds.has(kind) || !isProperty(m, prop)) return null;
  step(SAY_STEP.reader.replace("{w}", SAY_STEP.readers.gives), STEP_FN.gives);
  const s = line.trim();
  store(m, { from: phrase.join(" "), rel: GIVES.rel, to: prop, prop: kind, sentence: s });
  return { learned: [SAY.learned.replace("{s}", s)], asks: null, says: [], couldNot: [], steps: 0 };
}
/** "Every name is called a noun.": what the phrase gives, kept on the kind (name -givenToEach-> "a noun", prop: the phrase). */
export function keepGiven(m: Model, kind: string, phrase: string, ws: readonly string[], s: string): void {
  const n = phrase.split(" ").length, at = ws.findIndex((_, i) => ws.slice(i, i + n).join(" ") === phrase);
  if (at < 0 || at + n >= ws.length) return;
  store(m, { from: kind, rel: GIVES.kept, to: ws.slice(at + n).join(" "), prop: phrase, sentence: s });
}
/** "What is a name called?": after the question part (ws up to end), the phrase's opening word (or the part's last word is it),
 * then a kind, then the phrase's other words. The answer is what the phrase gave that kind or a kind above it ("A name is
 * called a noun."). null: not that question. */
export function givenAnswer(m: Model, ws: readonly string[], end: number): { readonly about: string; readonly says: string | null } | null {
  for (const p of phrases(m)) {
    const from = ws[end - 1] === p.words[0] ? end : ws[end] === p.words[0] ? end + 1 : -1, rest = ws.slice(from);
    const tail = p.words.slice(1), thing = rest.slice(0, rest.length - tail.length);
    if (from < 0 || thing.length === 0 || !tail.every((x, j) => rest[thing.length + j] === x)) continue;
    const k = singular(m, thing[thing.length - 1]!);
    if (thing.length > 2 || (thing.length === 2 && !meansOne(m, thing[0]!)) || !m.kinds.has(k)) continue;
    const l = [k, ...ancestors(m, k)].map((at) => linksFrom(m, at).find((x) => x.rel === GIVES.kept && x.prop === p.said && x.not !== true)).find((x) => x !== undefined);
    return { about: k, says: l === undefined ? null : THING_SAY.given.replace("{A}", cap(an(k))).replace("{k}", k).replace("{p}", p.said).replace("{v}", l.to) };
  }
  return null;
}
