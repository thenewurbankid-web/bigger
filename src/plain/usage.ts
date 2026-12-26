/**
 * How a few small words are used, read from taught lines (grammar units 1 to 3):
 * - unit 1: "is" goes with one thing, "are" with more than one ("Tom are a cat." gets a correction, offered, never applied);
 * - unit 2: "an" goes before a word that starts with a vowel, "a" before a consonant; "the" points to one thing that is known;
 * - unit 3: "he", "she" and "it" stand for one thing named before, "they" for more than one;
 * - unit 4: "'s" after a name means the name has the thing after it ("Anna's cat" is the cat Anna has).
 * Nothing here names one of those words: each comes from a taught line. Bigger only checks and offers; what it stores is
 * what the line says, with a pronoun read as the name it stands for, and it says back how it read the pronoun.
 */
import { REL, USAGE, USAGE_WORDS } from "./words";

/** What was taught about how words are used. */
export interface Usage {
  readonly one: ReadonlySet<string>; // "is", "was"
  readonly many: ReadonlySet<string>; // "are", "were"
  readonly before: ReadonlyMap<string, string>; // "an" -> "vowel", "a" -> "consonant"
  readonly stands: ReadonlyMap<string, { readonly many: boolean; readonly kind: string }>; // "she" -> one person, "they" -> more than one thing
  readonly points: ReadonlySet<string>; // "the": one thing that is known
  readonly owns: ReadonlyMap<string, string>; // "'s" -> "has": "Anna's cat" is the cat Anna has
  readonly shortFor: ReadonlyMap<string, string>; // "'s" -> "is" when no thing comes after it: "Tom's grey"
  readonly ownsBy: ReadonlyMap<string, string>; // "his" -> "has": "his puppy" is the puppy he has
  readonly gaps: boolean; // "What do mice eat?" is "Mice eat a thing." with the thing missing
  readonly notAsks: boolean; // "Isn't Oakham a village?" asks "Is Oakham a village?"
}
export const NO_USAGE: Usage = { one: new Set(), many: new Set(), before: new Map(), stands: new Map(), points: new Set(), owns: new Map(), shortFor: new Map(), ownsBy: new Map(), notAsks: false, gaps: false };

export type UsageLine =
  | { readonly k: "goesWith"; readonly words: readonly string[]; readonly many: boolean }
  | { readonly k: "goesBefore"; readonly words: readonly string[]; readonly kind: string }
  | { readonly k: "points"; readonly words: readonly string[] }
  | { readonly k: "owns"; readonly words: readonly string[]; readonly rel: string }
  | { readonly k: "notAsks" }
  | { readonly k: "gaps" }
  | { readonly k: "ownsBy"; readonly words: readonly string[]; readonly rel: string }
  | { readonly k: "shortFor"; readonly words: readonly string[]; readonly as: string }
  | { readonly k: "standsFor"; readonly words: readonly string[]; readonly many: boolean; readonly kind: string };

const low = (s: string) => s.toLowerCase().replace(/[.!]$/, "").trim();
const MANY = USAGE_WORDS.many;

/** The quoted words at the start of a line and what follows them. */
function quoted(t: string): { words: string[]; rest: string } | null {
  const words: string[] = [];
  let at = 0;
  for (;;) {
    const m = /^\s*(?:,|and)?\s*"([^"]+)"/.exec(t.slice(at));
    if (m === null) break;
    words.push(m[1]!.toLowerCase()); at += m[0].length;
  }
  return words.length === 0 ? null : { words, rest: t.slice(at).trim() };
}

/** A shape as a pattern: "..." is the quoted words, {K} a one-word kind, "one|more than one" a choice. */
const patternOf = (shape: string) => new RegExp("^" + shape.replace(/"\.\.\."\s*/, "").replace(`${USAGE_WORDS.one}|${USAGE_WORDS.many}`, "\0").replace(/(\p{L}+)\|(\p{L}+)/gu, "(?:$1|$2)").replace("\0", `(${USAGE_WORDS.one}|${USAGE_WORDS.many})`).replace(/\{K\}/g, `(\\p{L}+(?: ${USAGE_WORDS.or} \\p{L}+)*)`).replace(/\{N\}/g, "(\\p{L}+)") + "$", "u");

export function readUsageLine(text: string): UsageLine | null {
  if (low(text) === USAGE.notAsks.shape) return { k: "notAsks" };
  if (low(text) === USAGE.gaps.shape) return { k: "gaps" };
  const q = quoted(low(text));
  if (q === null) return null;
  const { words, rest } = q;
  const w = patternOf(USAGE.goesWith.shape).exec(rest);
  if (w !== null) return { k: "goesWith", words, many: w[1] === MANY };
  const b = patternOf(USAGE.goesBefore.shape).exec(rest);
  if (b !== null) return { k: "goesBefore", words, kind: b[1]! };
  if (patternOf(USAGE.points.shape).test(rest)) return { k: "points", words };
  const ob = patternOf(USAGE.ownsBy.shape).exec(rest);
  if (ob !== null) return { k: "ownsBy", words, rel: ob[1]! };
  const sf = patternOf(USAGE.shortFor.shape).exec(rest);
  if (sf !== null) return { k: "shortFor", words, as: sf[1]! };
  const o = patternOf(USAGE.owns.shape).exec(rest);
  if (o !== null) return { k: "owns", words, rel: o[1]! };
  const s = patternOf(USAGE.standsFor.shape).exec(rest);
  if (s !== null) return { k: "standsFor", words, many: s[1] === MANY, kind: s[2]! };
  return null;
}

