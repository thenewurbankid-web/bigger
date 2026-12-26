/**
 * Rules of a kind, and one general check of a thing against them.
 * The rules are taught lines (KIND_RULE in words.ts); nothing here names a kind, a part or a value.
 * The thing checked never has to be known first: only the rules and the parts they name are used.
 */
import { KIND_RULE, KIND_SAY, REL, WORD } from "./words";
import { applyEach, relatedConcepts } from "./concepts";

/** One taught rule of a kind, kept with the line that taught it. */
export type KindRule =
  | { readonly k: "madeOf"; readonly kind: string; readonly part: string; readonly line: string } // part as said: "letters"
  | { readonly k: "splitInto"; readonly kind: string; readonly part: string; readonly line: string }
  | { readonly k: "hasProp"; readonly kind: string; readonly rel: string; readonly line: string }
  | { readonly k: "atLeast"; readonly kind: string; readonly valueKind: string; readonly line: string } // over the parts the kind splits into
  | { readonly k: "together"; readonly kind: string; readonly rel: string; readonly line: string }; // values of the parts, two by two

/** What was taught about kinds and their rules. */
export interface KindFacts {
  readonly rules: ReadonlyMap<string, readonly KindRule[]>; // "word" -> its rules, in teaching order
  readonly members: ReadonlyMap<string, ReadonlySet<string>>; // "vowel sound" -> "/a/", "/e/"
  readonly canBe: ReadonlyMap<string, readonly { readonly rel: string; readonly valueKind: string; readonly line: string }[]>; // "y" -> the sound can be a vowel sound
  readonly asks: ReadonlyMap<string, string>; // "word" -> the lesson "Is a thing a word?" asks for
}
export const NO_KIND_FACTS: KindFacts = { rules: new Map(), members: new Map(), canBe: new Map(), asks: new Map() };

/** A taught line about a kind's rules. */
export type KindLine =
  | { readonly k: "rule"; readonly rule: KindRule }
  | { readonly k: "members"; readonly valueKind: string; readonly values: readonly string[] }
  | { readonly k: "canBe"; readonly rel: string; readonly of: string; readonly valueKind: string; readonly line: string }
  | { readonly k: "asks"; readonly kind: string; readonly lesson: string };

