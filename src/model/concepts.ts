/**
 * Concepts formed from taught lines. Step 1, a dry run: groups only, nothing asked or stored. A line's features are what it stored (the
 * relation of each link) and its words; a word that turns up in a large share of all lines (a, the, is) says little,
 * so it is not a feature. The share is the one number here (COMMON_SHARE), not a word list. Two or more lines that share
 * at least MIN_SHARED features, one of them something stored (what the lines do, not only their words), form a group.
 * Questions go broad first: one per group not inside a bigger group; a group inside another waits for that answer.
 */
import type { Model } from "./model";
import { FEATURE } from "./words";

export const COMMON_SHARE = 0.15; // a word in more than this share of the lines is a little word
export const MIN_SHARED = 2;
export interface Group { readonly shared: readonly string[]; readonly lines: readonly string[] }

const wordsOf = (line: string) => line.toLowerCase().replace(/["?.,!]/g, " ").split(/\s+/).filter(Boolean);

export function featuresOf(m: Model, lines: readonly string[]): Map<string, Set<string>> {
  const df = new Map<string, number>();
  for (const l of lines) for (const w of new Set(wordsOf(l))) df.set(w, (df.get(w) ?? 0) + 1);
  const common = (w: string) => (df.get(w) ?? 0) / lines.length > COMMON_SHARE;
  const out = new Map<string, Set<string>>();
  for (const l of lines) {
    const f = new Set<string>();
    for (const w of wordsOf(l)) if (!common(w)) f.add(FEATURE.word + w);
    for (const k of m.links) if (k.sentence === l.trim()) f.add(FEATURE.stores + k.rel);
    out.set(l, f);
  }
  return out;
}

/** Groups: for every pair of lines, what they share (if at least MIN_SHARED); lines with the same shared set join. */
export function formGroups(m: Model, lines: readonly string[]): { groups: Group[]; questions: number; inTwo: string[]; top: Group[] } {
  const f = featuresOf(m, lines), byShared = new Map<string, Set<string>>();
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const a = f.get(lines[i]!)!, b = f.get(lines[j]!)!, shared = [...a].filter((x) => b.has(x)).sort();
    if (shared.length < MIN_SHARED || !shared.some((x) => x.startsWith(FEATURE.stores))) continue;
    const k = shared.join(" + "), g = byShared.get(k) ?? new Set<string>();
    g.add(lines[i]!); g.add(lines[j]!); byShared.set(k, g);
  }
  // keep the largest shared set for each set of lines (a smaller one with the same lines says less)
  const groups = [...byShared].map(([k, g]) => ({ shared: k.split(" + "), lines: [...g] }));
  const kept = groups.filter((g) => !groups.some((h) => h !== g && h.lines.length === g.lines.length && g.lines.every((l) => h.lines.includes(l)) && h.shared.length > g.shared.length));
  const count = new Map<string, number>();
  for (const g of kept) for (const l of g.lines) count.set(l, (count.get(l) ?? 0) + 1);
  const top = kept.filter((g) => !kept.some((h) => h !== g && h.lines.length > g.lines.length && g.lines.every((l) => h.lines.includes(l))));
  const inTwo = [...new Set(top.flatMap((g) => g.lines))].filter((l) => top.filter((g) => g.lines.includes(l)).length > 1);
  return { groups: kept.sort((a, b) => b.lines.length - a.lines.length), questions: top.length + inTwo.length, inTwo, top };
}
