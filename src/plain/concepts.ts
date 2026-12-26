/**
 * Concepts: each taught rule of a kind, with what it NEEDS before it can run and what it PROMISES after,
 * worked out from the shape of its line (never written per concept). Two calls, as Effects:
 *   relatedConcepts(kind)    every taught concept that bears on the kind, following the parts it is split into, in an order where each has what it needs
 *   applyConcept(c, thing)   run one: Fits, DoesNotFit or CannotTell (typed results, never thrown), with the links it found
 * Nothing here names a kind, a part or a value; the words are in words.ts and the lines in lessons.ts.
 * Idea borrowed from Rattle (requires / ensures), in a small form: see construct-private line/rattle-promises.
 */
import { Effect } from "effect";
import type { CheckContext, KindFacts, KindRule } from "./kindcheck";
import { CONCEPT_SAY, KIND_SAY, REL, WORD } from "./words";

/** What must hold before a concept runs. */
export type Need =
  | { readonly _tag: "Characters" } // the thing's own characters (always there)
  | { readonly _tag: "SplitInto"; readonly part: string } // the thing cut into parts of a kind: given by a concept that promises JoinsBack
  | { readonly _tag: "ValuesOfParts"; readonly part: string; readonly rel: string } // each part's value of a property: given by a concept that promises Has on each part
  | { readonly _tag: "Values"; readonly valueKind: string }; // the taught values of a kind ("/a/", "/e/" are vowel sounds)

/** What holds after, when the thing fits. A thing that breaks one raises a doubt that names it. */
export type Promise =
  | { readonly _tag: "EachIs"; readonly part: string; readonly kind: string } // each character is one of the part kind, or one a line says can be in the kind
  | { readonly _tag: "JoinsBack"; readonly part: string; readonly kind: string } // parts of the kind that join back into exactly the thing, less what only can be in it
  | { readonly _tag: "Has"; readonly rel: string } // a value for the property
  | { readonly _tag: "AtLeastOne"; readonly valueKind: string; readonly rel: string } // at least one part has a value of the kind
  | { readonly _tag: "GoTogether"; readonly rel: string }; // each two values next to each other came together before

export interface Concept {
  readonly line: string; // the taught line it came from
  readonly kind: string; // the kind the line is about
  readonly on: "thing" | "parts"; // run on the thing, or on each part it was split into
  readonly via: string | null; // for "parts": the kind of the parts
  readonly rule: KindRule;
  readonly needs: readonly Need[];
  readonly promise: Promise;
  readonly uses: readonly string[]; // other taught lines it reads ("/a/" ... are vowel sounds)
}

export type Outcome =
  | { readonly _tag: "Fits"; readonly why: string }
  | { readonly _tag: "DoesNotFit"; readonly why: string }
  | { readonly _tag: "CannotTell"; readonly why: string };

/** One thing found: from -rel-> to ("ship" -phonic-> "sh", "sh" -sound-> "/sh/"). Kept both ways by the store. */
export interface Link { readonly from: string; readonly rel: string; readonly to: string }

export interface Finding {
  readonly line: string;
  readonly on: "thing" | "parts";
  readonly outcome: Outcome;
  readonly links: readonly Link[];
  readonly parts: readonly string[] | null; // what a JoinsBack concept split the thing into
}

