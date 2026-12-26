/**
 * Ported from the old engine (snapshots/plain-v14-verbs-frozen/src/find.ts). Three more
 * taught place rules (a helping word is one too; after "and" before a naming part; an ending counts only with a word left).
 * Find the words of a kind in a line by where they sit: the verb rules, applied to any kind that has place rules.
 * Each rule is a taught line (PlaceRules); the words it names ("to", "the", "s") come from those lines, never from here.
 * A word is sure only when it was learned as one of the kind. Any other is a guess from its place and its ending,
 * with the reason; when two words could be it and nothing tells them apart, it says it is not sure.
 * Nothing is stored: finding a verb is for reading the line only.
 */
import type { PlaceRules } from "./places";
import { REL, USAGE_WORDS, WORD } from "../plain/words";
import { FIND_SAY } from "./words";

/** What the finder needs from the rest of Bigger. */
export interface FindContext {
  readonly helping: ReadonlySet<string>; // taught helping words: "is", "does", "can"
  readonly leaveOut: ReadonlySet<string>; // taught words that can be left out or that only say what is wanted: "please", "hey"
  readonly questionWords: ReadonlySet<string>;
  readonly placeWords: readonly string[]; // "in", "on": "turn on the light" names nobody before "the"
  readonly be: readonly string[]; // the forms of "is": a helping word that says what the naming part is
  readonly standsAlone: ReadonlySet<string>; // words that are a naming part on their own: "he", "she", "i", "you"
  /** learned as one of the kind ("Learn the verb bark."), the word or the word less a taught ending */
  readonly learned: (word: string, kind: string) => string | null;
  /** known as a thing (a name, a kind): never this kind unless learned */
  readonly isThingWord: (word: string) => boolean;
  /** learned as a word (for "an ending counts only when a word is left before it") */
  readonly isWord?: (word: string) => boolean;
}

export interface Found { readonly word: string; readonly at: number; readonly sure: boolean; readonly why: readonly string[] }
export interface FoundInLine { readonly found: readonly Found[]; readonly tie: readonly Found[] | null; readonly notOnes: readonly { readonly word: string; readonly after: string }[]; readonly said: readonly string[] }

const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");
const an = (w: string) => (/^[aeiou]/i.test(w) ? WORD.an : WORD.a);

