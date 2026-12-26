/**
 * The code underneath what Bigger learned: generated from the model by fixed rules, never by hand. Each class and field
 * carries the line it came from. The generated source builds with tsc --strict, and running it gives the same answers.
 * The code it writes comes from GEN in words.ts.
 */
import { GEN, GIVES, MEANS, NAME, PEOPLE, PLACES, ROOT, WORD_KIND } from "./words";
import { eachOf } from "./all";
import { equalsFor, isWordLink, ofPlaceOf, ofRel, toldOf, valueOf, type Link, type Model } from "./model";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const ident = (s: string) => cap(s.replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").map(cap).join(""));
const fill = (t: string, v: Readonly<Record<string, string>>) => t.replace(/\{(\w)\}/g, (x, k: string) => v[k] ?? x);
const SHOWN = 6; // things shown per kind; the rest are counted
const R = GEN.rel;

export function generate(m: Model): string {
  const Rt = cap(ROOT), W = cap(WORD_KIND);
  const out: string[] = [GEN.head, fill(GEN.root, { R: Rt }), fill(GEN.word, { W, R: Rt }), ...[PLACES.property, PLACES.action].map((p) => fill(GEN.place, { P: cap(p), R: Rt }))];
  // "Is, for a property, means equals.": the word is linked to the atom equals, so a property's "is" is a check
  const eq = m.links.find((l) => l.rel === fill(R.for, { p: PLACES.property }) && l.not !== true);
  if (eq !== undefined) out.push(fill(GEN.atom, { a: eq.to, W, s: eq.sentence }));
  // the telling shape of the Means lesson: an atom that gives a word's meaning; each meaning told is a function giving it
  const tell = m.links.find((l) => l.rel === MEANS.tells && l.not !== true);
  if (tell !== undefined) {
    const told = m.links.filter((l) => l.rel === MEANS.rel && l.prop === tell.from && l.not !== true);
    const fns = told.map((l, i) => fill(GEN.meaningFn, { K: ident(l.from) }) + (told.slice(0, i).some((x) => x.from === l.from) ? String(i) : ""));
    out.push(fill(GEN.meaning, { a: tell.from.replace(/[^\p{L}\p{N}]+/gu, ""), W, s: tell.sentence }));
    told.forEach((l, i) => out.push(fill(GEN.meaningOf, { f: fns[i]!, W, v: JSON.stringify(l.to), s: l.sentence })));
    out.push(fill(GEN.meanings, { W, l: told.map((l, i) => fill(GEN.meaningPair, { w: JSON.stringify(l.from), f: fns[i]! })).join(", ") }));
  }
  // a particular thing's link to its kind; a word that is also a kind ("Street is a name." "A street is a place.") keeps its kind line
  // "All means each one, with none left out.": the word reaches the go-through-each atom; the first such line links it
  const each = m.links.find((l) => l.rel === MEANS.rel && l.prop !== undefined && l.not !== true && eachOf(m, l.from) && !eachOf(m, l.to));
  if (each !== undefined) out.push(fill(GEN.each, { s: each.sentence }));
  // "Is called gives the name of a thing.": the phrase is a function from a thing to the word that is its name
  for (const l of m.links.filter((x) => x.rel === GIVES.rel && x.not !== true)) out.push(fill(GEN.gives, { P: ident(l.from), T: ident(l.prop!), W, p: l.to, t: l.prop!, s: l.sentence }));
  // "Every name is called a noun.": what the phrase gives each one of the kind, kept once on the kind
  for (const l of m.links.filter((x) => x.rel === GIVES.kept && x.not !== true)) out.push(fill(GEN.given, { c: ident(l.from).charAt(0).toLowerCase() + ident(l.from).slice(1) + ident(l.prop!), W, v: JSON.stringify(l.to), p: l.prop!, k: l.from, s: l.sentence }));
  const ofThing = (l: Link) => m.objects.has(l.from) && l.from !== PEOPLE.you && (!m.kinds.has(l.from) || toldOf(m, l) || isWordLink(m, l));
  // a plural only from a taught line; without one, the name of one, and the line says so
  const taught = (k: string) => m.links.find((l) => l.rel === R.plural && l.to === k && l.not !== true)?.from;
  const plural = (k: string) => taught(k) ?? k;
  const noPlural = (k: string) => (taught(k) === undefined ? fill(GEN.noPlural, { k }) : "");
  // kinds, in the order they were taught (a particular thing is an object, not a class; you has a class of its own)
  const made = new Set<string>();
  for (const l of m.links) if (l.rel === R.extends && l.not !== true && m.kinds.has(l.from) && !made.has(l.from) && !ofThing(l) && l.from !== WORD_KIND) { made.add(l.from); out.push(fill(GEN.kind, { K: ident(l.from), B: ident(l.to), s: l.sentence })); }
  for (const l of m.links) if (l.rel === R.madeOf && !made.has(l.from) && l.from !== WORD_KIND) { made.add(l.from); out.push(fill(GEN.kind, { K: ident(l.from), B: Rt, s: l.sentence })); }
  // places on a kind: "has", "can" and "is a list of" lines, merged into the kind's type
  const byKind = new Map<string, string[]>();
  const add = (k: string, line: string) => byKind.set(k, [...(byKind.get(k) ?? []), line]);
  for (const l of m.links) {
    if (l.not === true) continue;
    if ((l.rel === R.has || l.rel === R.can) && m.kinds.has(l.from) && !m.objects.has(l.from)) {
      const type = m.kinds.has(l.to) && l.to !== NAME ? ident(l.to) : W, of = l.rel === R.can ? PLACES.action : l.to;
      add(l.from, fill(GEN.field, { f: l.many ? plural(of) : l.to, t: l.many ? fill(GEN.many, { t: type }) : type, s: l.sentence, n: l.many ? noPlural(of) : "" }));
    }
    if (l.rel === R.can && l.from === PEOPLE.you) add(l.from, fill(GEN.field, { f: l.to, t: cap(PLACES.action), s: l.sentence, n: "" }));
    // "A name is a name of a thing.": the kind's "of" place, which holds the kind of thing a word of it names
    if (l.rel === ofRel(l.from) && m.kinds.has(l.from)) add(l.from, fill(GEN.ofField, { f: l.rel, t: ident(l.to), s: l.sentence }));
    if (l.rel === R.madeOf) add(l.from, fill(GEN.field, { f: plural(l.to), t: fill(GEN.many, { t: ident(l.to) }), s: l.sentence, n: noPlural(l.to) }));
  }
  for (const [k, lines] of byKind) out.push(fill(GEN.open, { K: ident(k) }), ...lines, GEN.close);
  const has = (k: string, p: string) => {
    const seen = new Set<string>();
    for (let at: string | undefined = k; at !== undefined && !seen.has(at); at = (m.byFrom.get(at) ?? []).find((l) => l.rel === R.extends)?.to) { seen.add(at); if ((m.byFrom.get(at) ?? []).some((l) => l.rel === R.has && l.to === p && l.not !== true)) return true; }
    return false;
  };
  const text = (v: string) => fill(GEN.text, { W, v: JSON.stringify(v) });
  const value = (f: string, v: string) => fill(GEN.value, { f, W, v: JSON.stringify(v) });
  // things: you, then each kind's things (the first few shown, the rest counted)
  const you = PEOPLE.you;
  const youName = m.links.find((l) => l.from === you && l.rel === R.value && l.not !== true && l.sentence.toLowerCase().includes(NAME))?.to;
  if (m.objects.has(you)) {
    for (const l of m.links.filter((x) => x.from === you && (x.rel === R.has || x.rel === R.value))) out.push(fill(GEN.said, { s: l.sentence, n: l.not === true ? GEN.not : "" }));
    out.push(fill(GEN.you, { y: you, Y: ident(you), h: youName !== undefined && has(you, NAME) ? fill(GEN.has, { f: value(NAME, youName) }) : "" }));
    if (eq !== undefined && equalsFor(m, eq.from)) for (const t of m.told.filter((x) => x.of === you)) { const v = valueOf(m, you, t.prop); if (v !== null && v.value === t.value) out.push(fill(GEN.check, { a: eq.to, y: you, p: t.prop, W, v: JSON.stringify(t.value), s: t.sentence })); }
  }
  for (const [kind, all] of m.ofKind) {
    const names = all.filter((n) => n !== you);
    if (names.length === 0) continue;
    const shown = names.slice(0, SHOWN).map((n) => {
      if (kind === WORD_KIND) return text(n);
      const fields = (m.byFrom.get(n) ?? []).filter((l) => l.rel === R.value && l.prop !== undefined && has(kind, l.prop)).map((l) => value(l.prop!, l.to));
      if (has(kind, NAME)) fields.unshift(value(NAME, n));
      // a word with an "of" place: filled with the kind it names ("nameOf: Place"), or shown as not known yet
      const of = ofPlaceOf(m, kind), to = of === null ? undefined : (m.byFrom.get(n) ?? []).find((l) => l.rel === of.rel && l.not !== true)?.to;
      if (of !== null && to !== undefined) fields.push(fill(GEN.ofValue, { f: of.rel, t: ident(to) }));
      return fill(GEN.thing, { K: ident(kind), h: fields.length > 0 ? fill(GEN.has, { f: fields.join(", ") }) : "", x: of !== null && to === undefined ? fill(GEN.ofEmpty, { x: n, f: of.rel }) : n });
    });
    out.push(fill(GEN.things, { c: plural(kind).replace(/\W/g, ""), K: ident(kind), l: shown.join(", "), n: String(names.length), s: names.length > SHOWN ? fill(GEN.shown, { n: String(SHOWN) }) : "", p: noPlural(kind) }));
  }
  out.push(GEN.end);
  return out.join("\n");
}