export function learnUsage(u: Usage, line: UsageLine): Usage {
  switch (line.k) {
    case "goesWith": return line.many ? { ...u, many: new Set([...u.many, ...line.words]) } : { ...u, one: new Set([...u.one, ...line.words]) };
    case "goesBefore": { const before = new Map(u.before); for (const x of line.words) before.set(x, line.kind); return { ...u, before }; }
    case "ownsBy": { const ownsBy = new Map(u.ownsBy); for (const x of line.words) ownsBy.set(x, line.rel); return { ...u, ownsBy }; }
    case "notAsks": return { ...u, notAsks: true };
    case "gaps": return { ...u, gaps: true };
    case "shortFor": { const shortFor = new Map(u.shortFor); for (const x of line.words) shortFor.set(x, line.as); return { ...u, shortFor }; }
    case "owns": { const owns = new Map(u.owns); for (const x of line.words) owns.set(x, line.rel); return { ...u, owns }; }
    case "points": return { ...u, points: new Set([...u.points, ...line.words]) };
    case "standsFor": { const stands = new Map(u.stands); for (const x of line.words) stands.set(x, { many: line.many, kind: line.kind }); return { ...u, stands }; }
  }
}

/** A line offered back with the reason, never applied. */
export interface Fix { readonly line: string; readonly word: string; readonly reason: { readonly k: "one" | "many" } | { readonly k: "before"; readonly kind: string } }

/** What the checks need from the rest of Bigger. */
export interface UsageContext {
  /** true: the words name more than one thing ("Tom and Mia", "cats"); false: one ("Tom", "the cat"); null: it can't tell */
  readonly many: (naming: readonly string[]) => boolean | null;
  /** the taught kind of a letter ("vowel", "consonant"), for the letter a word starts with */
  readonly letterIs: (letter: string, kind: string) => boolean;
}

const bare = (w: string) => w.toLowerCase().replace(/[.!?,:;]+$/, "");
const swapWord = (words: readonly string[], at: number, to: string) => words.map((x, i) => (i !== at ? x : (x[0] === x[0]!.toUpperCase() ? to.charAt(0).toUpperCase() + to.slice(1) : to) + x.slice(bare(x).length)));

/** Unit 1: the be word that goes with how many things the naming part names. */
export function beFix(text: string, u: Usage, ctx: UsageContext): Fix | null {
  if (u.one.size === 0 || u.many.size === 0) return null;
  const words = text.trim().split(/\s+/);
  const asked = u.one.has(bare(words[0]!)) || u.many.has(bare(words[0]!)); // "Are Tom and Mia cats?": the naming part follows the be word
  const at = asked ? 0 : words.findIndex((x) => u.one.has(bare(x)) || u.many.has(bare(x)));
  if (at < 0 || (!asked && at === 0)) return null;
  const be = bare(words[at]!);
  // in a question the naming part ends where the kind or the value starts: the words up to the last "and" name, and one more
  const naming = asked ? namingAfter(words.slice(1).map(bare)) : words.slice(0, at).map(bare);
  if (naming.length === 0) return null;
  const many = ctx.many(naming);
  if (many === null || many === u.many.has(be)) return null;
  const pool = [...(many ? u.many : u.one)];
  const same = pool.find((x) => pairOf(u, x) === pairOf(u, be)) ?? pool[0]!;
  return { line: swapWord(words, at, same).join(" "), word: be, reason: { k: u.many.has(be) ? "many" : "one" } };
}
/** "is" and "are" are a pair, "was" and "were" another: the place each was taught in its line. */
const pairOf = (u: Usage, w: string) => (u.one.has(w) ? [...u.one].indexOf(w) : [...u.many].indexOf(w));
/** "Tom and Mia cats" -> Tom and Mia; "Tom a cat" -> Tom. */
function namingAfter(words: readonly string[]): string[] {
  const and = words.lastIndexOf(REL.and);
  return and >= 0 && and + 1 < words.length ? words.slice(0, and + 2) : words.slice(0, 1);
}

/** Unit 2: "a" or "an", by the kind of letter the next word starts with. */
export function articleFix(text: string, u: Usage, ctx: UsageContext): Fix | null {
  if (u.before.size < 2) return null;
  const words = text.trim().split(/\s+/);
  for (let i = 0; i + 1 < words.length; i++) {
    const w = bare(words[i]!), need = u.before.get(w);
    if (need === undefined) continue;
    const first = bare(words[i + 1]!).charAt(0);
    if (first === "" || ctx.letterIs(first, need)) continue;
    const other = [...u.before].find(([x, kind]) => x !== w && ctx.letterIs(first, kind));
    if (other === undefined) continue;
    return { line: swapWord(words, i, other[0]).join(" "), word: w, reason: { k: "before", kind: need } };
  }
  return null;
}

