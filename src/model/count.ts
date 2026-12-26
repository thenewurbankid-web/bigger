/**
 * Counting (R7). "How many asks about a number." makes "how many" a question part that asks for a number. The numbers
 * and their order are taught lines ("One, two and three are numbers.", "Two comes after one."). "How many people?"
 * counts the things known of the kind the plural names and says the number at that place in the order, then the
 * things as they were written ("Two: Anna and Ben."). No number word is in code: past the last taught number it says
 * it can't count that far, and with none known it says so. It never guesses a number.
 */
import { ancestors, linksFrom, linksOfRel, singular, store, type Model, type Said } from "./model";
import { matchWords } from "./join";
import { newWordQuestion, type ThingRef } from "./questions";
import { COUNT_REL as R, COUNT_SAY as S, COUNT_SHAPE as C, QA_SAY as Q, SAY, THING_SHAPE } from "./words";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const list = (xs: readonly string[]) => xs.length <= 1 ? xs.join("") : [xs.slice(0, -1).join(", "), THING_SHAPE.and, xs[xs.length - 1]].join(" ");

/** The things of a kind and of the kinds under it, in the order they were told. */
export function thingsOf(m: Model, kind: string): string[] {
  const out: string[] = [];
  for (const [k, xs] of m.ofKind) if (k === kind || ancestors(m, k).includes(kind)) out.push(...xs);
  return [...new Set(out)];
}

/** The things of a kind in their taught order: the one nothing comes before, then the one after each. null: not every
 * thing of the kind has a place in a taught order (things: numbers are in order, but letters and cups are not). */
export function inOrder(m: Model, kind: string): string[] | null {
  const xs = thingsOf(m, kind), set = new Set(xs);
  const before = (x: string) => linksFrom(m, x).filter((l) => l.rel === R.after && l.not !== true && set.has(l.to)).map((l) => l.to);
  const firsts = xs.filter((x) => before(x).length === 0 && xs.some((y) => before(y).includes(x)));
  if (firsts.length !== 1) return null;
  const seq = [firsts[0]!];
  for (;;) {
    const next = xs.filter((y) => before(y).includes(seq[seq.length - 1]!));
    if (next.length !== 1 || seq.includes(next[0]!)) break;
    seq.push(next[0]!);
  }
  return seq.length === xs.length ? seq : null;
}

/** A thing as it was written in the line that told its kind ("Anna is a person." -> Anna). */
export const asWritten = (m: Model, x: string) => {
  const l = linksFrom(m, x).find((k) => k.rel === R.extends && k.not !== true);
  return l?.sentence.replace(/[.!?]$/, "").split(/\s+/).find((w) => w.toLowerCase() === x) ?? x;
};

export type Counted = { readonly ok: boolean; readonly said: string; readonly found: string };
/** "How many people?": the number from the taught order, then the things. plural is the word as asked ("people").
 * Things a list said without names ("two plates") are counted from the list said last, and said as a number only. */
export function countOf(m: Model, order: readonly string[], kind: string, plural: string, dont: string): Counted {
  const xs = thingsOf(m, kind), listed = listedOf(m, kind), n = xs.length + listed.n;
  const names = list(xs.map((x) => asWritten(m, x)));
  if (n === 0 && listed.list) return { ok: false, said: S.notListed.replace("{D}", dont).replace("{x}", plural), found: S.foundNone.replace("{x}", plural) };
  if (n === 0) return { ok: false, said: S.none.replace("{D}", dont).replace("{x}", plural), found: S.foundNone.replace("{x}", plural) };
  // named things and things in a list: they may be the same ones, so it doesn't add them up
  const ln = order[Math.max(listed.n, xs.length) - 1];
  if (n > order.length && (xs.length === 0 || listed.n === 0 || ln === undefined)) return { ok: false, said: S.tooMany.replace("{D}", dont).replace("{x}", plural).replace("{n}", order[order.length - 1]!), found: S.foundTooMany.replace("{x}", plural) };
  if (xs.length > 0 && listed.n > 0) { const ln = order[listed.n - 1]!; return { ok: false, said: S.mixed.replace("{D}", dont).replace("{l}", names).replace("{n}", ln).replace("{x}", plural), found: S.foundMixed.replace("{l}", names).replace("{n}", ln).replace("{x}", plural) }; }
  const w = order[n - 1]!;
  if (listed.n > 0) return { ok: true, said: S.counted.replace("{N}", cap(w)), found: S.foundListed.replace("{n}", w).replace("{x}", plural) };
  return { ok: true, said: S.answer.replace("{N}", cap(w)).replace("{l}", names), found: S.found.replace("{n}", w).replace("{x}", plural).replace("{l}", names) };
}

