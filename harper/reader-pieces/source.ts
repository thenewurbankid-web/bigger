/**
 * Where a line came from ("from Harper c0ea0b6 AnAnother.weir"), kept on every link that line made, so all lines from one
 * source can be found and taken out together.
 */
import type { Bigger, Ran } from "../bigger";
import type { Link, Model } from "../model";
import { learnKindLine, NO_KIND_FACTS } from "../../plain/kindcheck";

/** Teach one line and put its source on every link it stored. */
export function teachFrom(b: Bigger, line: string, source: string): Ran {
  const m = b.model, from = m.links.length;
  const r = b.run(line);
  for (let i = from; i < m.links.length; i++) {
    const old = m.links[i]!, tagged: Link = { ...old, source };
    m.links[i] = tagged;
    const at = m.byFrom.get(old.from)!; at[at.indexOf(old)] = tagged;
  }
  return r;
}

export const linksOf = (m: Model, source: string) => m.links.filter((l) => l.source?.startsWith(source) === true);

/** Take out every link whose source starts with the given words, and the things those links made. Returns how many. */
export function forgetSource(m: Model, source: string): number {
  const gone = linksOf(m, source);
  if (gone.length === 0) return 0;
  const goneSet = new Set(gone);
  const keep = m.links.filter((l) => !goneSet.has(l));
  m.links.length = keep.length; for (let i = 0; i < keep.length; i++) m.links[i] = keep[i]!;
  m.byFrom.clear();
  for (const l of keep) { const at = m.byFrom.get(l.from); if (at === undefined) m.byFrom.set(l.from, [l]); else at.push(l); }
  for (const l of gone.filter((x) => x.rel === "isA" && !(m.byFrom.get(x.from) ?? []).some((k) => k.rel === "isA" && k.to === x.to))) {
    m.objects.delete(`${l.to} ${l.from}`);
    const at = m.ofKind.get(l.to); if (at !== undefined) { const i = at.indexOf(l.from); if (i >= 0) at.splice(i, 1); }
  }
  // the indexes built from links, built again from what is left
  m.rules = keep.reduce((r, l) => (l.kindLine !== undefined ? learnKindLine(r, l.kindLine) : r), NO_KIND_FACTS);
  m.plurals.clear(); for (const l of keep) if (l.rel === "plural" && l.not !== true) m.plurals.set(l.from, l.to);
  for (const l of gone) if (l.rel === "has" && !keep.some((k) => k.rel === "has" && k.to === l.to && k.not !== true)) m.properties.delete(l.to);
  // a kind a removed line made, that no line left makes
  for (const l of gone) if ((l.rel === "madeOf" || l.rel === "extends") && !(m.byFrom.get(l.from) ?? []).some((k) => k.rel === "madeOf" || k.rel === "extends")) m.kinds.delete(l.from);
  return gone.length;
}