const low = (s: string) => s.trim().replace(/[.!]$/, "").trim();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A shape as a pattern: each {X} is a few words; the quoted "..." is a list of quoted words. */
const patternOf = (shape: string) => new RegExp(`^${escape(shape).replace(/"\\\.\\\.\\\."/g, `((?:"[^"]+"(?:,\\s*|\\s+${REL.and}\\s+)?)+)`).replace(/\\\{[A-Z]\\\}/g, "([\\p{L}]+(?: [\\p{L}]+)?)")}$`, "iu");
const one = (a: string) => a.replace(new RegExp(`^(${WORD.a}|${WORD.an}) `, "i"), "");

export function readKindLine(text: string, plurals: ReadonlyMap<string, string>, isProperty: (w: string) => boolean): KindLine | null {
  const t = low(text);
  const line = text.trim();
  const has = patternOf(KIND_RULE.hasProp.shape).exec(t);
  if (has !== null && isProperty(has[2]!.toLowerCase())) return { k: "rule", rule: { k: "hasProp", kind: has[1]!.toLowerCase(), rel: has[2]!.toLowerCase(), line } };
  let m = patternOf(KIND_RULE.asks.shape).exec(t);
  if (m !== null) return { k: "asks", kind: m[1]!.toLowerCase(), lesson: m[2]!.toLowerCase() };
  m = patternOf(KIND_RULE.together.shape).exec(t);
  if (m !== null) { const r = m[2]!.toLowerCase(); return { k: "rule", rule: { k: "together", kind: m[1]!.toLowerCase(), rel: plurals.get(r) ?? r.replace(/s$/, ""), line } }; }
  m = patternOf(KIND_RULE.atLeast.shape).exec(t);
  if (m !== null) return { k: "rule", rule: { k: "atLeast", kind: m[1]!.toLowerCase(), valueKind: m[2]!.toLowerCase(), line } };
  m = patternOf(KIND_RULE.splitInto.shape).exec(t);
  if (m !== null) return { k: "rule", rule: { k: "splitInto", kind: m[1]!.toLowerCase(), part: m[2]!.toLowerCase(), line } };
  m = patternOf(KIND_RULE.canBe.shape).exec(t);
  if (m !== null) return { k: "canBe", rel: m[1]!.toLowerCase(), of: m[2]!.toLowerCase(), valueKind: m[3]!.toLowerCase(), line };
  m = patternOf(KIND_RULE.members.shape).exec(t);
  if (m !== null) {
    const values = [...m[1]!.matchAll(/"([^"]+)"/g)].map((x) => x[1]!);
    const plural = m[2]!.toLowerCase();
    const last = plural.split(" ").slice(-1)[0]!;
    const valueKind = plurals.has(plural) ? plurals.get(plural)! : plurals.has(last) ? plural.replace(new RegExp(`${escape(last)}$`), plurals.get(last)!) : plural.replace(/s$/, "");
    return { k: "members", valueKind, values };
  }
  m = patternOf(KIND_RULE.madeOf.shape).exec(t);
  if (m !== null && !m[2]!.includes(" ")) return { k: "rule", rule: { k: "madeOf", kind: m[1]!.toLowerCase(), part: m[2]!.toLowerCase(), line } };
  return null;
}

export function learnKindLine(f: KindFacts, line: KindLine): KindFacts {
  switch (line.k) {
    case "rule": {
      const had = (f.rules.get(line.rule.kind) ?? []).filter((r) => r.line !== line.rule.line);
      return { ...f, rules: new Map(f.rules).set(line.rule.kind, [...had, line.rule]) };
    }
    case "members": return { ...f, members: new Map(f.members).set(line.valueKind, new Set([...(f.members.get(line.valueKind) ?? []), ...line.values])) };
    case "asks": return { ...f, asks: new Map(f.asks).set(line.kind, line.lesson) };
    case "canBe": return { ...f, canBe: new Map(f.canBe).set(line.of, [...(f.canBe.get(line.of) ?? []), { rel: line.rel, valueKind: line.valueKind, line: line.line }]) };
  }
}

/** A taught line taken back out (for checks: no lesson forgets). */
export function forgetKindLine(f: KindFacts, line: string): KindFacts {
  const rules = new Map([...f.rules].map(([k, rs]) => [k, rs.filter((r) => r.line !== line)] as const));
  const canBe = new Map([...f.canBe].map(([k, cs]) => [k, cs.filter((c) => c.line !== line)] as const));
  return { ...f, rules, canBe };
}

/** What the check needs from the rest of Bigger: the parts a kind is made of, and the values parts have. */
export interface CheckContext {
  readonly plurals: ReadonlyMap<string, string>;
  /** is this one character one of that kind ("7" a letter?) */
  readonly isA: (character: string, kind: string) => boolean;
  /** may this one character be in a thing of the kind, beside its parts ("An apostrophe can be in a word.")? */
  readonly canBeIn?: (character: string, kind: string) => boolean;
  /** the things of a kind that were learned, as written ("sh", "a") */
  readonly groupOf: (kind: string) => readonly string[];
  /** every value a part has: [property, value] ("sound", "/sh/") */
  readonly valuesOf: (part: string) => readonly (readonly [string, string])[];
  /** was it learned as one of the kind ("Learn the word ball.")? Only this makes Bigger sure. */
  readonly isLearned: (thing: string, kind: string) => boolean;
  /** learned ones of the kind it is like, by the patterns Bigger formed ("ship" is like "shop") */
  readonly alikeOf: (thing: string, kind: string) => readonly string[];
  /** how often two values came next to each other in learned things of a kind: at the start, in the middle, at the end */
  readonly together?: (kind: string, a: string, b: string, where: Where) => number;
  /** what came after a value, most often first */
  readonly after?: (kind: string, a: string, where: Where) => readonly string[];
}
export type Where = "first" | "inside" | "last"; // the first two, two inside, the last two

/** Evidence from the sentence a thing came in (its place, the words around it). Not built yet: it comes with verbs. */
export interface ContextEvidence { readonly fits: boolean | null; readonly why: string }

export interface RuleResult { readonly line: string; readonly held: boolean | null; readonly why: string }
/** Learned: sure. Anything else is a guess with its reasons, or not sure when the evidence disagrees or is too little. */
export interface Checked { readonly verdict: "learned" | "guess yes" | "guess no" | "not sure"; readonly why: string; readonly used: readonly string[]; readonly rules: readonly RuleResult[] }

const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");
const an = (w: string) => (/^[aeiou]/i.test(w) ? WORD.an : WORD.a);
const listOf = (xs: readonly string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${REL.and} ${xs[xs.length - 1]}`);

/** Test one thing against every taught rule of a kind. */
export function checkAgainst(thing: string, kind: string, facts: KindFacts, ctx: CheckContext, context: ContextEvidence | null = null): Checked | null {
  const rules = facts.rules.get(kind);
  if (rules === undefined || rules.length === 0) return null;
  if (ctx.isLearned(thing, kind)) return { verdict: "learned", why: "", used: [], rules: [] };
  // the same two calls the learn lesson uses: the concepts related to the kind, each applied in order
  const related = relatedConcepts(kind, facts, ctx.plurals);
  const found = applyEach(related.concepts, thing, ctx, facts);
  const results: RuleResult[] = found.filter((f) => f.on === "thing").map((f) => ({ line: f.line, held: f.outcome._tag === "Fits" ? true : f.outcome._tag === "DoesNotFit" ? false : null, why: f.outcome.why }));
  const broken = results.filter((r) => r.held === false);
  const open = results.filter((r) => r.held === null);
  // patterns: the rules, and likeness to learned ones; context: the sentence it came in (not built yet)
  const like = ctx.alikeOf(thing, kind);
  const used = [fill(KIND_SAY.byRules, { a: an(kind), k: kind }), ...(like.length > 0 ? [KIND_SAY.byLikeness] : []), ...(context !== null ? [KIND_SAY.byContext] : [])];
  const likeWhy = like.length > 0 ? fill(KIND_SAY.likeLearned, { ones: listOf(like.slice(0, 4)) }) : null;
  const rulesSay: boolean | null = broken.length > 0 ? false : open.length > 0 ? null : true;
  const votes = [rulesSay, like.length > 0 ? true : null, context?.fits ?? null].filter((x): x is boolean => x !== null);
  if (votes.length === 0) return { verdict: "not sure", why: listOf(open.map((r) => r.why)), used, rules: results };
  if (votes.some((x) => x) && votes.some((x) => !x)) return { verdict: "not sure", why: listOf([...broken.map((r) => r.why), ...(likeWhy !== null ? [likeWhy] : []), ...(context !== null ? [context.why] : [])]), used, rules: results };
  if (votes[0] === false) return { verdict: "guess no", why: listOf([...broken.map((r) => r.why), ...(context !== null && context.fits === false ? [context.why] : [])]), used, rules: results };
  return { verdict: "guess yes", why: listOf([...results.filter((r) => r.held === true).map((r) => r.why), ...(likeWhy !== null ? [likeWhy] : []), ...(context !== null && context.fits === true ? [context.why] : [])]), used, rules: results };
}

/** The answer said back, and each rule with what was found. */
export function sayChecked(thing: string, kind: string, c: Checked, asked: boolean): { answer: string; rules: string[] } {
  const v = { x: thing, X: thing.charAt(0).toUpperCase() + thing.slice(1), a: an(kind), k: kind, why: c.why, used: listOf(c.used) };
  const answer = fill(c.verdict === "learned" ? (asked ? KIND_SAY.learnedYes : KIND_SAY.learnedIs) : c.verdict === "guess yes" ? KIND_SAY.guessYes : c.verdict === "guess no" ? KIND_SAY.guessNo : KIND_SAY.notSure, v) + (c.verdict === "learned" ? "" : " " + fill(KIND_SAY.usedSay, v));
  const rules = c.rules.map((r) => fill(KIND_SAY.rule, { ln: r.line.replace(/[.]$/, ":").replace(/:$/, ""), state: r.held === true ? KIND_SAY.held : r.held === false ? KIND_SAY.broken : KIND_SAY.unchecked, why: r.why }));
  return { answer, rules };
}
