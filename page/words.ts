/** All words A to Z: every word in the brain, and each word's card. Read from the brain's own objects and links; nothing is
 * rewritten or made up. The words are the objects of the word kind, so no word is written into this code. */
import { ancestors, knowsMeaning, linksFrom, type Link, type Model } from "../src/model/model";
import { WORD_KIND } from "../src/model/words";

/** Every word the brain holds, sorted. */
export function allWords(m: Model): string[] {
  const W = m.kinds.get(WORD_KIND);
  if (!W) return [];
  const out = new Set<string>();
  for (const o of m.objects.values()) if (o instanceof W && o.name !== undefined) out.add(o.name);
  return [...out].sort((a, b) => a.localeCompare(b));
}

/** The words grouped by their first letter, in the order the letters come. */
export function byFirstLetter(words: readonly string[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const w of words) { const c = w.charAt(0).toLowerCase(); (out.get(c) ?? out.set(c, []).get(c)!).push(w); }
  return new Map([...out].sort(([a], [b]) => a.localeCompare(b)));
}

/** One fact on a card: the link as the brain keeps it. */
export interface CardFact { readonly rel: string; readonly not: boolean; readonly prop?: string; readonly to: readonly string[] }
/** The facts one taught sentence gave the word, in the order they were stored. */
export interface CardLine { readonly sentence: string; readonly frozen: boolean; readonly facts: readonly CardFact[] }
export interface Card {
  readonly word: string;
  readonly meaning: boolean; // the engine's knowsMeaning: a taught line gives it a meaning, not only a spelling
  readonly kinds: readonly string[]; // what it is, up to the root kind
  readonly things: readonly string[]; // the things learned of this kind
  readonly lines: readonly CardLine[];
}

/** A word's card: its links, grouped by the sentence that taught them. */
export function cardOf(m: Model, word: string): Card {
  const bySentence = new Map<string, { frozen: boolean; facts: Map<string, { rel: string; not: boolean; prop?: string; to: string[] }> }>();
  for (const l of linksFrom(m, word)) {
    const s = bySentence.get(l.sentence) ?? bySentence.set(l.sentence, { frozen: false, facts: new Map() }).get(l.sentence)!;
    if (l.frozen === true) s.frozen = true;
    const key = factKey(l);
    const f = s.facts.get(key) ?? s.facts.set(key, { rel: l.rel, not: l.not === true, ...(l.prop !== undefined ? { prop: l.prop } : {}), to: [] }).get(key)!;
    f.to.push(l.to);
  }
  return {
    word,
    meaning: knowsMeaning(m, word),
    kinds: ancestors(m, word),
    things: m.ofKind.get(word) ?? [],
    lines: [...bySentence].map(([sentence, s]) => ({ sentence, frozen: s.frozen, facts: [...s.facts.values()] })),
  };
}
const factKey = (l: Link) => JSON.stringify([l.rel, l.not === true, l.prop ?? null]);
