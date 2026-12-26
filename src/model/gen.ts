/**
 * The code underneath what Bigger learned: generated from the model by fixed rules, never by hand. Each class and field
 * carries the line it came from. The generated source builds with tsc --strict, and running it gives the same answers.
 */
import { NAME, PEOPLE, PLACES, ROOT, WORD_KIND } from "./words";
import { equalsFor, valueOf, type Link, type Model } from "./model";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const ident = (s: string) => cap(s.replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").map(cap).join(""));
const SHOWN = 6; // things shown per kind; the rest are counted

export function generate(m: Model): string {
  const R = cap(ROOT), W = cap(WORD_KIND);
  const out: string[] = [
    "// starting set (code, before the first lesson)",
    `class ${R} { constructor(has: Partial<${R}> = {}) { Object.assign(this, has); } }`,
    `class ${W} extends ${R} { constructor(readonly text: string) { super(); } } // a value said in words: "Bigger"`,
    ...[PLACES.property, PLACES.action].map((p) => `class ${cap(p)} extends ${R} {}`),
  ];
  // "Is, for a property, means equals.": the word is linked to the atom equals, so a property's "is" is a check
  const eq = m.links.find((l) => l.rel === `for ${PLACES.property}` && l.not !== true);
  if (eq !== undefined) out.push(`const ${eq.to} = (a: ${W} | undefined, b: ${W}): boolean => a?.text === b.text; // atom, linked by: ${eq.sentence}`);
  const ofThing = (l: Link) => m.objects.has(l.from) && l.from !== PEOPLE.you;
  const plural = (k: string) => m.links.find((l) => l.rel === "plural" && l.to === k && l.not !== true)?.from ?? k; // no taught plural: the field keeps the kind's own name, no plural is guessed
  // kinds, in the order they were taught (a particular thing is an object, not a class; you has a class of its own)
  const made = new Set<string>();
  for (const l of m.links) if (l.rel === "extends" && l.not !== true && m.kinds.has(l.from) && !made.has(l.from) && !ofThing(l) && l.from !== WORD_KIND) { made.add(l.from); out.push(`class ${ident(l.from)} extends ${ident(l.to)} {} // ${l.sentence}`); }
  for (const l of m.links) if (l.rel === "madeOf" && !made.has(l.from) && l.from !== WORD_KIND) { made.add(l.from); out.push(`class ${ident(l.from)} extends ${R} {} // ${l.sentence}`); }
  // places on a kind: "has", "can" and "is a list of" lines, merged into the kind's type
  const byKind = new Map<string, string[]>();
  const add = (k: string, line: string) => byKind.set(k, [...(byKind.get(k) ?? []), line]);
  for (const l of m.links) {
    if (l.not === true) continue;
    if ((l.rel === "has" || l.rel === "can") && m.kinds.has(l.from) && !m.objects.has(l.from)) {
      const type = m.kinds.has(l.to) && l.to !== NAME ? ident(l.to) : W;
      const field = l.many ? (l.rel === "can" ? plural(PLACES.action) : plural(l.to)) : l.to;
      add(l.from, `  readonly ${field}?: ${l.many ? `readonly ${type}[]` : type}; // ${l.sentence}`);
    }
    if (l.rel === "can" && l.from === PEOPLE.you) add(l.from, `  readonly ${l.to}?: ${cap(PLACES.action)}; // ${l.sentence}`);
    if (l.rel === "madeOf") add(l.from, `  readonly ${plural(l.to)}?: readonly ${ident(l.to)}[]; // ${l.sentence}`);
  }
  for (const [k, lines] of byKind) out.push(`interface ${ident(k)} {`, ...lines, "}");
  const has = (k: string, p: string) => {
    const seen = new Set<string>();
    for (let at: string | undefined = k; at !== undefined && !seen.has(at); at = (m.byFrom.get(at) ?? []).find((l) => l.rel === "extends")?.to) { seen.add(at); if ((m.byFrom.get(at) ?? []).some((l) => l.rel === "has" && l.to === p && l.not !== true)) return true; }
    return false;
  };
  // things: you, then each kind's things (the first few shown, the rest counted)
  const youName = m.links.find((l) => l.from === PEOPLE.you && l.rel === "value" && l.not !== true && l.sentence.toLowerCase().includes(NAME))?.to;
  if (m.objects.has(PEOPLE.you)) {
    for (const l of m.links.filter((x) => x.from === PEOPLE.you && (x.rel === "has" || x.rel === "value"))) out.push(`// ${l.sentence}${l.not === true ? " (not)" : ""}`);
    out.push(`const ${PEOPLE.you} = new ${ident(PEOPLE.you)}(${youName !== undefined && has(PEOPLE.you, NAME) ? `{ ${NAME}: new ${W}(${JSON.stringify(youName)}) }` : ""}); // the thing itself`);
    if (eq !== undefined && equalsFor(m, eq.from)) for (const t of m.told.filter((x) => x.of === PEOPLE.you)) { const v = valueOf(m, PEOPLE.you, t.prop); if (v !== null && v.value === t.value) out.push(`${eq.to}(${PEOPLE.you}.${t.prop}, new ${W}(${JSON.stringify(t.value)})); // ${t.sentence} -> true`); }
  }
  for (const [kind, all] of m.ofKind) {
    const names = all.filter((n) => n !== PEOPLE.you);
    if (names.length === 0) continue;
    const shown = names.slice(0, SHOWN).map((n) => {
      if (kind === WORD_KIND) return `new ${W}(${JSON.stringify(n)})`;
      const fields = (m.byFrom.get(n) ?? []).filter((l) => l.rel === "value" && l.prop !== undefined && has(kind, l.prop)).map((l) => `${l.prop}: new ${W}(${JSON.stringify(l.to)})`);
      if (has(kind, NAME)) fields.unshift(`${NAME}: new ${W}(${JSON.stringify(n)})`);
      return `new ${ident(kind)}(${fields.length > 0 ? `{ ${fields.join(", ")} }` : ""}) /* ${n} */`;
    });
    out.push(`const ${plural(kind).replace(/\W/g, "")}: ${ident(kind)}[] = [${shown.join(", ")}]; // ${names.length} learned${names.length > SHOWN ? `, ${SHOWN} shown` : ""}`);
  }
  out.push("export {};");
  return out.join("\n");
}