export interface Related { readonly concepts: readonly Concept[]; readonly kinds: readonly string[] } // kinds: every kind it followed (for signals)

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");
const an = (w: string) => (/^[aeiou]/i.test(w) ? WORD.an : WORD.a);
export const listOf = (xs: readonly string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${REL.and} ${xs[xs.length - 1]}`);

/** Needs and promise of one rule, from its shape. */
function shapeOf(rule: KindRule, facts: KindFacts, singular: (w: string) => string): { needs: Need[]; promise: Promise; uses: string[] } {
  const partOf = (kind: string) => { const into = (facts.rules.get(kind) ?? []).find((r): r is Extract<KindRule, { k: "splitInto" }> => r.k === "splitInto"); return into === undefined ? "" : singular(into.part); };
  switch (rule.k) {
    case "together": { const part = partOf(rule.kind); return { needs: [{ _tag: "SplitInto", part }, { _tag: "ValuesOfParts", part, rel: rule.rel }], promise: { _tag: "GoTogether", rel: rule.rel }, uses: [] }; }
    case "madeOf": return { needs: [{ _tag: "Characters" }], promise: { _tag: "EachIs", part: singular(rule.part), kind: rule.kind }, uses: [] };
    case "splitInto": return { needs: [{ _tag: "Characters" }], promise: { _tag: "JoinsBack", part: singular(rule.part), kind: rule.kind }, uses: [] };
    case "hasProp": return { needs: [], promise: { _tag: "Has", rel: rule.rel }, uses: [] };
    case "atLeast": {
      const into = (facts.rules.get(rule.kind) ?? []).find((r): r is Extract<KindRule, { k: "splitInto" }> => r.k === "splitInto");
      const part = into === undefined ? "" : singular(into.part);
      const can = [...facts.canBe.values()].flat().filter((c) => c.valueKind === rule.valueKind);
      const rel = can[0]?.rel ?? (facts.rules.get(part) ?? []).find((r): r is Extract<KindRule, { k: "hasProp" }> => r.k === "hasProp")?.rel ?? "";
      return {
        needs: [{ _tag: "SplitInto", part }, { _tag: "ValuesOfParts", part, rel }, { _tag: "Values", valueKind: rule.valueKind }],
        promise: { _tag: "AtLeastOne", valueKind: rule.valueKind, rel },
        uses: can.map((c) => c.line),
      };
    }
  }
}

/** Every taught concept that bears on a kind: its own rules, and the rules of the kind it is split into (run on each part). */
export function relatedConcepts(kind: string, facts: KindFacts, plurals: ReadonlyMap<string, string>): Related {
  const singular = (w: string) => plurals.get(w) ?? w;
  const seen = new Set<string>([kind]);
  const out: Concept[] = [];
  const own = facts.rules.get(kind) ?? [];
  for (const rule of own) {
    const s = shapeOf(rule, facts, singular);
    out.push({ line: rule.line, kind, on: "thing", via: null, rule, ...s });
    if (rule.k !== "splitInto") continue;
    const part = singular(rule.part);
    if (seen.has(part)) continue; // a loop of kinds is followed once
    seen.add(part);
    for (const sub of facts.rules.get(part) ?? []) {
      if (sub.k !== "hasProp") continue; // what a part kind is made of was checked when the part was learned
      const t = shapeOf(sub, facts, singular);
      out.push({ line: sub.line, kind: part, on: "parts", via: part, rule: sub, needs: [{ _tag: "SplitInto", part }], promise: t.promise, uses: t.uses });
    }
  }
  return { concepts: order(out), kinds: [...seen] };
}

/** Each concept after the ones that give what it needs; otherwise teaching order. */
function order(cs: readonly Concept[]): Concept[] {
  const gives = (c: Concept, n: Need) =>
    (n._tag === "SplitInto" && c.promise._tag === "JoinsBack" && c.promise.part === n.part) ||
    (n._tag === "ValuesOfParts" && c.on === "parts" && c.via === n.part && c.promise._tag === "Has" && c.promise.rel === n.rel);
  const done: Concept[] = [];
  const left = [...cs];
  while (left.length > 0) {
    const at = left.findIndex((c) => c.needs.every((n) => !left.some((o) => o !== c && gives(o, n))));
    done.push(...left.splice(at < 0 ? 0 : at, 1));
  }
  return done;
}

/** Run one concept on a thing, with what the concepts before it found. */
export function applyOne(c: Concept, thing: string, ctx: CheckContext, facts: KindFacts, before: readonly Finding[]): Finding {
  const low = thing.toLowerCase();
  const r = c.rule;
  const found = (outcome: Outcome, links: Link[] = [], parts: string[] | null = null): Finding => ({ line: c.line, on: c.on, outcome, links, parts });
  const splitOf = (part: string) => before.find((f) => f.parts !== null && f.links.some((l) => l.rel === part)) ?? before.find((f) => f.parts !== null && f.parts.length === 0 && part !== "");
  if (c.on === "parts" && r.k === "hasProp") {
    const split = splitOf(c.via ?? "");
    if (split === undefined || split.outcome._tag !== "Fits" || split.parts === null) return found({ _tag: "CannotTell", why: fill(KIND_SAY.notSplit, { ps: c.via ?? "" }) });
    const links: Link[] = [], missing: string[] = [];
    for (const part of split.parts) { const v = ctx.valuesOf(part).find(([rel]) => rel === r.rel); if (v === undefined) missing.push(part); else links.push({ from: part, rel: r.rel, to: v[1] }); }
    return missing.length === 0
      ? found({ _tag: "Fits", why: listOf(links.map((l) => fill(KIND_SAY.hasIt, { x: l.from, r: l.rel, v: l.to }))) }, links)
      : found({ _tag: "DoesNotFit", why: listOf(missing.map((p) => fill(KIND_SAY.hasNot, { x: p, r: r.rel }))) }, links);
  }
  switch (r.k) {
    case "together": {
      const need = c.needs.find((n): n is Extract<Need, { _tag: "SplitInto" }> => n._tag === "SplitInto");
      const split = need === undefined ? undefined : splitOf(need.part);
      if (split === undefined || split.outcome._tag !== "Fits" || split.parts === null) return found({ _tag: "CannotTell", why: fill(KIND_SAY.notSplit, { ps: need?.part ?? "" }) });
      if (ctx.together === undefined) return found({ _tag: "CannotTell", why: fill(CONCEPT_SAY.noValues, { vks: r.rel }) });
      const vs = split.parts.map((part) => ctx.valuesOf(part).find(([x]) => x === r.rel)?.[1]);
      if (vs.some((v) => v === undefined)) return found({ _tag: "CannotTell", why: fill(KIND_SAY.hasNot, { x: split.parts[vs.findIndex((v) => v === undefined)]!, r: r.rel }) });
      const seq = vs as string[];
      const links: Link[] = [];
      const say = { first: KIND_SAY.atStart, inside: KIND_SAY.inMiddle, last: KIND_SAY.atEnd } as const;
      for (let i = 0; i + 1 < seq.length; i++) {
        const where = i === 0 ? "first" : i + 2 === seq.length ? "last" : "inside";
        const a = seq[i]!, b = seq[i + 1]!;
        if (ctx.together(r.kind, a, b, where) > 0) { links.push({ from: low, rel: CONCEPT_SAY.togetherRel, to: `${a} ${b}` }); continue; }
        const after = ctx.after?.(r.kind, a, where) ?? [];
        const known = after.length === 0 ? fill(KIND_SAY.togetherNone, { a, where: say[where].replace(/ (of|in)$/, "") }) : fill(KIND_SAY.togetherKnown, { where: say[where].replace(/ (of|in)$/, ""), after: listOf(after.slice(0, 3)), a });
        return found({ _tag: "DoesNotFit", why: fill(KIND_SAY.notTogether, { a, b, where: say[where], k: r.kind, known }) }, links);
      }
      return found({ _tag: "Fits", why: fill(KIND_SAY.togetherAll, { rs: r.rel + "s", k: r.kind }) }, links);
    }
    case "hasProp": {
      const v = ctx.valuesOf(low).find(([rel]) => rel === r.rel);
      return v !== undefined ? found({ _tag: "Fits", why: fill(KIND_SAY.hasIt, { x: thing, r: r.rel, v: v[1] }) }, [{ from: low, rel: r.rel, to: v[1] }]) : found({ _tag: "DoesNotFit", why: fill(KIND_SAY.hasNot, { x: thing, r: r.rel }) });
    }
    case "madeOf": {
      const p = c.promise._tag === "EachIs" ? c.promise.part : r.part;
      const chars = [...thing];
      const fits = (ch: string) => ctx.isA(ch, p) || (ctx.canBeIn?.(ch, r.kind) ?? false);
      const bad = chars.find((ch) => !fits(ch));
      return bad === undefined
        ? found({ _tag: "Fits", why: fill(KIND_SAY.partsAre, { parts: listOf(chars), ps: r.part }) }, chars.map((ch) => ({ from: low, rel: p, to: ch })))
        : found({ _tag: "DoesNotFit", why: fill(KIND_SAY.notPart, { c: bad, a: an(p), p }) });
    }
    case "splitInto": {
      const p = c.promise._tag === "JoinsBack" ? c.promise.part : r.part;
      const known = ctx.groupOf(p).map((x) => x.toLowerCase()).filter((k) => k !== "");
      if (known.length === 0) return found({ _tag: "CannotTell", why: fill(KIND_SAY.noneLearned, { ps: r.part }) });
      const parts: string[] = [];
      let rest = low;
      while (rest !== "") {
        if (ctx.canBeIn?.(rest[0]!, r.kind) === true) { rest = rest.slice(1); continue; } // it can be in the thing, but is not one of its parts
        const fit = known.filter((k) => rest.startsWith(k)).sort((a, b) => b.length - a.length)[0];
        if (fit === undefined) break;
        parts.push(fit); rest = rest.slice(fit.length);
      }
      return rest === ""
        ? found({ _tag: "Fits", why: fill(KIND_SAY.splitAs, { parts: listOf(parts) }) }, parts.map((part) => ({ from: low, rel: p, to: part })), parts)
        : found({ _tag: "DoesNotFit", why: fill(KIND_SAY.noPartAt, { p, rest: `"${rest}"` }) });
    }
    case "atLeast": {
      const need = c.needs.find((n): n is Extract<Need, { _tag: "SplitInto" }> => n._tag === "SplitInto");
      if (need === undefined || need.part === "") return found({ _tag: "CannotTell", why: fill(KIND_SAY.noSplitRule, { a: an(c.kind), k: c.kind }) });
      const split = splitOf(need.part);
      const into = (facts.rules.get(c.kind) ?? []).find((x): x is Extract<KindRule, { k: "splitInto" }> => x.k === "splitInto")?.part ?? need.part;
      if (split === undefined || split.outcome._tag !== "Fits" || split.parts === null) return found({ _tag: "CannotTell", why: fill(KIND_SAY.notSplit, { ps: into }) });
      const members = facts.members.get(r.valueKind);
      if (members === undefined || members.size === 0) return found({ _tag: "CannotTell", why: fill(CONCEPT_SAY.noValues, { vks: r.valueKind }) });
      const links: Link[] = [];
      let first: string | null = null;
      for (const part of split.parts) {
        const has = ctx.valuesOf(part).find(([, v]) => members.has(v));
        if (has !== undefined) { links.push({ from: low, rel: r.valueKind, to: has[1] }); first ??= fill(KIND_SAY.partHasIt, { part, r: has[0], v: has[1], a: an(r.valueKind), vk: r.valueKind }); continue; }
        const can = (facts.canBe.get(part) ?? []).find((x) => x.valueKind === r.valueKind);
        if (can !== undefined) { const v = ctx.valuesOf(part).find(([x]) => x === can.rel); links.push({ from: low, rel: r.valueKind, to: v?.[1] ?? part }); first ??= fill(KIND_SAY.partCanBe, { part, r: can.rel, a: an(r.valueKind), vk: r.valueKind }); }
      }
      if (first !== null) return found({ _tag: "Fits", why: first }, links);
      const rel = c.promise._tag === "AtLeastOne" ? c.promise.rel : "";
      const said = split.parts.map((part) => { const v = ctx.valuesOf(part).find(([x]) => rel === "" || x === rel); return v === undefined ? part : `${part} ${v[1]}`; });
      return found({ _tag: "DoesNotFit", why: fill(KIND_SAY.noPartHas, { ps: into, parts: listOf(said), a: an(r.valueKind), vk: r.valueKind }) });
    }
  }
}

/** Run every concept in order. A need nobody gives is "can't tell", never a fail. */
export function applyEach(concepts: readonly Concept[], thing: string, ctx: CheckContext, facts: KindFacts): Finding[] {
  const out: Finding[] = [];
  for (const c of concepts) out.push(applyOne(c, thing, ctx, facts, out));
  return out;
}

/** A Fits outcome that does not keep its own promise is a bug in this code, not a doubt: said separately. */
export function promiseKept(c: Concept, f: Finding, thing: string, ctx: CheckContext): boolean {
  if (f.outcome._tag !== "Fits") return true;
  const p = c.promise;
  switch (p._tag) {
    case "EachIs": return [...thing].every((ch) => ctx.isA(ch, p.part) || (ctx.canBeIn?.(ch, p.kind) ?? false)) && f.links.length === [...thing].length;
    case "JoinsBack": return f.parts !== null && f.parts.join("") === [...thing.toLowerCase()].filter((ch) => ctx.canBeIn?.(ch, p.kind) !== true).join("") && f.parts.every((x) => ctx.groupOf(p.part).some((g) => g.toLowerCase() === x));
    case "Has": return f.links.length > 0 && f.links.every((l) => ctx.valuesOf(l.from).some(([rel, v]) => rel === p.rel && v === l.to));
    case "AtLeastOne": return f.links.length > 0;
    case "GoTogether": return f.links.every((l) => l.rel === CONCEPT_SAY.togetherRel);
  }
}

/** The two calls as Effects: typed results in the success channel; nothing is thrown. */
export const getRelated = (kind: string, facts: KindFacts, plurals: ReadonlyMap<string, string>) => Effect.sync(() => relatedConcepts(kind, facts, plurals));
export const applyConcept = (c: Concept, thing: string, ctx: CheckContext, facts: KindFacts, before: readonly Finding[]) => Effect.sync(() => applyOne(c, thing, ctx, facts, before));
export const applyAll = (concepts: readonly Concept[], thing: string, ctx: CheckContext, facts: KindFacts) =>
  Effect.reduce(concepts, [] as Finding[], (got: Finding[], c: Concept) => Effect.map(applyConcept(c, thing, ctx, facts, got), (f) => [...got, f]));

/** Said back: a need, a promise, a concept. */
export function sayNeed(n: Need): string {
  switch (n._tag) {
    case "Characters": return CONCEPT_SAY.needChars;
    case "SplitInto": return fill(CONCEPT_SAY.needSplit, { p: n.part });
    case "ValuesOfParts": return fill(CONCEPT_SAY.needValues, { p: n.part, r: n.rel });
    case "Values": return fill(CONCEPT_SAY.needMembers, { vk: n.valueKind });
  }
}
export function sayPromise(p: Promise): string {
  switch (p._tag) {
    case "EachIs": return fill(CONCEPT_SAY.promiseEach, { a: an(p.part), p: p.part });
    case "JoinsBack": return fill(CONCEPT_SAY.promiseJoins, { p: p.part });
    case "Has": return fill(CONCEPT_SAY.promiseHas, { r: p.rel });
    case "AtLeastOne": return fill(CONCEPT_SAY.promiseAtLeast, { a: an(p.valueKind), vk: p.valueKind });
    case "GoTogether": return fill(CONCEPT_SAY.promiseTogether, { rs: p.rel + "s" });
  }
}
export function sayConcept(c: Concept, at: number): string {
  return fill(CONCEPT_SAY.concept, { n: String(at + 1), ln: c.line, on: c.on === "parts" ? fill(CONCEPT_SAY.onParts, { p: c.via ?? "" }) : "", needs: c.needs.length === 0 ? CONCEPT_SAY.needNothing : listOf(c.needs.map(sayNeed)), promise: sayPromise(c.promise) });
}
export function sayFinding(f: Finding): string {
  return fill(KIND_SAY.rule, { ln: f.line.replace(/[.]$/, ""), state: f.outcome._tag === "Fits" ? KIND_SAY.held : f.outcome._tag === "DoesNotFit" ? KIND_SAY.broken : KIND_SAY.unchecked, why: f.outcome.why });
}