/** How many of a kind (or of the kinds under it) the list said last holds, and whether a list was said at all. */
function listedOf(m: Model, kind: string): { n: number; list: boolean } {
  const its = linksOfRel(m, R.item).filter((l) => l.rel === R.item), last = its[its.length - 1]?.to;
  if (last === undefined) return { n: 0, list: false };
  const of = its.filter((l) => l.to === last && (l.from === kind || ancestors(m, l.from).includes(kind)));
  return { n: of.reduce((k, l) => k + (l.count ?? 1), 0), list: true };
}

/** "two plates" in a list: a taught number, then the plural of a known kind ("one plate" with the one-thing name).
 * The number is its place in the taught order. null: not a number and a kind. */
export function countedItem(m: Model, toks: readonly string[]): { name: string; n: number } | null {
  if (toks.length !== 2) return null;
  const w = toks[0]!.toLowerCase(), noun = toks[1]!.toLowerCase(), kind = singular(m, noun);
  const order = linksFrom(m, w).filter((l) => l.rel === R.extends && l.not !== true).map((l) => inOrder(m, l.to)).find((o) => o !== null && o.includes(w));
  if (order === undefined || order === null || !m.kinds.has(kind)) return null;
  const n = order.indexOf(w) + 1;
  return (n === 1) === (kind === noun) ? { name: kind, n } : null;
}

/** "Are there asks if things are.": these words may end a counting question (null: not this kind of line). */
export function readThereLine(m: Model, line: string): Said | null {
  const c = matchWords(C.there, line);
  if (c === null) return null;
  const s = line.trim();
  store(m, { from: c.join(" "), rel: R.asksIf, to: C.thingsAre, sentence: s });
  return { learned: [SAY.learned.replace("{s}", s)], asks: null, says: [], couldNot: [], steps: 0 };
}
const endsCount = (m: Model, rest: readonly string[]) => rest.length === 0 || linksFrom(m, rest.map((w) => w.toLowerCase()).join(" ")).some((l) => l.rel === R.asksIf && l.to === C.thingsAre && l.not !== true);

/** The plural taught for a kind ("People means more than one person." -> people), if any. */
export const pluralOf = (m: Model, kind: string) => linksOfRel(m, R.plural).find((l) => l.rel === R.plural && l.to === kind && l.not !== true)?.from;

/** A counting question's answer, or the one question it asks back. null: the question part does not ask for a kind in order. */
export type CountAnswer = { readonly found: string; readonly said: string; readonly asks: boolean; readonly ok: boolean };
export function countQuestion(m: Model, asksFor: string, thing: { ref: ThingRef; rest: readonly string[] }, rest: readonly string[], dont: string): CountAnswer | null {
  const order = inOrder(m, asksFor);
  if (order === null) return null;
  const ask = (found: string, said: string): CountAnswer => ({ found, said, asks: true, ok: false });
  // one plural, then nothing or the taught words that end a counting question ("How many people are there?")
  if (!endsCount(m, thing.rest) || !("name" in thing.ref)) return ask(S.notOne, Q.notOneThing.replace("{x}", rest.join(" ")));
  const name = thing.ref.name, low = name.toLowerCase(), kind = singular(m, low);
  if (!m.kinds.has(kind)) return ask(S.newWord.replace("{x}", name), newWordQuestion(m, name) ?? Q.whichThing);
  // one of a kind ("How many person?"): asks back with the taught plural, never counts it as more
  if (kind === low) { const p = pluralOf(m, kind); return ask(S.notPlural.replace("{x}", name), p === undefined ? Q.whichThing : S.meanPlural.replace("{p}", p)); }
  return { ...countOf(m, order, kind, low, dont), asks: false };
}