/** One thing named earlier: its name, whether it is more than one, and its kinds. */
export interface Named { readonly name: string; readonly many: boolean; readonly fits: (kind: string) => boolean; readonly at: number } // at: which message named it

/**
 * Unit 3: each pronoun read as the one named before it that fits. The ones that could fit come from the latest message that names any:
 * a person whose kind says the pronoun fits ("Pia is a girl." for "she"), or a person whose kind says nothing either way ("Nadia is a baker.").
 * Two pronouns in one line stand for two different ones ("She helped him."), so one that only one of them can be is taken from the other.
 * One left: it is read; more than one: it asks which; none: the word stays.
 */
export function pronounsRead(text: string, u: Usage, named: readonly Named[], person: string, anyPerson = ""): { line: string; read: { word: string; as: string }[]; unsure: { word: string; options: string[] } | null } | null {
  if (u.stands.size === 0) return null;
  const words = text.trim().split(/\s+/);
  const or = ` ${USAGE_WORDS.or} `, personKinds = person.split(or), forPerson = person !== "";
  const slots: { i: number; options: string[] }[] = [];
  words.forEach((x, i) => {
    const w = bare(x), s = u.stands.get(w);
    if (s === undefined) return;
    // "The width of a word is the number of its letters.": a thing said with "a" before it in the same line is the nearer one, and it is any one, so the word stays
    if (words.slice(0, i).some((y) => u.before.has(bare(y)))) return;
    const kinds = s.kind.split(or), aboutPerson = forPerson && kinds.every((k) => personKinds.includes(k));
    const others = personKinds.filter((k) => !kinds.includes(k)).join(or);
    const isPerson = (n: Named) => (forPerson && n.fits(person)) || (anyPerson !== "" && n.fits(anyPerson));
    // "it" is for a thing that is not a person; "she" for a girl or a woman, or a person not known to be a boy or a man
    const full = (n: Named) => n.many === s.many && n.fits(s.kind) && !(!aboutPerson && !s.many && isPerson(n));
    const maybe = (n: Named) => aboutPerson && !s.many && !n.many && anyPerson !== "" && n.fits(anyPerson) && !n.fits(s.kind) && !(others !== "" && n.fits(others));
    const latest = [...named].reverse().find((n) => full(n) || maybe(n));
    if (latest === undefined) return;
    const here = named.filter((n) => n.at === latest.at && (full(n) || maybe(n)));
    const options = [...new Set(here.map((n) => n.name))];
    if (!here.some(full)) { const sure = [...named].reverse().find(full); if (sure !== undefined && !options.includes(sure.name)) options.push(sure.name); }
    slots.push({ i, options });
  });
  if (slots.length === 0) return null;
  // two pronouns are two different ones: one that only one of them can be is not the other
  for (let changed = true; changed;) {
    changed = false;
    for (const a of slots) if (a.options.length === 1) {
      // "They thank her." after "Hugo and Lena like Ada.": her is not one of them either
      const taken = new Set([a.options[0]!, ...a.options[0]!.split(` ${USAGE_WORDS.and} `)]);
      for (const b of slots) if (b !== a && b.options.length > 1 && b.options.some((o) => taken.has(o))) { b.options = b.options.filter((o) => !taken.has(o)); changed = true; }
    }
  }
  // "They want them." after "Pia and Omar see the pies.": two words, the same two that could fit; the naming part stays the naming part of the line before
  if (slots.length === 2 && slots[0]!.i === 0 && slots[0]!.options.length === 2 && slots[1]!.options.length === 2 && slots[0]!.options.every((o) => slots[1]!.options.includes(o))) {
    const order = (o: string) => named.findIndex((n) => n.name === o && n.at === Math.max(...named.filter((m) => slots[0]!.options.includes(m.name)).map((m) => m.at)));
    const [first, second] = [...slots[0]!.options].sort((a, b) => order(a) - order(b));
    slots[0]!.options = [first!]; slots[1]!.options = [second!];
  }
  const read: { word: string; as: string }[] = [];
  let unsure: { word: string; options: string[] } | null = null;
  const out = [...words];
  for (const { i, options } of slots) {
    const x = words[i]!, word = x.replace(/[.!?,:;]+$/, "");
    if (options.length > 1) { if (unsure === null) unsure = { word, options }; continue; }
    if (options.length === 0) continue;
    read.push({ word, as: options[0]! });
    out[i] = (i === 0 ? options[0]!.charAt(0).toUpperCase() + options[0]!.slice(1) : options[0]!) + x.slice(bare(x).length);
  }
  return read.length === 0 && unsure === null ? null : { line: out.join(" "), read, unsure };
}
