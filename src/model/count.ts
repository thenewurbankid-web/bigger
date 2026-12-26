/**
 * Counting (R7). "How many asks about a number." makes "how many" a question part that asks for a number. The numbers
 * and their order are taught lines ("One, two and three are numbers.", "Two comes after one."). "How many people?"
 * counts the things known of the kind the plural names and says the number at that place in the order, then the
 * things as they were written ("Two: Anna and Ben."). No number word is in code: past the last taught number it says
 * it can't count that far, and with none known it says so. It never guesses a number.
 */
import { ancestors, linksFrom, linksOfRel, singular, type Model } from "./model";
import { newWordQuestion, type ThingRef } from "./questions";
import { COUNT_REL as R, COUNT_SAY as S, QA_SAY as Q, THING_SHAPE } from "./words";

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
const asWritten = (m: Model, x: string) => {
  const l = linksFrom(m, x).find((k) => k.rel === R.extends && k.not !== true);
  return l?.sentence.replace(/[.!?]$/, "").split(/\s+/).find((w) => w.toLowerCase() === x) ?? x;
};

export type Counted = { readonly ok: boolean; readonly said: string; readonly found: string };
/** "How many people?": the number from the taught order, then the things. plural is the word as asked ("people"). */
export function countOf(m: Model, order: readonly string[], kind: string, plural: string, dont: string): Counted {
  const xs = thingsOf(m, kind);
  if (xs.length === 0) return { ok: false, said: S.none.replace("{D}", dont).replace("{x}", plural), found: S.foundNone.replace("{x}", plural) };
  if (xs.length > order.length) return { ok: false, said: S.tooMany.replace("{D}", dont).replace("{x}", plural).replace("{n}", order[order.length - 1]!), found: S.foundTooMany.replace("{x}", plural) };
  const n = order[xs.length - 1]!, names = list(xs.map((x) => asWritten(m, x)));
  return { ok: true, said: S.answer.replace("{N}", cap(n)).replace("{l}", names), found: S.found.replace("{n}", n).replace("{x}", plural).replace("{l}", names) };
}

/** The plural taught for a kind ("People means more than one person." -> people), if any. */
export const pluralOf = (m: Model, kind: string) => linksOfRel(m, R.plural).find((l) => l.rel === R.plural && l.to === kind && l.not !== true)?.from;

/** A counting question's answer, or the one question it asks back. null: the question part does not ask for a kind in order. */
export type CountAnswer = { readonly found: string; readonly said: string; readonly asks: boolean; readonly ok: boolean };
export function countQuestion(m: Model, asksFor: string, thing: { ref: ThingRef; rest: readonly string[] }, rest: readonly string[], dont: string): CountAnswer | null {
  const order = inOrder(m, asksFor);
  if (order === null) return null;
  const ask = (found: string, said: string): CountAnswer => ({ found, said, asks: true, ok: false });
  // one plural and nothing after it ("How many people are there?" is not read yet)
  if (thing.rest.length > 0 || !("name" in thing.ref)) return ask(S.notOne, Q.notOneThing.replace("{x}", rest.join(" ")));
  const name = thing.ref.name, low = name.toLowerCase(), kind = singular(m, low);
  if (!m.kinds.has(kind)) return ask(S.newWord.replace("{x}", name), newWordQuestion(m, name) ?? Q.whichThing);
  // one of a kind ("How many person?"): asks back with the taught plural, never counts it as more
  if (kind === low) { const p = pluralOf(m, kind); return ask(S.notPlural.replace("{x}", name), p === undefined ? Q.whichThing : S.meanPlural.replace("{p}", p)); }
  return { ...countOf(m, order, kind, low, dont), asks: false };
}
