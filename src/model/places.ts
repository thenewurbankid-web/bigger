/**
 * The sentence lines a finder needs, read on the new model: where a kind sits (the verb rules), and the taught signs and
 * naming words the old engine read (helping words, question words, words to leave out, "he" stands for ...).
 * Each line is kept as a link with its sentence; the maps here are indexes built from those links.
 */
import { learnSign, readSignLine, type Signs } from "../plain/intent";
import { learnUsage, readUsageLine, type Usage } from "../plain/usage";
import { NAMING_WORDS, PLACE_RULE } from "./words";

export type PlaceKey = keyof typeof PLACE_RULE;
export interface PlaceRules {
  readonly lines: readonly string[];
  readonly definesPart: boolean; readonly inEvery: boolean; readonly afterNaming: boolean; readonly first: boolean; readonly inQuestion: boolean;
  readonly afterWords: readonly string[]; readonly endings: readonly string[]; readonly notAfter: readonly string[];
  readonly helpingToo: boolean; readonly andWords: readonly string[]; readonly endingNeedsWord: boolean;
}
export const NO_PLACES: PlaceRules = { lines: [], definesPart: false, inEvery: false, afterNaming: false, first: false, inQuestion: false, afterWords: [], endings: [], notAfter: [], helpingToo: false, andWords: [], endingNeedsWord: false };
export interface PlaceLine { readonly kind: string; readonly key: PlaceKey; readonly words: readonly string[]; readonly line: string }

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patternOf = (shape: string) => new RegExp(`^${escape(shape).replace(/"\\\.\\\.\\\."/g, `((?:"[^"]+"(?:,\\s*|\\s+(?:and|or)\\s+)?)+)`).replace(/\\\{K\\\}/g, "([\\p{L}]+)")}$`, "iu");
const quotedOf = (s: string) => [...s.matchAll(/"([^"]+)"/g)].map((x) => x[1]!.toLowerCase());

/** "The verb comes after the naming part." -> { kind: verb, key: afterNaming } */
export function readPlaceLine(text: string): PlaceLine | null {
  const t = text.trim().replace(/[.!]$/, "").trim();
  for (const [key, r] of Object.entries(PLACE_RULE) as [PlaceKey, (typeof PLACE_RULE)[PlaceKey]][]) {
    const p = patternOf(r.shape).exec(t);
    if (p === null) continue;
    const listFirst = r.quoted && r.shape.indexOf('"') < r.shape.indexOf("{K}");
    const kind = (r.quoted ? (listFirst ? p[2]! : p[1]!) : p[1]!).toLowerCase();
    return { kind, key, words: r.quoted ? quotedOf(listFirst ? p[1]! : p[2]!) : [], line: text.trim() };
  }
  return null;
}
export function learnPlace(had: PlaceRules, l: PlaceLine): PlaceRules {
  return { ...had, lines: [...had.lines, l.line], [l.key]: l.words.length > 0 ? [...(had[l.key] as readonly string[]), ...l.words] : true };
}

/** The other sentence lines, read by the old engine's own readers (shared, not copied). */
export type SentenceLine = { readonly k: "naming"; readonly words: readonly string[] } | { readonly k: "place"; readonly place: PlaceLine } | { readonly k: "sign"; readonly sign: NonNullable<ReturnType<typeof readSignLine>> } | { readonly k: "usage"; readonly usage: NonNullable<ReturnType<typeof readUsageLine>> };
export function readSentenceLine(text: string): SentenceLine | null {
  const place = readPlaceLine(text);
  if (place !== null) return { k: "place", place };
  const t = text.trim().replace(/[.!]$/, "").trim(), at = t.lastIndexOf('"');
  if (at > 0 && t.slice(at + 1).trim().toLowerCase() === NAMING_WORDS.shape && t.startsWith('"')) return { k: "naming", words: quotedOf(t.slice(0, at + 1)) };
  const sign = readSignLine(text);
  if (sign !== null) return { k: "sign", sign };
  const usage = readUsageLine(text);
  if (usage !== null) return { k: "usage", usage };
  return null;
}
export interface SentenceFacts { places: Map<string, PlaceRules>; signs: Signs; usage: Usage; naming: Set<string> }
export function learnSentenceLine(f: SentenceFacts, l: SentenceLine): void {
  if (l.k === "naming") for (const w of l.words) f.naming.add(w);
  else if (l.k === "place") f.places.set(l.place.kind, learnPlace(f.places.get(l.place.kind) ?? NO_PLACES, l.place));
  else if (l.k === "sign") f.signs = learnSign(f.signs, l.sign);
  else f.usage = learnUsage(f.usage, l.usage);
}
