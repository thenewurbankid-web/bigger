/**
 * The doubt list: a chat line Bigger can't read for good is kept as far as its shape reads, and each part it doesn't know
 * becomes a doubt, a whole phrase first ("What is a hip hop group?"). A doubt can hold doubts of its own (found in its answer),
 * at any depth, and an answered doubt hands its answer up. Nothing here stores a link; nothing here names a word: the opening
 * word ("is"), the one word ("a") and what has a meaning all come from taught links.
 */
import { knowsMeaning, meansOne, meaningNotKnown, opens, words, type Model } from "./model";
import { step } from "./steps";
import { DOUBT_FN, DOUBT_SAY as D, PLACES } from "./words";

/** One item on the list: what is asked, the phrase it is about, how to look it up (whole, then by parts), what it found. */
export interface Doubt {
  readonly ask: string;
  readonly about: string;
  readonly lookups: readonly string[];
  readonly under: readonly Doubt[];
  /** the answer line heard, waiting on its own doubts */
  readonly heard: string | null;
  readonly answer: string | null;
}
/** What a line gave: the line as kept (null when no shape read it) and its doubts, in the order the line says them. */
export interface DoubtReading { readonly kept: string | null; readonly doubts: readonly Doubt[] }

const NONE: DoubtReading = { kept: null, doubts: [] };
const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const isCap = (w: string) => w.charAt(0) !== w.charAt(0).toLowerCase();
/** A phrase is known when it is a kind with a meaning, or every one of its words has one. */
const known = (m: Model, p: string) => (m.kinds.has(p) && !meaningNotKnown(m, p)) || (!m.kinds.has(p) && p.split(" ").every((w) => knowsMeaning(m, w)));
/** Look a phrase up whole, then by its endings ("hip hop group", "hop group", "group"); with a name, the name and the phrase. */
const lookupsOf = (p: string, name: string | null) => [...p.split(" ").map((_, i, ws) => ws.slice(i).join(" ")), ...(name === null ? [] : [[name, p].join(" ")])];
const doubt = (m: Model, said: string, about: string, name: string | null): Doubt[] => {
  if (known(m, about.toLowerCase())) return [];
  const ask = fill(D.whatIs, { x: said });
  step(fill(D.doubt, { x: said, q: ask }), DOUBT_FN.read);
  return [{ ask, about, lookups: lookupsOf(about, name), under: [], heard: null, answer: null }];
};
/** The words a one word ("a") opens: "a hip hop group" as said, and "hip hop group" as the phrase. */
const withOne = (m: Model, ws: readonly string[]) => (ws.length > 1 && meansOne(m, ws[0]!.toLowerCase()) ? { said: ws.join(" "), about: ws.slice(1).join(" ") } : { said: ws.join(" "), about: ws.join(" ") });
/** A name: the line's first words while they start with a capital, one of them past the first word (find.ts reads a name the same way). */
const nameAt = (ws: readonly string[], from: number) => { let n = from; while (n < ws.length && isCap(ws[n]!)) n++; return n - from >= 2 || (from > 0 && n > from) ? n : from; };

/** Read a line by its shape. "S is a P.": the line says what S is, so S is one thing and P one phrase. "N V a O." with N a name:
 * N did something with a O. A question "Q N V O?" asks about N, O and V. Any other line gives nothing. */
export function doubtsOfLine(m: Model, line: string): DoubtReading {
  const ws = words(line), asked = line.trim().endsWith("?");
  const at = ws.findIndex((w, i) => i > 0 && opens(m, w.toLowerCase()) === PLACES.kind);
  if (!asked && at > 0 && at < ws.length - 2 && meansOne(m, ws[at + 1]!.toLowerCase())) {
    const s = ws.slice(0, at).join(" "), p = withOne(m, ws.slice(at + 1));
    // only a subject whose words before the last have no meaning yet: a line of known words was read, or refused, by the
    // readers, and that stands ("A cup red is a thing.": cup is a kind, so "cup red" is not one thing)
    const subj = withOne(m, ws.slice(0, at)).about.split(" ").map((w) => w.toLowerCase());
    if (ws.slice(at + 2).some((w) => opens(m, w.toLowerCase()) !== undefined) || subj.length < 2 || subj.slice(0, -1).some((w) => knowsMeaning(m, w))) return NONE;
    step(fill(D.shape, { s }), DOUBT_FN.read);
    return { kept: ws.join(" "), doubts: doubt(m, p.said, p.about, null) };
  }
  // a question's first word asks; it counts only once taught ("Does is used like do."), never skipped unread
  if (asked && !knowsMeaning(m, ws[0]?.toLowerCase() ?? "")) return NONE;
  const from = asked ? 1 : 0, n = nameAt(ws, from);
  if (n === from || n >= ws.length - 1) return NONE;
  const name = ws.slice(from, n).join(" "), act = ws[n]!, rest = withOne(m, ws.slice(n + 1));
  if ((knowsMeaning(m, act.toLowerCase()) && !asked) || meansOne(m, act.toLowerCase())) return NONE;
  step(fill(D.name, { s: name }), DOUBT_FN.read);
  if (asked) return { kept: null, doubts: [...doubt(m, name, name, null), ...doubt(m, rest.said, rest.about, name), ...doubt(m, act, act.toLowerCase(), null)] };
  if (!meansOne(m, ws[n + 1]!.toLowerCase())) return NONE;
  return { kept: fill(D.didWith, { s: name, o: rest.said }), doubts: [...doubt(m, act, act.toLowerCase(), null), ...doubt(m, rest.said, rest.about, name)] };
}

/** The doubts still open, depth first: a doubt's own doubts come before it, since its answer waits on them. */
export const openDoubts = (ds: readonly Doubt[]): Doubt[] => ds.flatMap((d) => (d.answer !== null ? [] : [...openDoubts(d.under), ...(d.under.every((u) => u.answer !== null) ? [d] : [])]));

/** An answer to the doubt asked as `ask`, anywhere in the tree: the answer's own doubts go under it, and once they are all
 * answered the doubt takes its answer with theirs, so it hands up to the doubt above. The rest of the tree is unchanged. */
export function answerDoubt(m: Model, ds: readonly Doubt[], ask: string, answer: string): Doubt[] {
  return ds.map((d) => {
    if (d.answer !== null) return d;
    const heard = d.ask === ask && d.heard === null ? cap(answer.trim()) : d.heard;
    const under = d.heard === null && heard !== null ? doubtsOfLine(m, answer).doubts : answerDoubt(m, d.under, ask, answer);
    const done = heard !== null && under.every((u) => u.answer !== null);
    return { ...d, heard, under, answer: done ? [heard, ...under.map((u) => u.answer)].join(" ") : null };
  });
}