export function findInLine(line: string, kind: string, rules: PlaceRules, ctx: FindContext): FoundInLine {
  const all = line.trim().replace(/[.!?]+$/, "").split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, "")).filter((w) => w !== "");
  let lead = 0;
  while (lead < all.length - 1 && ctx.leaveOut.has(all[lead]!.toLowerCase())) lead++; // "please close the door": "please" only says it is wanted
  const raw = all.slice(lead);
  const w = raw.map((x) => x.toLowerCase());
  const asked = /\?\s*$/.test(line);
  const n = w.length;
  const starts = new Set(rules.notAfter);
  const ending = (x: string) => rules.endings.find((e) => x.endsWith(e) && x.length > e.length + 1 && (!rules.endingNeedsWord || ctx.isWord?.(x.slice(0, -e.length)) === true)) ?? null;
  // a name: a capital past the first word, or a word known as a thing
  const named = (i: number) => (i > 0 && /^\p{Lu}/u.test(raw[i]!)) || ctx.isThingWord(w[i]!);
  const notOne = new Map<number, string>(); // right after "the": not the kind
  for (let i = 1; i < n; i++) if (starts.has(w[i - 1]!)) notOne.set(i, w[i - 1]!);
  const can = (i: number) => i >= 0 && i < n && !notOne.has(i) && !starts.has(w[i]!) && !ctx.standsAlone.has(w[i]!) && !ctx.questionWords.has(w[i]!) && !rules.afterWords.includes(w[i]!) && !(named(i) && ctx.learned(w[i]!, kind) === null);
  const why = new Map<number, string[]>();
  const add = (i: number, reason: string) => { if (!can(i) && !ctx.helping.has(w[i] ?? "")) return; why.set(i, [...(why.get(i) ?? []), reason]); };
  let tie: number[] | null = null;
  /** where a naming part starting at i ends: "he" one word; "the" and one or two more; a name; else one word */
  const namingEnds = (i: number): number[] => {
    if (i >= n) return [];
    if (ctx.standsAlone.has(w[i]!)) return [i + 1];
    if (starts.has(w[i]!)) return [i + 2, i + 3].filter((e) => e <= n);
    if (i + 2 < n && w[i + 1] === REL.and) return [i + 3];
    return [i + 1];
  };
  /** the word after the naming part: with "is" and an "-ing" word after it, the "-ing" word; with "can", the word after */
  const afterPart = (start: number, reason: (np: string) => string) => {
    const ends = namingEnds(start);
    if (ends.length === 0) return;
    const pick = (end: number): number | null => {
      if (end >= n) return null;
      if (ctx.helping.has(w[end]!)) {
        const next = end + 1;
        const isBe = ctx.be.includes(w[end]!);
        if (next < n && can(next) && (!isBe || ending(w[next]!) !== null)) return next;
        return end; // "is" says what the naming part is
      }
      return can(end) ? end : null;
    };
    const say = (end: number) => raw.slice(start, end).join(" ");
    const first = pick(ends[0]!);
    const second = ends[1] !== undefined ? pick(ends[1]) : null;
    // the first reading ("the dog" runs fast) wins unless only the second has an ending
    const firstEnds = first !== null && ending(w[first]!) !== null, secondEnds = second !== null && ending(w[second]!) !== null;
    // "the big dog barks" and "the dogs chase cats" have the same shape: the rules can't tell them apart, so it is not sure
    if (second !== null && first !== null && second !== first && secondEnds && !firstEnds) { add(first, reason(say(ends[0]!))); add(second, reason(say(ends[1]!))); tie = [first, second]; return; }
    if (second !== null && first === null) { add(second, reason(say(ends[1]!))); return; }
    if (first !== null) {
      add(first, reason(say(ends[0]!)));
      if (second !== null && second !== first && secondEnds && firstEnds) tie = [first, second];
    }
  };
  let at = 0;
  if (n > 0 && ctx.questionWords.has(w[0]!)) at = 1;
  if (rules.inQuestion && at < n && ctx.helping.has(w[at]!) && (asked || at === 1 || n > 2)) {
    // "does Mia like cake", "is the dog happy": the naming part comes after the helping word
    const start = at + 1;
    const ends = namingEnds(start);
    const end = ends[0] ?? n;
    if (end < n && can(end) && (!ctx.be.includes(w[at]!) || ending(w[end]!) !== null)) add(end, fill(FIND_SAY.inQuestion, { n: raw.slice(start, end).join(" ") }));
    else if (end <= n) why.set(at, [fill(FIND_SAY.helpingIs, { x: w[at]! })]);
  } else if (rules.first && n > 1 && !ctx.standsAlone.has(w[0]!) && !starts.has(w[0]!) && !ctx.isThingWord(w[0]!) && !ctx.helping.has(w[0]!) && at === 0
    && (starts.has(w[1]!) || ctx.standsAlone.has(w[1]!) || /^\p{Lu}/u.test(raw[1]!) || /^\p{N}/u.test(raw[1]!) || (ctx.placeWords.includes(w[1]!) && n > 2 && starts.has(w[2]!)))) {
    add(0, FIND_SAY.first); // "cancel the order": nobody is named
  } else if (rules.afterNaming) {
    afterPart(at, (np) => fill(FIND_SAY.afterNaming, { n: np }));
  }
  // "to": the word after it can be one
  for (let i = 1; i < n; i++) if (rules.afterWords.includes(w[i - 1]!) && can(i)) add(i, fill(FIND_SAY.afterWord, { w: w[i - 1]! }));
  // "empty the bin and sweep the floor": after "and", a word before a naming part, once the line has one already
  for (let i = 2; i + 1 < n; i++) {
    const next = w[i + 1]!;
    if (rules.andWords.includes(w[i - 1]!) && [...why.keys()].some((k) => k < i - 1) && (starts.has(next) || ctx.standsAlone.has(next) || ctx.placeWords.includes(next))) add(i, fill(FIND_SAY.afterAnd, { w: w[i - 1]! }));
  }
  // a helping word is one too, unless it is right after "the"
  if (rules.helpingToo) for (let i = 0; i < n; i++) if (ctx.helping.has(w[i]!) && !notOne.has(i) && !why.has(i)) why.set(i, [fill(FIND_SAY.helping, { x: w[i]! })]);
  // a learned one anywhere it can be is sure
  for (let i = 0; i < n; i++) if (ctx.learned(w[i]!, kind) !== null && !notOne.has(i)) why.set(i, why.get(i) ?? []);
  const found: Found[] = [...why.entries()].sort((a, b) => a[0] - b[0]).map(([i, reasons]) => {
    const e = ending(w[i]!);
    return { word: raw[i]!, at: i, sure: ctx.learned(w[i]!, kind) !== null, why: [...reasons, ...(e !== null && !ctx.helping.has(w[i]!) ? [fill(FIND_SAY.ending, { e })] : [])] };
  });
  // a learned one settles a tie
  const tieFound = tie === null || found.some((f) => tie!.includes(f.at) && f.sure) ? null : found.filter((f) => tie!.includes(f.at));
  const notOnes = [...notOne.entries()].filter(([i]) => !found.some((f) => f.at === i)).map(([i, after]) => ({ word: raw[i]!, after }));
  // what is said
  const said: string[] = [];
  const v = { a: an(kind), k: kind };
  if (tieFound !== null && tieFound.length > 1) said.push(fill(FIND_SAY.tie, { ...v, xs: tieFound.map((f) => f.word).join(` ${USAGE_WORDS.or} `), why: tieFound.map((f) => `${f.word}: ${f.why.join(` ${REL.and} `)}`).join("; ") }));
  const settled = tie !== null && tieFound === null;
  const sayLearned = (word: string) => { const stem = ctx.learned(word.toLowerCase(), kind) ?? word; return fill(stem === word.toLowerCase() ? FIND_SAY.sure : FIND_SAY.sureStem, { ...v, X: word.charAt(0).toUpperCase() + word.slice(1), s: stem }); };
  for (const f of found) {
    if (tieFound !== null && tieFound.length > 1 && tieFound.includes(f) && !f.sure) continue;
    if (settled && tie!.includes(f.at) && !f.sure) continue;
    said.push(f.sure ? sayLearned(f.word) : fill(FIND_SAY.guess, { ...v, x: f.word, why: f.why.join(` ${REL.and} `) }));
  }
  if (found.length === 0 && rules.inEvery) said.push(fill(FIND_SAY.none, { ...v, line: line.trim() }));
  return { found, tie: tieFound, notOnes, said };
}
