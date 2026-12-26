/**
 * Learning one thing of a kind on the new model ("Learn the word ship.", "Learn the phonic sh with the sound /sh/.").
 * It goes through the concept API: get the concepts related to the kind, apply each one, and keep what they found as
 * links that keep the sentence. A concept that disagrees gives a doubt, kept as data, and nothing is learned.
 * The steps are the learn lesson's lines (src/plain/lessons.ts "To learn a thing:"), run here as code for now.
 */
import { applyEach, relatedConcepts, type Finding } from "../plain/concepts";
import { checkAgainst, sayChecked, type CheckContext, type KindRule, type Where } from "../plain/kindcheck";
import { CONCEPT_SAY } from "../plain/words";
import { fitsPart, linked, linksFrom, pluralsOf, store, type Model, type Said } from "./model";
import { SAY } from "./words";

const an = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");
const said = (learned: string[], couldNot: string[] = [], says: string[] = []): Said => ({ learned, asks: null, says, couldNot, steps: 0 });
export const thingKey = (kind: string, text: string) => `${kind} ${text}`;

/** What the concepts see of the model: the same questions the old engine answered from its maps, answered from links. */
export function contextOf(m: Model, pending: { of: string; rel: string; value: string } | null = null): CheckContext {
  return {
    plurals: pluralsOf(m),
    isA: (c, k) => { const K = m.kinds.get(k); return K !== undefined && m.objects.get(c) instanceof K; },
    canBeIn: (c, k) => linksFrom(m, k).some((l) => { const K = m.kinds.get(l.to); return l.rel === "canHold" && K !== undefined && m.objects.get(c) instanceof K; }),
    groupOf: (k) => m.ofKind.get(k) ?? [],
    valuesOf: (part) => [
      ...linksFrom(m, part).filter((l) => l.rel === "value" && l.prop !== undefined && l.not !== true).map((l) => [l.prop!, l.to] as const),
      ...(pending !== null && pending.of === part ? [[pending.rel, pending.value] as const] : []),
    ],
    isLearned: (t, k) => m.objects.has(thingKey(k, t)),
    alikeOf: () => [],
    together: (k, a, b, where) => (m.pairMode === "any" ? (["first", "inside", "last"] as const).reduce((n, w) => n + (m.pairs.get(`${k}|${w}|${a}`)?.get(b) ?? 0), 0) : m.pairs.get(`${k}|${where}|${a}`)?.get(b) ?? 0),
    after: (k, a, where) => {
      const all = new Map<string, number>();
      for (const w of m.pairMode === "any" ? (["first", "inside", "last"] as const) : [where]) for (const [b, n] of m.pairs.get(`${k}|${w}|${a}`) ?? []) all.set(b, (all.get(b) ?? 0) + n);
      return [...all].sort((x, y) => y[1] - x[1]).map(([b]) => b);
    },
  };
}

/** The together rules of a kind, and the part kind they read. */
const togetherOf = (m: Model, kind: string) => (m.rules.rules.get(kind) ?? []).filter((r): r is Extract<KindRule, { k: "together" }> => r.k === "together");
const splitPart = (m: Model, kind: string) => { const r = (m.rules.rules.get(kind) ?? []).find((x): x is Extract<KindRule, { k: "splitInto" }> => x.k === "splitInto"); return r === undefined ? undefined : (pluralsOf(m).get(r.part) ?? r.part); };
/** Count one learned thing's values two by two: what came after what, at the start, in the middle, at the end. */
function countPairs(m: Model, kind: string, parts: readonly string[]) {
  for (const rule of togetherOf(m, kind)) {
    const seq = parts.map((p) => linksFrom(m, p).find((l) => l.rel === "value" && l.prop === rule.rel)?.to);
    if (seq.some((v) => v === undefined)) continue;
    for (let i = 0; i + 1 < seq.length; i++) {
      const where: Where = i === 0 ? "first" : i + 2 === seq.length ? "last" : "inside";
      const key = `${kind}|${where}|${seq[i]}`;
      const at = m.pairs.get(key) ?? new Map<string, number>();
      at.set(seq[i + 1]!, (at.get(seq[i + 1]!) ?? 0) + 1); m.pairs.set(key, at);
    }
  }
}
/** A together rule was taught: count every thing of the kind learned so far, from its links. */
export function countAllPairs(m: Model, kind: string) {
  const part = splitPart(m, kind);
  if (part === undefined) return;
  for (const k of [...m.pairs.keys()].filter((x) => x.startsWith(kind + "|"))) m.pairs.delete(k);
  for (const t of m.ofKind.get(kind) ?? []) {
    const ls = linksFrom(m, t).filter((l) => l.rel === part), last = ls[ls.length - 1]?.sentence; // the parts from the last time it was learned
    countPairs(m, kind, ls.filter((l) => l.sentence === last).map((l) => l.to));
  }
}

/** The doubt in the agreed words: what broke, the line it learned, and the question. */
function doubtOf(text: string, kind: string, found: readonly Finding[]) {
  const broken = found.find((f) => f.outcome._tag === "DoesNotFit");
  if (broken === undefined) return null;
  const ln = broken.line.replace(/[.]$/, "");
  const why = broken.outcome.why;
  return { line: broken.line, text: CONCEPT_SAY.doubt.replace("{why}", why.charAt(0).toUpperCase() + why.slice(1)).replace("{ln}", ln.charAt(0).toLowerCase() + ln.slice(1)).replace("{x}", text).replace("{a}", an(kind)).replace("{k}", kind) };
}

/** Learn one thing as one of a kind. fact: what came with it ("with the sound /sh/"). sentence: the person's line.
 * list: the thing came from a list (not typed by a person): a doubt from a together line is set aside, and the thing keeps a
 * link saying it came from the list and was not confirmed. Undo: learn the list without it, or drop the cameFrom links. */
export function learnThing(m: Model, kind: string, text: string, sentence: string, fact: { rel: string; value: string } | null = null, list: string | null = null): Said {
  const K = m.kinds.get(kind);
  if (K === undefined) return said([], [SAY.dontKnow.replace("{w}", kind)]);
  // check that each part of the thing is the right kind
  const part = linked(m, kind, "madeOf");
  if (part !== undefined) { const bad = [...text].find((c) => !fitsPart(m, kind, part, c)); if (bad !== undefined) return said([], [SAY.notPartOf.replace("{c}", bad).replace("{a}", an(part)).replace("{p}", part).replace("{x}", text)]); }
  // get the concepts related to the thing; apply each one to it
  const pending = fact === null ? null : { of: text, ...fact };
  const rel = relatedConcepts(kind, m.rules, pluralsOf(m));
  const all = applyEach(rel.concepts, text, contextOf(m, pending), m.rules);
  const together = new Set(togetherOf(m, kind).map((r) => r.line));
  const setAside = list === null ? [] : all.filter((f) => f.outcome._tag === "DoesNotFit" && together.has(f.line));
  const found = all.filter((f) => !setAside.includes(f));
  // if one of them disagrees, ask about it and stop
  const d = doubtOf(text, kind, found);
  const key = thingKey(kind, text);
  if (d !== null) { m.doubts.set(key, { kind, thing: text, ...d }); return said([], [d.text]); }
  m.doubts.delete(key);
  // if the thing is new, put it in its group; remember the thing with what you found
  if (!m.objects.has(key)) { m.objects.set(key, new K({ name: text })); const at = m.ofKind.get(kind); if (at === undefined) m.ofKind.set(kind, [text]); else at.push(text); }
  store(m, { from: text, rel: "isA", to: kind, sentence }); // a thing of the kind, not a kind under it
  if (fact !== null) store(m, { from: text, rel: "value", to: fact.value, prop: fact.rel, sentence });
  if (setAside.length > 0) store(m, { from: text, rel: "cameFrom", to: list!, sentence: SAY.fromList.replace(/\{x\}/g, text).replace("{a}", an(kind)).replace("{k}", kind) });
  for (const f of found) for (const l of f.links) store(m, { from: l.from, rel: l.rel, to: l.to, sentence });
  const into = splitPart(m, kind);
  const split = into === undefined ? undefined : found.find((f) => f.parts !== null && f.links.some((l) => l.rel === into));
  if (split?.parts != null && togetherOf(m, kind).length > 0) countPairs(m, kind, split.parts);
  return said([SAY.learned.replace("{s}", sentence)]);
}

/** "Is ship a word?": learned is sure; a held doubt is said; else the rules give a guess with why. Stores nothing. */
export function identify(m: Model, kind: string, text: string): string {
  const key = thingKey(kind, text);
  if (m.objects.has(key)) {
    const from = linksFrom(m, text).find((l) => l.rel === "cameFrom");
    return [SAY.isLearned.replace("{x}", text).replace("{a}", an(kind)).replace("{k}", kind), ...(from === undefined ? [] : [from.sentence])].join(" ");
  }
  const d = m.doubts.get(key);
  if (d !== undefined) return d.text;
  // "Water can be a noun.": a vote, said as "can be", never as "is" (harper/canbe.ts)
  const may = m.links.find((l) => l.from === text.toLowerCase() && l.rel === "canBe" && l.to === kind && l.not !== true);
  if (may !== undefined) return SAY.canBeSaid.replace("{s}", may.sentence);
  const c = checkAgainst(text, kind, m.rules, contextOf(m));
  return c === null ? SAY.dontKnow.replace("{w}", kind) : sayChecked(text, kind, c, true).answer;
}

/** Rules changed: every held doubt of the kind is tried again; the ones that now fit are learned. */
export function recheckDoubts(m: Model, kind: string): string[] {
  const out: string[] = [];
  for (const d of [...m.doubts.values()].filter((x) => x.kind === kind)) {
    const r = learnThing(m, d.kind, d.thing, SAY.learnedAgain.replace("{x}", d.thing));
    if (r.learned.length > 0) out.push(SAY.doubtCleared.replace("{x}", d.thing).replace("{a}", an(kind)).replace("{k}", kind));
  }
  return out;
}
